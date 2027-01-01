"use client";
// Müşterinin Excel dökümünü hakedişle yan yana gösterir. Onaylanınca farklar yalnız hakediş satırlarına işlenir;
// üretime, sevke ya da montaja hiçbir şey gitmez ve Kaydet'e basılana kadar veritabanına yazılmaz.
import { useRef, useState } from "react";
import { FileSpreadsheet, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { excelOku, karsilastir, type ExcelSatir, type Fark, type MevcutSatir } from "@/lib/hakedis-excel";
import { MIKTAR, paraYaz, topla, yaz } from "@/lib/para";
import { cn } from "@/lib/utils";

const TUR_AD: Record<Fark["tur"], string> = { ayni: "Aynı", degisti: "Farklı", yeni: "Hakedişte Yok", eksik: "Excel'de Yok", bilinmiyor: "Ürün Tanımsız", elle: "Elle Bak" };
const TUR_RENK: Record<Fark["tur"], string> = { ayni: "bg-muted text-muted-foreground", degisti: "bg-warn-soft text-warn", yeni: "bg-done-soft text-done", eksik: "bg-late-soft text-late", bilinmiyor: "bg-late-soft text-late", elle: "bg-warn-soft text-warn" };
const isaretli = (v: bigint, metin: string) => (v > 0n ? "+" : v < 0n ? "−" : "") + metin;

export function ExcelKarsilastir({ mevcut, urunler, listeFiyat, uygula }: {
  mevcut: MevcutSatir[]; urunler: { id: number; kod: string; ad: string }[]; listeFiyat: Record<number, bigint>;
  uygula: (F: Fark[], eksikleriCikar: boolean) => void;
}) {
  const dosya = useRef<HTMLInputElement>(null);
  const [ad, setAd] = useState("");
  const [F, setF] = useState<Fark[] | null>(null);
  const [fiyatVar, setFiyatVar] = useState(true);
  const [hata, setHata] = useState("");
  const [cikar, setCikar] = useState(false);
  const [yalnizFark, setYalnizFark] = useState(true);

  async function sec(f: File | undefined) {
    if (!f) return;
    setHata(""); setF(null); setAd(f.name); setCikar(false);
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sayfalar = (await readXlsxFile(f)) as unknown as { data: unknown[][] }[];
      let r: { satirlar: ExcelSatir[]; hata?: string; fiyatVar: boolean } = { satirlar: [], fiyatVar: false, hata: "Dosyada sayfa yok." };
      for (const s of sayfalar) { r = excelOku(s?.data ?? []); if (!r.hata) break; }
      if (r.hata) setHata(r.hata); else { setFiyatVar(r.fiyatVar); setF(karsilastir(mevcut, r.satirlar, urunler, listeFiyat)); }
    } catch { setHata("Dosya okunamadı. Excel (.xlsx) dosyası seç."); }
    if (dosya.current) dosya.current.value = "";
  }

  const say = (t: Fark["tur"]) => F?.filter((x) => x.tur === t).length ?? 0;
  const islenecek = F ? F.filter((x) => x.tur === "degisti" || x.tur === "yeni" || (cikar && x.tur === "eksik")).length : 0;
  const net = F ? topla(F.filter((x) => x.tur === "degisti" || x.tur === "yeni" || x.tur === "elle" || x.tur === "eksik").map((x) => x.tutarFark)) : 0n;
  const gorunen = F ? (yalnizFark ? F.filter((x) => x.tur !== "ayni") : F) : [];
  const mik = (v: bigint | null) => (v == null ? "—" : yaz(v, MIKTAR));
  const mutlak = (v: bigint) => (v < 0n ? -v : v);

  return (
    <>
      <input ref={dosya} type="file" accept=".xlsx" className="sr-only" aria-label="Karşılaştırılacak Excel dosyası" onChange={(e) => sec(e.target.files?.[0])} />
      <Button type="button" variant="outline" className="h-10 bg-card px-4" onClick={() => dosya.current?.click()}><FileSpreadsheet aria-hidden /> Excel ile Karşılaştır</Button>
      <Dialog open={!!F || !!hata} onOpenChange={(a) => { if (!a) { setF(null); setHata(""); } }}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-5xl">
          <DialogHeader className="gap-2 border-b p-4 pr-12">
            <DialogTitle>Excel ile Karşılaştır</DialogTitle>
            <DialogDescription>{ad} · Kalemler ürün koduyla eşlendi. Onaylarsan farklar yalnız hakedişe işlenir; üretime ve montaja bir şey gitmez.</DialogDescription>
            {F ? (
              <p className="flex flex-wrap items-center gap-1.5 text-sm">
                {(["degisti", "yeni", "eksik", "elle", "bilinmiyor", "ayni"] as const).filter((t) => say(t)).map((t) => <span key={t} className={cn("rozet", TUR_RENK[t])}><span className="sayi">{say(t)}</span> {TUR_AD[t]}</span>)}
                <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={yalnizFark} onChange={(e) => setYalnizFark(e.target.checked)} /> Yalnız farkları göster</label>
              </p>
            ) : null}
          </DialogHeader>
          {hata ? <p role="alert" className="p-6 text-sm text-late">{hata}</p> : null}
          {F ? (
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="liste w-full min-w-[860px] text-sm">
                <thead className="sticky top-0 z-10"><tr className="text-left">
                  <th className="pl-4">Kod</th><th>Ürün</th><th className="text-right">Hakediş</th><th className="text-right">Excel</th><th className="text-right">Miktar Farkı</th>
                  <th className="text-right">Fiyat · Hakediş</th><th className="text-right">Fiyat · Excel</th><th className="text-right">Tutar Farkı</th><th className="pr-4 pl-3">Durum</th>
                </tr></thead>
                <tbody>
                  {gorunen.map((x) => {
                    const fm = (x.miktarE ?? 0n) - (x.miktarH ?? 0n), ff = x.fiyatE != null && x.fiyatH != null && x.fiyatE !== x.fiyatH;
                    return (
                      <tr key={x.kod} data-tur={x.tur}>
                        <td className="sayi pl-4 font-semibold text-primary">{x.kod}</td>
                        <td className="max-w-[260px] truncate pr-2" title={x.ad}>{x.ad || "—"}</td>
                        <td className="sayi text-right">{mik(x.miktarH)}</td>
                        <td className="sayi text-right">{mik(x.miktarE)}</td>
                        <td className={cn("sayi text-right font-semibold", fm > 0n ? "text-done" : fm < 0n ? "text-late" : "text-muted-foreground")}>
                          {fm === 0n ? "0" : <span className="inline-flex items-center gap-0.5">{fm > 0n ? <Plus className="size-3.5" aria-label="artı" /> : <Minus className="size-3.5" aria-label="eksi" />}{yaz(mutlak(fm), MIKTAR)}</span>}
                        </td>
                        <td className="sayi text-right">{x.fiyatH == null ? "—" : paraYaz(x.fiyatH)}</td>
                        <td className={cn("sayi text-right", ff && "font-semibold text-warn")}>{x.fiyatE == null ? "—" : paraYaz(x.fiyatE)}</td>
                        <td className={cn("sayi text-right font-semibold", x.tutarFark > 0n ? "text-done" : x.tutarFark < 0n ? "text-late" : "text-muted-foreground")}>{isaretli(x.tutarFark, paraYaz(mutlak(x.tutarFark)))}</td>
                        <td className="pr-4 pl-3"><span className={cn("rozet", TUR_RENK[x.tur])}>{TUR_AD[x.tur]}</span></td>
                      </tr>
                    );
                  })}
                  {!gorunen.length ? <tr><td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">Fark yok. Hakediş Excel ile aynı.</td></tr> : null}
                </tbody>
              </table>
            </div>
          ) : null}
          {F ? (
            <div className="grid grid-cols-1 gap-3 border-t p-4">
              {!fiyatVar ? <p className="t-yan">Dosyada birim fiyat sütunu yok; yalnız miktarlar karşılaştırıldı, fiyatlar hakedişteki gibi kalır.</p> : null}
              {say("bilinmiyor") ? <p className="text-sm text-late">{say("bilinmiyor")} kod ürün listesinde yok; bunlar eklenemez. Önce ürünü tanımla ya da Kalem Ekle ile doğru ürünü seç.</p> : null}
              {say("elle") ? <p className="text-sm text-warn">{say("elle")} kod hakedişte birden çok satırda; bunlara dokunulmaz, elle düzelt.</p> : null}
              {say("eksik") ? <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-[var(--primary)]" checked={cikar} onChange={(e) => setCikar(e.target.checked)} /> Excel&apos;de olmayan {say("eksik")} kalemi hakedişten çıkar</label> : null}
              <div className="flex flex-wrap items-center gap-3">
                <p className="flex-1 text-sm text-muted-foreground">Net fark <b className={cn("sayi ml-1 text-base font-semibold", net > 0n ? "text-done" : net < 0n ? "text-late" : "text-foreground")}>{isaretli(net, paraYaz(mutlak(net)))}</b></p>
                <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setF(null)}>Vazgeç</Button>
                <Button type="button" className="h-11 px-5" disabled={!islenecek} onClick={() => { uygula(F, cikar); setF(null); }}>{islenecek} Farkı Hakedişe İşle</Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

"use client";
// Excel'den Yapıştır: ekibin tablosundan kopyalanan satırlar plana aktarılır. Sütun sırası ekibin
// Excel'idir (No, Bayi, İl/İlçe, Proje Türü, Durum, Açıklama, Ekip, Sevk Tarihi, Montaj Başlama).
// Aktarmadan önce her satırın sonucu gösterilir; boş hücre mevcut değeri silmez, yalnız dolu hücre yazılır.
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ClipboardPaste } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { planAktar, type PlanAlan } from "@/lib/islem";
import { yapistirOku, type Ekip } from "@/lib/plan-ortak";
import { tarih } from "@/lib/satis";
import { cn } from "@/lib/utils";

export type AktarSatir = { sid: number; no: string; bayi: string; proje: string; aciklama: string; ekip: number | null; sevk: string | null; randevu: string | null };
type Degisim = { sid: number; alan: PlanAlan; deger: string };
type Sonuc = { satir: number; no: string; bayi: string; ton: "yesil" | "kirmizi" | "turuncu" | "gri"; not: string; degisim: Degisim[] };

const KOYU = "dugme inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 text-foreground outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy";
const TON = { yesil: "bg-done-soft text-done", kirmizi: "bg-late-soft text-late", turuncu: "bg-warn-soft text-warn", gri: "bg-tile text-muted-foreground" };
const sade = (t: string) => t.toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();

export function PlanAktar({ satirlar, ekipler, sinif = KOYU, ad = "Yapıştır" }: { satirlar: AktarSatir[]; ekipler: Ekip[]; sinif?: string; ad?: string }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [metin, setMetin] = useState("");
  const [bekliyor, baslat] = useTransition();

  const sonuc = useMemo<Sonuc[]>(() => {
    const noIle = new Map<string, AktarSatir>();
    for (const s of satirlar) for (const p of s.no.toUpperCase().split("/")) noIle.set(p.replace(/\s+/g, ""), s);
    const ekipBul = (ad: string): Ekip | null | undefined => {
      const a = sade(ad);
      if (!a) return null;
      const tam = ekipler.find((e) => sade(e.ad) === a);
      if (tam) return tam;
      const icinde = ekipler.filter((e) => sade(e.ad).includes(a) || a.includes(sade(e.ad)));
      return icinde.length === 1 ? icinde[0] : undefined;
    };
    return yapistirOku(metin).map((y): Sonuc => {
      const s = noIle.get(y.no) ?? noIle.get(y.no.split("/")[0]);
      if (!s) return { satir: y.satir, no: y.no, bayi: "", ton: "kirmizi", not: "Planda yok (montajlı açık iş değil), atlanır", degisim: [] };
      if (y.hata) return { satir: y.satir, no: s.no, bayi: s.bayi, ton: "kirmizi", not: y.hata, degisim: [] };
      const e = ekipBul(y.ekip);
      if (e === undefined) return { satir: y.satir, no: s.no, bayi: s.bayi, ton: "turuncu", not: `"${y.ekip}" ekip listesinde yok; Excel'de adı düzelt ya da işe dokunup seç`, degisim: [] };
      const d: Degisim[] = [];
      if (y.proje && y.proje !== s.proje) d.push({ sid: s.sid, alan: "proje_turu", deger: y.proje });
      if (y.aciklama && y.aciklama !== s.aciklama) d.push({ sid: s.sid, alan: "aciklama", deger: y.aciklama });
      if (e && e.id !== s.ekip) d.push({ sid: s.sid, alan: "ekip", deger: String(e.id) });
      if (y.sevk && y.sevk !== s.sevk) d.push({ sid: s.sid, alan: "sevk_plan", deger: y.sevk });
      if (y.randevu && y.randevu !== s.randevu) d.push({ sid: s.sid, alan: "randevu", deger: y.randevu });
      if (!d.length) return { satir: y.satir, no: s.no, bayi: s.bayi, ton: "gri", not: "Değişiklik yok", degisim: [] };
      const AD: Record<PlanAlan, string> = { proje_turu: "proje türü", aciklama: "açıklama", ekip: "ekip", sevk_plan: "sevk", randevu: "montaj", plan_bitis: "montaj bitişi" };
      const ozet = d.map((x) => x.alan === "ekip" ? `ekip ${e?.ad}` : x.alan === "sevk_plan" || x.alan === "randevu" ? `${AD[x.alan]} ${tarih(x.deger)}` : AD[x.alan]).join(", ");
      return { satir: y.satir, no: s.no, bayi: s.bayi, ton: "yesil", not: `Yazılacak: ${ozet}`, degisim: d };
    });
  }, [metin, satirlar, ekipler]);

  const yazilacak = sonuc.filter((x) => x.degisim.length);
  const aktar = () => baslat(async () => {
    const r = await planAktar(yazilacak.flatMap((x) => x.degisim.map((d) => ({ ...d, islem: crypto.randomUUID() }))));
    if (r.hata) { toast.error(r.hata); router.refresh(); return; }
    toast.success(`${yazilacak.length} satır aktarıldı`);
    setAcik(false); setMetin(""); router.refresh();
  });

  return (
    <>
      <button type="button" className={sinif} onClick={() => setAcik(true)}><ClipboardPaste className="size-4 text-navy" aria-hidden />{ad}</button>
      <Dialog open={acik} onOpenChange={(a) => { if (!bekliyor) setAcik(a); }}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-3 sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Excel&apos;den Yapıştır</DialogTitle>
            <DialogDescription>Ekibin tablosundan satırları kopyala ve buraya yapıştır. Sütun sırası: No, Bayi, İl/İlçe, Proje Türü, Durum, Açıklama, Ekip, Sevk Tarihi, Montaj Başlama. Boş hücre mevcut bilgiyi silmez.</DialogDescription>
          </DialogHeader>
          <textarea aria-label="Excel satırları" value={metin} onChange={(e) => setMetin(e.target.value)} autoFocus spellCheck={false} rows={5}
            placeholder={"SIP-15807\tÖztürkler Grup Petrol\tAydın/Efeler\tMobilya\tPlanlama\t…\tRafet Esim\t15.12.2026\t16.12.2026"}
            className="sayi min-h-24 w-full resize-y rounded-xl bg-yuz p-3 text-xs whitespace-pre shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
          {sonuc.length ? (
            <div className="min-h-0 overflow-y-auto rounded-xl border border-border">
              <table aria-label="Aktarım önizlemesi" className="w-full table-fixed border-collapse text-xs">
                <colgroup><col className="w-[42px]" /><col className="w-[104px]" /><col className="w-[34%]" /><col /></colgroup>
                <thead><tr className="bg-tile text-left text-muted-foreground [&>th]:h-8 [&>th]:px-2 [&>th]:font-semibold"><th scope="col">Satır</th><th scope="col">No</th><th scope="col">Bayi</th><th scope="col">Sonuç</th></tr></thead>
                <tbody>
                  {sonuc.map((x) => (
                    <tr key={x.satir} className="[&>td]:h-8 [&>td]:border-t [&>td]:border-border [&>td]:px-2">
                      <td className="sayi text-muted-foreground">{x.satir}</td>
                      <td className="sayi font-medium text-primary">{x.no}</td>
                      <td className="truncate" title={x.bayi}>{x.bayi || "—"}</td>
                      <td><span className={cn("inline-flex min-h-5 items-center rounded-[5px] px-1.5 py-0.5 font-medium", TON[x.ton])}>{x.not}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <DialogFooter className="items-center">
            <p aria-live="polite" className="mr-auto t-yan">{sonuc.length ? <><b className="sayi text-foreground">{yazilacak.length}</b> satır yazılacak, <span className="sayi">{sonuc.length - yazilacak.length}</span> satır atlanacak</> : "Yapıştırınca her satırın sonucu burada görünür."}</p>
            <Button type="button" variant="outline" className="h-10" disabled={bekliyor} onClick={() => setAcik(false)}>Vazgeç</Button>
            <Button type="button" className="h-10" disabled={bekliyor || !yazilacak.length} onClick={aktar}>{bekliyor ? "Aktarılıyor…" : `${yazilacak.length} Satırı Aktar`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

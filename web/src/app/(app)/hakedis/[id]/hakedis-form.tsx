"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, RotateCcw, Search, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { GirisTablo, ayniDeger, type Degisim, type GirisSutun } from "@/components/giris-tablo";
import { Islem } from "@/components/islem";
import { Etiket } from "@/components/parca";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hakedisBedelsiz, hakedisIlerle, hakedisKaydet, type HakedisSatir } from "@/lib/islem";
import type { Fark } from "@/lib/hakedis-excel";
import { MIKTAR, PARA, kutu, oku, paraYaz, sayiya, topla, tutar as carp } from "@/lib/para";
import { ExcelKarsilastir } from "./excel-karsilastir";
import { cn } from "@/lib/utils";

export type Urun = { id: number; kod: string; ad: string; katalog: string | null; birim: string | null; tur: string | null };
/** Ekrandaki bir hakediş satırı. `id` varsa kayıtlıdır; `urunId` varsa bu oturumda eklenmiş, henüz kaydedilmemiştir. */
export type Satir = { id?: number; urunId?: number; anahtar?: string; kaynak: "siparis" | "ek"; kod: string; ad: string; tur: string; birim: string; miktar: string; fiyat: string; dahil: boolean; aciklama: string; sil?: boolean };

const TUR: [string, string][] = [["", "Tümü"], ["uretim", "Üretim"], ["hazir", "Hazır Ürün"], ["hizmet", "Hizmet"]];
const anahtar = (x: Satir) => String(x.id ?? x.anahtar);
const mik = (x: Satir) => oku(x.miktar, MIKTAR);
const fy = (x: Satir) => oku(x.fiyat, PARA);
/** Satır tutarı kuruş olarak; çıkarılmış ya da fiyatı, miktarı okunamayan satırda null. */
const satirTutar = (x: Satir): bigint | null => { const m = mik(x), f = fy(x); return x.dahil && m.tip === "sayi" && f.tip === "sayi" ? carp(m.v, f.v) : null; };
const ayni = (a: Satir, b: Satir) => ayniDeger("miktar", a.miktar, b.miktar) && ayniDeger("para", a.fiyat, b.fiyat) && a.dahil === b.dahil && a.aciklama === b.aciklama && !a.sil;

/** `acik`: hakediş henüz gönderilmedi. `duzeltme`: gönderildi, ödenmedi; kalemler düzeltilebilir ama durum değişmez. */
export function HakedisForm({ hid, sid, no, acik: ilkAcik, duzeltme = false, ilk, urunler, katalog, fiyatlar = {} }: { hid: number; sid: number; no: string; acik: boolean; duzeltme?: boolean; ilk: Satir[]; urunler: Urun[]; katalog: string | null; fiyatlar?: Record<number, string> }) {
  const acik = ilkAcik || duzeltme;
  const router = useRouter();
  const [S, setS] = useState<Satir[]>(ilk);
  const [bekliyor, baslat] = useTransition();
  const [pencere, setPencere] = useState(false);
  const kataloglar = useMemo(() => [...new Set(urunler.map((u) => u.katalog ?? "Diğer"))], [urunler]);
  const [kat, setKat] = useState<string | null>(katalog && kataloglar.includes(katalog) ? katalog : (kataloglar[0] ?? null));
  const [ara, setAra] = useState("");
  const [tur, setTur] = useState("");
  const [secim, setSecim] = useState<number[]>([]);

  const yaz = (x: Satir, d: Partial<Satir>) => setS((E) => E.map((y) => (anahtar(y) === anahtar(x) ? { ...y, ...d } : y)));
  const degis = (D: Degisim[]) => setS((E) => E.map((y) => { const d = D.filter((z) => z.anahtar === anahtar(y)); return d.length ? { ...y, ...Object.fromEntries(d.map((z) => [z.k, z.v])) } : y; }));
  const gorunen = S.filter((x) => !x.sil);
  const toplam = topla(gorunen.map((x) => satirTutar(x) ?? 0n));
  const fiyatsiz = gorunen.filter((x) => x.dahil && fy(x).tip === "bos").length;
  const hatali = gorunen.filter((x) => x.dahil && (mik(x).tip !== "sayi" || fy(x).tip === "hata")).length;
  // Kaydedilecekler: değişen kayıtlı satırlar, silinen ek işler ve yeni eklenenler.
  const degisen: HakedisSatir[] = S.flatMap((x): HakedisSatir[] => {
    const m = mik(x), f = fy(x);
    const miktar = m.tip === "sayi" ? sayiya(m.v, MIKTAR) : NaN;
    const fiyat = f.tip === "sayi" ? sayiya(f.v, PARA) : null;
    if (x.id) {
      const eski = ilk.find((e) => e.id === x.id)!;
      if (x.sil) return [{ id: x.id, miktar: 0, birim_fiyat: null, sil: true }];
      return ayni(x, eski) ? [] : [{ id: x.id, miktar, birim_fiyat: fiyat, dahil: x.dahil, aciklama: x.aciklama }];
    }
    return x.sil ? [] : [{ urun_id: x.urunId, miktar, birim_fiyat: fiyat, aciklama: x.aciklama }];
  });

  const sutunlar: GirisSutun<Satir>[] = [
    { k: "kod", ad: "Kod", en: "136px", tip: "sip", hucre: (x) => x.kod },
    { k: "urun", ad: "Ürün", en: "minmax(220px,1fr)", ayak: "Toplam · KDV Hariç", hucre: (x) => (
      <>
        <p className={cn("truncate font-medium", !x.dahil && "text-muted-foreground line-through")}>{x.ad}</p>
        <p className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
          {x.kaynak === "ek" ? <Etiket ton="mavi">Ek İş</Etiket> : null}
          {x.tur === "hizmet" ? <Etiket ton="lila">Hizmet</Etiket> : null}
          {!x.dahil ? <Etiket ton="gri">Hakedişten Çıkarıldı</Etiket> : null}
        </p>
      </>
    ) },
    { k: "miktar", ad: "Miktar", en: "110px", tip: "sayi", giris: { tur: "miktar", etiket: (x) => `${x.ad} miktarı`, kilit: (x) => !x.dahil } },
    { k: "birim", ad: "Birim", en: "56px", hucre: (x) => <span className="t-yan">{x.birim}</span> },
    { k: "fiyat", ad: "Birim Fiyat", en: "130px", tip: "para", giris: { tur: "para", etiket: (x) => `${x.ad} birim fiyatı`, yer: "Fiyat", kilit: (x) => !x.dahil } },
    { k: "tutar", ad: "Tutar", en: "140px", tip: "para", ayak: paraYaz(toplam), hucre: (x) => { const t = satirTutar(x); return !x.dahil ? "—" : t == null ? <span className="font-sans t-yan">{fy(x).tip === "bos" ? "fiyat yok" : "hesaplanamadı"}</span> : paraYaz(t); } },
    { k: "islem", ad: "", en: "44px", hucre: (x) => !acik ? null : x.kaynak === "ek" ? (
      <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} ek işini sil`} className="size-10 text-muted-foreground" onClick={() => yaz(x, { sil: true })}><Trash2 aria-hidden /></Button>
    ) : x.dahil ? (
      <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} kalemini hakedişten çıkar`} title="Hakedişten çıkar" className="size-10 text-muted-foreground" onClick={() => yaz(x, { dahil: false })}><X aria-hidden /></Button>
    ) : (
      <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} kalemini hakedişe geri al`} title="Hakedişe geri al" className="size-10 text-done" onClick={() => yaz(x, { dahil: true })}><RotateCcw aria-hidden /></Button>
    ) },
  ];

  function kaydet() {
    if (hatali) { toast.error(`${hatali} satırda miktar ya da fiyat okunamıyor. Kırmızı hücreleri düzelt.`); return; }
    baslat(async () => {
      const r = await hakedisKaydet(hid, degisen, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Kaydedildi");
      router.refresh();
    });
  }
  function ekle() {
    const yeni = urunler.filter((u) => secim.includes(u.id)).map((u): Satir => ({ urunId: u.id, anahtar: `y${u.id}-${S.length}`, kaynak: "ek", kod: u.kod, ad: u.ad, tur: u.tur ?? "", birim: u.birim ?? "adet", miktar: "1", fiyat: fiyatlar[u.id] ?? "", dahil: true, aciklama: "" }));
    setS((E) => [...E, ...yeni]);
    setPencere(false);
  }
  const listeFiyat = useMemo(() => Object.fromEntries(Object.entries(fiyatlar).flatMap(([k, v]) => { const o = oku(v, PARA); return o.tip === "sayi" ? [[k, o.v]] : []; })) as Record<number, bigint>, [fiyatlar]);
  /** Excel karşılaştırmasında onaylanan farkları satırlara işler. Kaydet'e basılana kadar hiçbir şey yazılmaz. */
  function excelUygula(F: Fark[], eksikleriCikar: boolean) {
    const D = new Map(F.filter((x) => x.anahtar).map((x) => [x.anahtar!, x]));
    const yeni = F.filter((x) => x.tur === "yeni" && x.urunId).map((x, i): Satir => { const u = urunler.find((y) => y.id === x.urunId)!; return { urunId: u.id, anahtar: `x${u.id}-${S.length + i}`, kaynak: "ek", kod: u.kod, ad: u.ad, tur: u.tur ?? "", birim: u.birim ?? "adet", miktar: kutu(x.miktarE, MIKTAR), fiyat: kutu(x.fiyatE, PARA), dahil: true, aciklama: "Excel karşılaştırmasından eklendi" }; });
    setS((E) => [...E.map((y) => { const x = D.get(anahtar(y)); if (!x || y.sil) return y;
      if (x.tur === "degisti") return { ...y, miktar: kutu(x.miktarE, MIKTAR), fiyat: x.fiyatE != null ? kutu(x.fiyatE, PARA) : y.fiyat };
      if (x.tur === "eksik" && eksikleriCikar) return y.kaynak === "ek" ? { ...y, sil: true } : { ...y, dahil: false, aciklama: y.aciklama || "Excel dökümünde yok" };
      return y; }), ...yeni]);
    toast.success("Farklar hakedişe işlendi. Kontrol edip Kaydet'e bas.");
  }
  const mevcut = gorunen.map((x) => { const m = mik(x), f = fy(x); return { anahtar: anahtar(x), kod: x.kod, ad: x.ad, miktar: m.tip === "sayi" ? m.v : null, fiyat: f.tip === "sayi" ? f.v : null, dahil: x.dahil }; });

  const q = ara.toLocaleLowerCase("tr");
  const listede = urunler.filter((u) => (u.katalog ?? "Diğer") === kat);
  const bulunan = listede.filter((u) => (!tur || u.tur === tur) && (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q)));

  return (
    <div className={acik ? "pb-24" : undefined}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Kalemler <span className="ml-1 text-sm font-normal text-muted-foreground">{gorunen.length} satır</span></h2>
        {acik ? <div className="flex flex-wrap gap-2"><ExcelKarsilastir mevcut={mevcut} urunler={urunler} listeFiyat={listeFiyat} uygula={excelUygula} /><Button type="button" variant="outline" className="h-10 bg-card px-4" onClick={() => { setAra(""); setTur(""); setSecim([]); setPencere(true); }}><Plus aria-hidden /> Kalem Ekle</Button></div> : null}
      </div>
      <GirisTablo ad="Hakediş kalemleri" sutunlar={sutunlar} satirlar={gorunen} anahtar={anahtar} kapali={!acik}
        deger={(x, k) => (k === "miktar" ? x.miktar : x.fiyat)}
        ilk={(x, k) => { const e = x.id ? ilk.find((y) => y.id === x.id) : null; return e ? (k === "miktar" ? e.miktar : e.fiyat) : null; }}
        degis={degis} soluk={(x) => !x.dahil} bos="Kalem yok. Kalem Ekle ile listeden seç."
        alt={(x) => !x.dahil || x.kaynak === "ek" || x.aciklama ? (
          <Input aria-label={`${x.ad} açıklaması`} disabled={!acik} value={x.aciklama} onChange={(e) => yaz(x, { aciklama: e.target.value })}
            placeholder={!x.dahil ? "Neden çıkarıldı? Ör. önceki faturada alındı, sipariş no" : "Açıklama"} className="h-10 rounded-xl border-0 bg-yuz text-base shadow-gomuk md:text-sm" />
        ) : null} />

      {acik ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card md:left-(--menu-en)">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 text-sm text-muted-foreground">
              <b className="text-base font-semibold text-foreground sayi">{paraYaz(toplam)}</b>
              <span className="max-sm:hidden"> · KDV hariç{fiyatsiz ? ` · ${fiyatsiz} kalemin fiyatı yok` : ""}{hatali ? ` · ${hatali} satırda hata` : ""}</span>
            </p>
            {duzeltme ? <span className="rozet bg-warn-soft text-warn max-sm:hidden">Gönderilmiş hakediş düzeltiliyor</span> : null}
            {duzeltme ? null : <Islem gorunum="ikincil" baslik="Bedelsiz Kapat" aciklama={`${no} tutar aranmadan kapanır ve tamamlananlara geçer.`}
              alanlar={[{ k: "neden", etiket: "Neden", tip: "select", secenek: [["garanti", "Garanti Kapsamında"], ["bedelsiz", "Bedelsiz"]], ilk: "garanti" }, { k: "aciklama", etiket: "Açıklama", tip: "textarea", zorunlu: true }]}
              onay="Bedelsiz Kapat" islem={hakedisBedelsiz.bind(null, hid)}>Bedelsiz Kapat</Islem>}
            {degisen.length ? (
              <Button type="button" className="h-11 px-5" disabled={bekliyor} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Button>
            ) : duzeltme ? (
              <Button type="button" className="h-11 px-5" disabled>Değişiklik Yok</Button>
            ) : (
              <Islem gorunum="koyu" baslik="Hakediş Gönderildi" aciklama={`${no} hakedişi ${paraYaz(toplam)} tutarla gönderildi olarak işaretlenecek. Sonrasında kalemler değiştirilemez.`}
                alanlar={[{ k: "fatura", etiket: "Fatura No" }]} onay="İşaretle" islem={hakedisIlerle.bind(null, sid, "gonderildi")}><Send aria-hidden /> Gönderildi</Islem>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-right text-sm text-muted-foreground">Toplam <b className="ml-2 text-base font-semibold text-foreground sayi">{paraYaz(toplam)}</b> · KDV hariç</p>
      )}

      <Dialog open={pencere} onOpenChange={setPencere}>
        <DialogContent className="flex h-[min(720px,calc(100dvh-2rem))] flex-col gap-0 p-0 sm:max-w-2xl">
          <DialogHeader className="gap-3 border-b p-4 pr-12">
            <DialogTitle>Kalem Ekle</DialogTitle>
            <DialogDescription className="sr-only">Listeden ürün ya da hizmet işaretle, sonra Ekle ile hakedişe aktar.</DialogDescription>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[200px_1fr]">
              <Select value={kat} onValueChange={(v) => { setKat(v); setTur(""); }}>
                <SelectTrigger aria-label="Fiyat listesi" className="!h-11 w-full bg-card text-base md:text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{kataloglar.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
              </Select>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input aria-label="Ürün ara" autoFocus value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kod ya da ürün adı" className="h-11 bg-card pl-9 text-base md:text-sm" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Ürün türü" className="flex flex-wrap gap-1.5">
                {TUR.filter(([k]) => !k || listede.some((u) => u.tur === k)).map(([k, ad]) => (
                  <button key={k} type="button" aria-pressed={tur === k} onClick={() => setTur(k)}
                    className={cn("h-9 rounded-md bg-yuz px-3.5 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", tur === k && "bg-navy text-white")}>
                    {ad} <span className={cn("ml-1 text-muted-foreground", tur === k && "text-white/70")}>{k ? listede.filter((u) => u.tur === k).length : listede.length}</span>
                  </button>
                ))}
              </div>
              <p aria-live="polite" className="ml-auto t-yan">{bulunan.length} ürün</p>
            </div>
          </DialogHeader>
          <ul aria-label="Fiyat listesindeki ürünler" className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
            {bulunan.slice(0, 300).map((u) => {
              const isaretli = secim.includes(u.id);
              return (
                <li key={u.id}>
                  <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-yuz", isaretli && "bg-accent hover:bg-accent")}>
                    <input type="checkbox" className="size-4 shrink-0 accent-[var(--primary)]" checked={isaretli} onChange={() => setSecim(isaretli ? secim.filter((x) => x !== u.id) : [...secim, u.id])} />
                    <span className="sayi w-20 shrink-0 font-medium text-primary">{u.kod}</span>
                    <span className="min-w-0 flex-1">{u.ad}</span>
                    <span className="sayi w-24 shrink-0 text-right">{listeFiyat[u.id] != null ? paraYaz(listeFiyat[u.id]) : <span className="t-yan">fiyat yok</span>}</span>
                    <span className="w-10 shrink-0 t-yan">{u.birim}</span>
                  </label>
                </li>
              );
            })}
            {!bulunan.length ? <li className="px-4 py-10 text-center text-sm text-muted-foreground">Bu aramaya uyan ürün yok. Yazımı kontrol et ya da türü Tümü yap.</li> : null}
            {bulunan.length > 300 ? <li className="px-4 py-3 text-center t-yan">İlk 300 ürün gösteriliyor. Aramayı daralt.</li> : null}
          </ul>
          <div className="flex items-center gap-3 border-t p-4">
            <p className="flex-1 text-sm text-muted-foreground"><b className="font-semibold text-foreground">{secim.length}</b> kalem seçildi</p>
            <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setPencere(false)}>Vazgeç</Button>
            <Button type="button" className="h-11 px-5" disabled={!secim.length} onClick={ekle}>Hakedişe Ekle</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

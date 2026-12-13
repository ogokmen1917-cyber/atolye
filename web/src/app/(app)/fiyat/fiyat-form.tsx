"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Percent, Search } from "lucide-react";
import { toast } from "sonner";
import { GirisTablo, ayniDeger, type Degisim, type GirisSutun } from "@/components/giris-tablo";
import { Islem } from "@/components/islem";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { fiyatKaydet, fiyatListeAc, fiyatSil, fiyatYururluk, type FiyatSatir } from "@/lib/islem";
import { PARA, kutu, oku, sayiya, yaz } from "@/lib/para";
import { cn } from "@/lib/utils";

export type Urun = { id: number; kod: string; ad: string; birim: string | null };
type Liste = { id: number; ad: string; durum: "taslak" | "yururlukte" | "kapandi"; musteri: number; musteriAd: string; katalog: string; bas: string; bit: string | null; kaynakAd: string | null };
type Suzgec = "tumu" | "fiyatsiz" | "degisen" | "hatali";
const SAYFA = 20;
const DURUM = { taslak: ["Taslak", "bg-navy-soft text-[#1F2A44]"], yururlukte: ["Yürürlükte", "bg-done-soft text-done"], kapandi: ["Kapandı", "bg-tile text-muted-foreground"] } as const;
const IKI = "h-10 rounded-[20px] border-0 bg-navy-soft px-4 text-[#1F2A44] shadow-kabarik-kucuk hover:bg-navy-soft/80";

/** Yüzde farkı, bir ondalıkla: "+%15,0". Karşılaştırılacak fiyat yoksa null. */
function fark(yeni: bigint, eski: bigint): string {
  if (yeni === eski) return "aynı";
  if (eski === 0n) return "yeni";
  const binde = ((yeni - eski) * 10000n) / eski; // yüzdenin yüzde biri
  const yuvarlak = (binde + (binde < 0n ? -5n : 5n)) / 10n;
  const m = yuvarlak < 0n ? -yuvarlak : yuvarlak;
  return `${yuvarlak < 0n ? "−" : "+"}%${m / 10n},${m % 10n}`;
}

export function FiyatForm({ liste, urunler, ilk, karsi, duzenler, onaylar, bugun }: {
  liste: Liste; urunler: Urun[]; ilk: Record<number, string>; karsi: Record<number, string> | null; duzenler: boolean; onaylar: boolean; bugun: string;
}) {
  const router = useRouter();
  const acik = liste.durum === "taslak" && duzenler;
  const [D, setD] = useState<Record<number, string>>(ilk);
  const [suzgec, setSuzgec] = useState<Suzgec>("tumu");
  const [ara, setAra] = useState("");
  const [sayfa, setSayfa] = useState(0);
  const [hepsi, setHepsi] = useState(false);
  const [zam, setZam] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();

  const deger = (u: Urun) => D[u.id] ?? "";
  const okunan = (u: Urun) => oku(deger(u), PARA);
  const kirli = (u: Urun) => !ayniDeger("para", deger(u), ilk[u.id] ?? "");
  /** Karşılaştırma: taslakta yürürlükteki listeye göre; karşı liste yoksa kaydedilmiş değere göre. */
  const degisti = (u: Urun) => !ayniDeger("para", deger(u), (karsi ?? ilk)[u.id] ?? "");
  const sayim = useMemo(() => ({
    tumu: urunler.length,
    fiyatsiz: urunler.filter((u) => oku(D[u.id] ?? "", PARA).tip === "bos").length,
    degisen: urunler.filter((u) => !ayniDeger("para", D[u.id] ?? "", (karsi ?? ilk)[u.id] ?? "")).length,
    hatali: urunler.filter((u) => oku(D[u.id] ?? "", PARA).tip === "hata").length,
  }), [D, urunler, karsi, ilk]);
  const q = ara.trim().toLocaleLowerCase("tr");
  const suzulen = urunler.filter((u) => (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q))
    && (suzgec === "tumu" || (suzgec === "fiyatsiz" && okunan(u).tip === "bos") || (suzgec === "degisen" && degisti(u)) || (suzgec === "hatali" && okunan(u).tip === "hata")));
  const sayfaSayi = Math.max(1, Math.ceil(suzulen.length / SAYFA));
  const s = Math.min(sayfa, sayfaSayi - 1);
  const gorunen = hepsi ? suzulen : suzulen.slice(s * SAYFA, s * SAYFA + SAYFA);
  const kaydedilecek: FiyatSatir[] = urunler.filter(kirli).map((u) => { const r = okunan(u); return { urun_id: u.id, birim_fiyat: r.tip === "sayi" ? sayiya(r.v, PARA) : null }; });

  const degis = (L: Degisim[]) => setD((E) => ({ ...E, ...Object.fromEntries(L.map((d) => [d.anahtar, d.v])) }));
  function kaydet() {
    if (sayim.hatali) { toast.error(`${sayim.hatali} hücrede fiyat okunamıyor. Hatalı süzgecinden bak, kırmızı hücreleri düzelt.`); setSuzgec("hatali"); setSayfa(0); return; }
    baslat(async () => {
      const r = await fiyatKaydet(liste.id, kaydedilecek, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Kaydedildi");
      router.refresh();
    });
  }
  function zamUygula() {
    const p = oku(zam ?? "", PARA);
    if (p.tip !== "sayi" || p.v === 0n) { toast.error("Yüzdeyi sayı olarak yaz. Ör. 15 ya da 12,5"); return; }
    const yeni: Record<number, string> = {};
    for (const u of suzulen) {
      const taban = oku((karsi ?? {})[u.id] ?? deger(u), PARA);
      if (taban.tip === "sayi") yeni[u.id] = kutu((taban.v * (10000n + p.v) + 5000n) / 10000n, PARA);
    }
    setD((E) => ({ ...E, ...yeni }));
    setZam(null);
    toast.success(`${Object.keys(yeni).length} ürüne %${yaz(p.v, PARA, false)} zam uygulandı. Kaydet ile yazılır.`);
  }

  const sutunlar: GirisSutun<Urun>[] = [
    { k: "kod", ad: "Kod", en: "104px", tip: "sip", hucre: (u) => u.kod },
    { k: "urun", ad: "Ürün", en: "minmax(240px,1fr)", hucre: (u) => <span className="block truncate" title={u.ad}>{u.ad}</span> },
    { k: "birim", ad: "Birim", en: "56px", hucre: (u) => <span className="t-yan">{u.birim}</span> },
    ...(karsi ? [{ k: "karsi", ad: "Yürürlükteki", en: "140px", tip: "para" as const, hucre: (u: Urun) => { const r = oku(karsi[u.id] ?? "", PARA); return r.tip === "sayi" ? yaz(r.v, PARA) : <span className="font-sans t-yan">fiyat yok</span>; } }] : []),
    { k: "fiyat", ad: karsi ? "Yeni Fiyat" : "Birim Fiyat", en: "150px", tip: "para", giris: { tur: "para", etiket: (u) => `${u.kod} ${u.ad} fiyatı`, yer: "Fiyat" } },
    ...(karsi ? [{ k: "fark", ad: "Fark", en: "76px", tip: "sayi" as const, hucre: (u: Urun) => {
      const y = okunan(u), e = oku(karsi[u.id] ?? "", PARA);
      if (y.tip !== "sayi") return y.tip === "bos" && e.tip === "sayi" ? <span className="font-sans text-sm text-late">çıkar</span> : null;
      const f = e.tip === "sayi" ? fark(y.v, e.v) : "yeni";
      return <span className={cn("text-sm", f === "aynı" ? "font-sans text-muted-foreground" : f === "yeni" ? "font-sans text-done" : "text-done")}>{f}</span>;
    } }] : []),
  ];
  const CIP: [Suzgec, string][] = [["tumu", "Tümü"], ["fiyatsiz", "Fiyatsız"], ["degisen", karsi ? "Değişen" : "Kaydedilmemiş"], ["hatali", "Hatalı"]];

  return (
    <section aria-label={liste.ad} className={cn("min-w-0", acik && "pb-24")}>
      <div className="mb-4 flex flex-wrap items-start gap-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-3 t-bolum">{liste.ad}
            <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium", DURUM[liste.durum][1])}>{DURUM[liste.durum][0]}</span></h2>
          <dl className="mt-2.5 flex flex-wrap gap-x-7 gap-y-2">
            <div><dt className="t-etiket">Müşteri ve Katalog</dt><dd>{liste.musteriAd} · {liste.katalog}</dd></div>
            <div><dt className="t-etiket">Başlangıç</dt><dd className="sayi">{liste.bas}</dd></div>
            {liste.bit ? <div><dt className="t-etiket">Bitiş</dt><dd className="sayi">{liste.bit}</dd></div> : null}
            {liste.kaynakAd ? <div><dt className="t-etiket">Kaynak</dt><dd>{liste.kaynakAd}</dd></div> : null}
            <div><dt className="t-etiket">Fiyatlı</dt><dd className="sayi">{sayim.tumu - sayim.fiyatsiz} / {sayim.tumu}</dd></div>
          </dl>
        </div>
        <div className="ml-auto flex flex-wrap gap-2.5">
          {acik ? <Button type="button" variant="ghost" className={IKI} onClick={() => setZam("")}><Percent aria-hidden /> Toplu Zam</Button> : null}
          {acik ? <Islem gorunum="tehlike" baslik="Taslağı Sil" aciklama={`${liste.ad} taslağı ve içindeki ${sayim.tumu - sayim.fiyatsiz} fiyat silinecek. Geri alınamaz.`} onay="Taslağı Sil" islem={fiyatSil.bind(null, liste.id)}>Taslağı Sil</Islem> : null}
          {liste.durum === "yururlukte" && duzenler ? (
            <Islem gorunum="koyu" baslik="Zam Listesi Aç" aciklama={`${liste.ad} listesindeki fiyatlar yeni bir taslağa kopyalanır. Taslak yürürlüğe girince bu liste bir gün öncesiyle kapanır.`}
              alanlar={[{ k: "ad", etiket: "Liste Adı", zorunlu: true, ipucu: "Ör. 2027 Zam Listesi" }, { k: "bas", etiket: "Başlangıç Tarihi", tip: "date", zorunlu: true, ilk: bugun }]}
              onay="Taslak Aç" islem={fiyatListeAc.bind(null, { id: liste.id, musteri: liste.musteri, katalog: liste.katalog })}>Zam Listesi Aç</Islem>
          ) : null}
        </div>
      </div>

      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:w-60">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label="Ürün ara" value={ara} onChange={(e) => { setAra(e.target.value); setSayfa(0); }} placeholder="Kod ya da Ürün Adı" className="h-10 rounded-[20px] border-0 bg-yuz pl-9 text-base shadow-gomuk md:text-sm" />
        </div>
        <div role="group" aria-label="Süzgeç" className="flex flex-wrap gap-2">
          {CIP.map(([k, ad]) => (
            <button key={k} type="button" aria-pressed={suzgec === k} onClick={() => { setSuzgec(k); setSayfa(0); }}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-[18px] bg-yuz px-3.5 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", suzgec === k && "bg-navy text-white shadow-none")}>
              {ad} <span className="sayi text-[13px] opacity-80">{sayim[k]}</span>
            </button>
          ))}
        </div>
        {acik ? <p className="ml-auto t-kucuk max-xl:hidden"><kbd className="sayi mr-1 rounded-md bg-tile px-1.5 text-foreground">Enter</kbd>Alt Satır <kbd className="sayi mr-1 ml-3 rounded-md bg-tile px-1.5 text-foreground">Esc</kbd>Geri Al <kbd className="sayi mr-1 ml-3 rounded-md bg-tile px-1.5 text-foreground">Ctrl V</kbd>Excel&apos;den Yapıştır</p> : null}
      </div>

      <GirisTablo ad={`${liste.ad} fiyatları`} sutunlar={sutunlar} satirlar={gorunen} anahtar={(u) => String(u.id)} kapali={!acik}
        deger={(u) => deger(u)} ilk={(u) => ilk[u.id] ?? ""} degis={degis}
        bos={q || suzgec !== "tumu" ? "Bu süzgece uyan ürün yok." : "Bu katalogda ürün yok."} />

      <div className="mt-3 flex flex-wrap items-center gap-3 t-yan">
        <span><span className="sayi">{suzulen.length}</span> ürün{hepsi || suzulen.length <= SAYFA ? "" : <> · sayfa <span className="sayi">{s + 1} / {sayfaSayi}</span></>}</span>
        {!hepsi && sayfaSayi > 1 ? (
          <>
            <Button type="button" variant="ghost" className={IKI} disabled={s === 0} onClick={() => setSayfa(s - 1)}>Önceki</Button>
            <Button type="button" variant="ghost" className={IKI} disabled={s >= sayfaSayi - 1} onClick={() => setSayfa(s + 1)}>Sonraki</Button>
          </>
        ) : null}
        {suzulen.length > SAYFA ? <button type="button" className="ml-auto font-medium text-foreground underline-offset-4 hover:underline" onClick={() => setHepsi(!hepsi)}>{hepsi ? "Sayfalara Böl" : "Tümünü Tek Sayfada Göster"}</button> : null}
      </div>

      {acik ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 t-yan">
              <b className="sayi text-lg font-semibold text-foreground">{kaydedilecek.length}</b> kaydedilmemiş değişiklik
              <span className="max-sm:hidden"> · {sayim.fiyatsiz} ürün fiyatsız</span>
              {sayim.hatali ? <span className="text-late"> · {sayim.hatali} hücrede hata</span> : null}
            </p>
            {kaydedilecek.length ? (
              <Button type="button" className="h-10 rounded-[20px] bg-navy px-5 text-white hover:bg-navy/85" disabled={bekliyor} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Button>
            ) : onaylar ? (
              <Islem gorunum="koyu" baslik="Yürürlüğe Al" aciklama={`${liste.ad}, ${liste.bas} tarihinden itibaren geçerli olacak. ${sayim.tumu - sayim.fiyatsiz} fiyat kilitlenir, sonradan değiştirilemez.${karsi ? " Yürürlükteki liste bir gün öncesiyle kapanır." : ""}`}
                onay="Yürürlüğe Al" islem={fiyatYururluk.bind(null, liste.id)}>Yürürlüğe Al</Islem>
            ) : (
              <p className="t-yan">Yürürlüğe almayı yönetici yapar</p>
            )}
          </div>
        </div>
      ) : null}

      <Dialog open={zam != null} onOpenChange={(a) => { if (!a) setZam(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Toplu Zam</DialogTitle>
            <DialogDescription>Şu an süzülmüş {suzulen.length} üründen fiyatı olanlara uygulanır. {karsi ? "Yürürlükteki fiyat üzerinden hesaplanır." : "Kutudaki fiyat üzerinden hesaplanır."} Kuruşa yuvarlanır.</DialogDescription>
          </DialogHeader>
          <Input aria-label="Zam yüzdesi" autoFocus inputMode="decimal" placeholder="Ör. 15 ya da 12,5" value={zam ?? ""} onChange={(e) => setZam(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") zamUygula(); }} className="sayi h-11 text-base" />
          <DialogFooter>
            <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setZam(null)}>Vazgeç</Button>
            <Button type="button" className="h-10 bg-navy px-5 text-white hover:bg-navy/85" onClick={zamUygula}>Uygula</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

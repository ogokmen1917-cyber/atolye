"use client";
// Fiyat listesi: fiyat kutusuna yaz, Kaydet'e bas. Taslak ya da yürürlüğe alma adımı yoktur;
// eski fiyatları tarihiyle veritabanı saklar (v2.fiyat_guncelle).
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { GirisTablo, ayniDeger, type Degisim, type GirisSutun } from "@/components/giris-tablo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fiyatGuncelle, type FiyatSatir } from "@/lib/islem";
import { PARA, oku, sayiya } from "@/lib/para";
import { cn } from "@/lib/utils";

export type Urun = { id: number; kod: string; ad: string; birim: string | null };
type Suzgec = "tumu" | "fiyatsiz" | "degisen" | "hatali";
const SAYFA = 20;
const IKI = "h-10 rounded-[10px] border-0 bg-navy-soft px-4 text-foreground shadow-kabarik-kucuk hover:bg-navy-soft/80";

export function FiyatForm({ musteri, katalog, urunler, ilk, duzenler }: { musteri: number | null; katalog: string; urunler: Urun[]; ilk: Record<number, string>; duzenler: boolean }) {
  const router = useRouter();
  const acik = duzenler && musteri != null;
  const [D, setD] = useState<Record<number, string>>(ilk);
  const [suzgec, setSuzgec] = useState<Suzgec>("tumu");
  const [ara, setAra] = useState("");
  const [sayfa, setSayfa] = useState(0);
  const [bekliyor, baslat] = useTransition();

  const deger = (u: Urun) => D[u.id] ?? "";
  const okunan = (u: Urun) => oku(deger(u), PARA);
  const kirli = (u: Urun) => !ayniDeger("para", deger(u), ilk[u.id] ?? "");
  const sayim = useMemo(() => ({
    tumu: urunler.length,
    fiyatsiz: urunler.filter((u) => oku(D[u.id] ?? "", PARA).tip === "bos").length,
    degisen: urunler.filter((u) => !ayniDeger("para", D[u.id] ?? "", ilk[u.id] ?? "")).length,
    hatali: urunler.filter((u) => oku(D[u.id] ?? "", PARA).tip === "hata").length,
  }), [D, urunler, ilk]);
  const q = ara.trim().toLocaleLowerCase("tr");
  const suzulen = urunler.filter((u) => (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q))
    && (suzgec === "tumu" || (suzgec === "fiyatsiz" && okunan(u).tip === "bos") || (suzgec === "degisen" && kirli(u)) || (suzgec === "hatali" && okunan(u).tip === "hata")));
  const sayfaSayi = Math.max(1, Math.ceil(suzulen.length / SAYFA));
  const s = Math.min(sayfa, sayfaSayi - 1);
  const gorunen = suzulen.slice(s * SAYFA, s * SAYFA + SAYFA);
  const kaydedilecek: FiyatSatir[] = urunler.filter(kirli).map((u) => { const r = okunan(u); return { urun_id: u.id, birim_fiyat: r.tip === "sayi" ? sayiya(r.v, PARA) : null }; });

  const degis = (L: Degisim[]) => setD((E) => ({ ...E, ...Object.fromEntries(L.map((d) => [d.anahtar, d.v])) }));
  function kaydet() {
    if (sayim.hatali) { toast.error(`${sayim.hatali} hücrede fiyat okunamıyor. Kırmızı hücreleri düzelt.`); setSuzgec("hatali"); setSayfa(0); return; }
    baslat(async () => {
      const r = await fiyatGuncelle(musteri!, katalog, kaydedilecek, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Kaydedildi");
      router.refresh();
    });
  }

  const sutunlar: GirisSutun<Urun>[] = [
    { k: "kod", ad: "Kod", en: "136px", tip: "sip", hucre: (u) => u.kod },
    { k: "urun", ad: "Ürün", en: "minmax(240px,1fr)", hucre: (u) => <span className="block truncate" title={u.ad}>{u.ad}</span> },
    { k: "birim", ad: "Birim", en: "64px", hucre: (u) => <span className="t-yan">{u.birim}</span> },
    { k: "fiyat", ad: "Birim Fiyat (TL)", en: "170px", tip: "para", giris: { tur: "para", etiket: (u) => `${u.kod} ${u.ad} fiyatı`, yer: "Fiyat" } },
  ];
  const CIP: [Suzgec, string][] = [["tumu", "Tümü"], ["fiyatsiz", "Fiyatsız"], ...(sayim.degisen ? [["degisen", "Değişen"] as [Suzgec, string]] : []), ...(sayim.hatali ? [["hatali", "Hatalı"] as [Suzgec, string]] : [])];

  return (
    <section aria-label={`${katalog} fiyatları`} className={cn("min-w-0", acik && "pb-24")}>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label="Ürün ara" value={ara} onChange={(e) => { setAra(e.target.value); setSayfa(0); }} placeholder="Kod ya da Ürün Adı" className="h-10 rounded-[10px] border-0 bg-yuz pl-9 text-base shadow-gomuk md:text-sm" />
        </div>
        <div role="group" aria-label="Süzgeç" className="flex flex-wrap gap-2">
          {CIP.map(([k, ad]) => (
            <button key={k} type="button" aria-pressed={suzgec === k} onClick={() => { setSuzgec(k); setSayfa(0); }}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-yuz px-3.5 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", suzgec === k && "bg-navy text-white shadow-none")}>
              {ad} <span className="sayi opacity-80">{sayim[k]}</span>
            </button>
          ))}
        </div>
        <p className="ml-auto t-yan">{acik ? "Fiyatı kutuya yaz, Enter ile alt satıra geç. Excel'den yapıştırılabilir" : duzenler ? "Bu kataloğun müşterisi tanımlı değil; fiyat girilemez" : "Fiyatları yalnız yetkili kişi değiştirir"}</p>
      </div>

      <GirisTablo ad={`${katalog} fiyatları`} sutunlar={sutunlar} satirlar={gorunen} anahtar={(u) => String(u.id)} kapali={!acik}
        deger={(u) => deger(u)} ilk={(u) => ilk[u.id] ?? ""} degis={degis}
        bos={q || suzgec !== "tumu" ? "Bu süzgece uyan ürün yok." : "Bu katalogda ürün yok."} />

      <div className="mt-3 flex flex-wrap items-center gap-3 t-yan">
        <span><span className="sayi">{suzulen.length}</span> ürün{suzulen.length <= SAYFA ? "" : <> · sayfa <span className="sayi">{s + 1} / {sayfaSayi}</span></>}</span>
        {sayfaSayi > 1 ? (
          <>
            <Button type="button" variant="ghost" className={IKI} disabled={s === 0} onClick={() => setSayfa(s - 1)}>Önceki</Button>
            <Button type="button" variant="ghost" className={IKI} disabled={s >= sayfaSayi - 1} onClick={() => setSayfa(s + 1)}>Sonraki</Button>
          </>
        ) : null}
      </div>

      {acik && kaydedilecek.length ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 t-yan">
              <b className="sayi text-base font-semibold text-foreground">{kaydedilecek.length}</b> fiyat değişti
              {sayim.hatali ? <span className="text-late"> · {sayim.hatali} hücrede hata</span> : null}
            </p>
            <Button type="button" variant="ghost" className={IKI} disabled={bekliyor} onClick={() => { setD(ilk); setSuzgec("tumu"); }}>Vazgeç</Button>
            <Button type="button" className="h-10 rounded-[10px] bg-navy px-5 text-white hover:bg-navy/85" disabled={bekliyor} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

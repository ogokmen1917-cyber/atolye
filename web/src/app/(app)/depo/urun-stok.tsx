"use client";
// Depo · Ürün Stoğu: bitmiş ve stok için üretilmiş ürünler. Seçilen ürünler kritik takipte (en az adet).
// Sağda Kritik Takip: takipteki ürünler ve en az stoğu girilmiş malzemeler, en kötü durumdaki üstte.
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, Bell, BellRing, ClipboardCheck, PackagePlus, Search, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Islem } from "@/components/islem";
import { UrunSec, type Urun } from "@/components/urun-sec";
import { Button } from "@/components/ui/button";
import { stokIsiAcForm, stokTakipAyarla, topluStokGiris, urunStokIslem } from "@/lib/islem";
import { katHex } from "@/lib/satis";
import { cn } from "@/lib/utils";
import { D, durumu } from "@/lib/depo";

export type DUrun = { urun_id: number; kod: string; ad: string; katalog: string | null; tur: string; birim: string; eldeki: number; ayrilan: number; uretimde: number; isler: string | null; takip: boolean; en_az: number | null; kullanim_90: number };
export type DMalz = { malzeme_id: number; kod: string; ad: string; birim: string; eldeki: number; min_stok: number | null };
const sayi = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const SUZ = [["hepsi", "Hepsi"], ["takip", "Takipteki"], ["kritik", "Kritik"]] as const;

export function UrunStok({ urunler, malzemeler, secilebilir, yazar, stokIsi, bugun }: { urunler: DUrun[]; malzemeler: DMalz[]; secilebilir: Urun[]; yazar: boolean; stokIsi: boolean; bugun: string }) {
  const router = useRouter();
  const [suz, setSuz] = useState<(typeof SUZ)[number][0]>("hepsi");
  const [q, setQ] = useState("");
  const [kat, setKat] = useState("");
  const [girisAcik, setGirisAcik] = useState(false);
  const [bekliyor, baslat] = useTransition();

  const S = useMemo(() => urunler.map((u) => { const kul = u.eldeki - u.ayrilan; return { ...u, kul, d: durumu(kul, u.uretimde, u.en_az) }; }), [urunler]);
  const kataloglar = [...new Set(S.map((x) => x.katalog ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const aranan = q.trim().toLocaleLowerCase("tr");
  const L = S.filter((x) => (suz === "hepsi" || (suz === "takip" ? x.takip : x.d === D.kritik)) && (!kat || (x.katalog ?? "Diğer") === kat) && (!aranan || `${x.kod} ${x.ad}`.toLocaleLowerCase("tr").includes(aranan)))
    .sort((a, b) => a.d.sira - b.d.sira || a.ad.localeCompare(b.ad, "tr"));
  const say = { hepsi: S.length, takip: S.filter((x) => x.takip).length, kritik: S.filter((x) => x.d === D.kritik).length };

  // Kritik takip paneli: ürünler + en az stoğu girilmiş malzemeler.
  const panel = [
    ...S.filter((x) => x.takip && x.en_az != null).map((x) => ({ k: `u${x.urun_id}`, ad: x.ad, kod: x.kod, birim: "adet", kul: x.kul, enAz: x.en_az!, uretimde: x.uretimde, d: x.d, urun: x })),
    ...malzemeler.filter((m) => m.min_stok != null).map((m) => ({ k: `m${m.malzeme_id}`, ad: m.ad, kod: m.kod, birim: m.birim, kul: m.eldeki, enAz: m.min_stok!, uretimde: 0, d: durumu(m.eldeki, 0, m.min_stok), urun: null })),
  ].sort((a, b) => a.d.sira - b.d.sira || a.kul / Math.max(a.enAz, 1) - b.kul / Math.max(b.enAz, 1));

  const takipBtn = (x: (typeof S)[number]) => yazar ? (
    <Islem gorunum="ikincil" className={cn("size-9 rounded-xl px-0 shadow-none", x.takip && "bg-[#FBF1DC] text-[#A86A0C] hover:bg-[#F6E6C4]")} baslik={x.takip ? "Kritik Takip" : "Kritik Takibe Al"}
      aciklama={`${x.kod} · ${x.ad}. Kullanılabilir adet bu sayının altına düşünce kritik olur. Takipten çıkarmak için boş bırak.`}
      alanlar={[{ k: "enaz", etiket: "En Az Adet", ilk: x.en_az != null ? String(x.en_az) : "", ipucu: x.kullanim_90 ? `Son 90 günde ${sayi(x.kullanim_90)} adet kullanıldı` : undefined }]}
      onay="Kaydet" islem={stokTakipAyarla.bind(null, x.urun_id)}>
      {x.takip ? <BellRing aria-hidden /> : <Bell aria-hidden />}<span className="sr-only">{x.takip ? `${x.kod} takibini düzenle` : `${x.kod} kritik takibe al`}</span>
    </Islem>
  ) : null;
  const isBtn = (x: (typeof S)[number], koyu?: boolean, adet?: number) => yazar && stokIsi && x.tur === "uretim" ? (
    <Islem gorunum={koyu ? "koyu" : "ikincil"} className={cn("h-9 px-3", !koyu && "size-9 rounded-xl px-0 shadow-none")} baslik="Stok İşi Aç" aciklama={`${x.kod} · ${x.ad}. Müşterisiz üretim; parçalar bitince depoya girer. Plan ekranında gri kart olarak görünür.`}
      alanlar={[{ k: "adet", etiket: "Adet", zorunlu: true, ilk: String(adet ?? Math.max(1, (x.en_az ?? 0) - x.kul - x.uretimde) ) }, { k: "gun", etiket: "İlk Adım Günü (boşsa plan havuzuna)", tip: "date", ilk: "" }, { k: "aciklama", etiket: "Not", ilk: "Depo kritik stok" }]}
      onay="Stok İşini Aç" islem={stokIsiAcForm.bind(null, x.urun_id)}>
      <PackagePlus aria-hidden />{adet ? `${adet} adet stok işi` : <span className="sr-only">{x.kod} stok işi aç</span>}
    </Islem>
  ) : null;
  const islemBtn = (x: (typeof S)[number], tip: "giris" | "sayim") => yazar ? (
    <Islem gorunum="ikincil" className="size-9 rounded-xl px-0 shadow-none" baslik={`${tip === "giris" ? "Stok Girişi" : "Sayım"} · ${x.kod}`}
      aciklama={`${x.ad}. Depoda ${sayi(x.eldeki)} adet${x.ayrilan ? `, ${sayi(x.ayrilan)} adedi siparişe ayrılmış` : ""}. ${tip === "giris" ? "Gelen adet depodakine eklenir." : "Saydığın adet depodakinin yerine geçer; fark kayda düşer."}`}
      alanlar={[{ k: "miktar", etiket: tip === "giris" ? "Gelen Adet" : "Sayılan Adet", zorunlu: true }, { k: "aciklama", etiket: "Açıklama" }]} onay="Kaydet" islem={urunStokIslem.bind(null, x.urun_id, tip)}>
      {tip === "giris" ? <ArrowDownToLine aria-hidden /> : <ClipboardCheck aria-hidden />}<span className="sr-only">{x.kod} {tip === "giris" ? "stok girişi" : "sayım"}</span>
    </Islem>
  ) : null;

  function topluGir(U: Urun[], miktar: Record<number, string>) {
    setGirisAcik(false);
    baslat(async () => {
      const r = await topluStokGiris(U.map((u) => ({ urun: u.id, miktar: miktar[u.id] || "1" })), crypto.randomUUID());
      if (r.hata) toast.error(r.hata); else { toast.success(r.mesaj ?? "Stoğa girildi"); router.refresh(); }
    });
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-label="Ürün stoğu" className="min-w-0">
        <header className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-1 text-base font-semibold">Ürün Stoğu</h2>
          <div className="anahtar ml-auto" role="group" aria-label="Süz">
            {SUZ.map(([k, ad]) => (
              <button key={k} type="button" aria-pressed={suz === k} aria-current={suz === k ? "true" : undefined} onClick={() => setSuz(k)} className="anahtar-oge">
                {k === "takip" ? <BellRing className="size-4" aria-hidden /> : k === "kritik" ? <TriangleAlert className="size-4" aria-hidden /> : null}{ad}<span className="sayi text-xs opacity-60">{say[k]}</span>
              </button>
            ))}
          </div>
        </header>
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Ürün ara</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün kodu ya da adı ara" className="h-10 w-full rounded-xl bg-card pr-9 pl-9 text-base ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
            {q ? <button type="button" onClick={() => setQ("")} aria-label="Aramayı temizle" className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-tile"><X className="size-4" aria-hidden /></button> : null}
          </label>
          <label className="sr-only" htmlFor="depo-kat">Katalog</label>
          <select id="depo-kat" value={kat} onChange={(e) => setKat(e.target.value)} className="h-10 rounded-xl bg-card px-3 text-base ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
            <option value="">Bütün kataloglar</option>
            {kataloglar.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          {yazar ? <Button className="h-10 px-4" onClick={() => setGirisAcik(true)} disabled={bekliyor}><ArrowDownToLine aria-hidden />Stok Girişi</Button> : null}
        </div>

        <div className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-[#E7E4DD] bg-[#FAF9F6] px-4 py-2 t-yan md:grid-cols-[minmax(0,1fr)_72px_96px_72px_150px_auto]" aria-hidden>
            <span>Ürün</span><span className="text-right max-md:hidden">Depoda</span><span className="text-right max-md:hidden">Kullanılabilir</span><span className="text-right max-md:hidden">Üretimde</span><span className="pl-3 max-md:hidden">Durum</span><span />
          </div>
          <ul>
            {L.map((x) => (
              <li key={x.urun_id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-b border-[#F1EFEA] py-2.5 pr-3 pl-4 last:border-0 md:grid-cols-[minmax(0,1fr)_72px_96px_72px_150px_auto]">
                <i aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r" style={{ background: katHex(x.katalog) }} />
                <span className="min-w-0">
                  <span className="block truncate font-medium"><span className="sayi mr-1.5 text-primary">{x.kod}</span>{x.ad}</span>
                  <span className="block truncate t-kucuk">{x.katalog ?? "Diğer"}{x.kullanim_90 ? <> · son 90 gün <span className="sayi">{sayi(x.kullanim_90)}</span> sipariş edildi</> : null}{x.isler ? ` · ${x.isler}` : ""}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm md:hidden">
                    <span>Depoda <b className="sayi font-medium">{sayi(x.eldeki)}</b></span>
                    {x.ayrilan ? <span className="text-muted-foreground">ayrılan <span className="sayi">{sayi(x.ayrilan)}</span></span> : null}
                    <span>Kullanılabilir <b className={cn("sayi", x.d === D.kritik && "text-late")}>{sayi(x.kul)}</b></span>
                    {x.uretimde ? <span className="text-muted-foreground">üretimde <span className="sayi">+{sayi(x.uretimde)}</span></span> : null}
                    <span className="rounded-md px-1.5 text-xs font-medium" style={{ background: x.d.zemin, color: x.d.renk }}>{x.d.ad}{x.en_az != null ? ` · en az ${sayi(x.en_az)}` : ""}</span>
                  </span>
                </span>
                <span className="text-right max-md:hidden"><span className="sayi block">{sayi(x.eldeki)}</span>{x.ayrilan ? <span className="block t-kucuk whitespace-nowrap"><span className="sayi">{sayi(x.ayrilan)}</span> ayrılmış</span> : null}</span>
                <span className={cn("sayi text-right text-base font-medium max-md:hidden", x.d === D.kritik && "text-late")}>{sayi(x.kul)}</span>
                <span className="sayi text-right text-muted-foreground max-md:hidden" title={x.isler ?? undefined}>{x.uretimde ? `+${sayi(x.uretimde)}` : "—"}</span>
                <span className="min-w-0 pl-3 max-md:hidden">
                  <span className="inline-flex rounded-lg px-2 py-0.5 text-sm font-medium whitespace-nowrap" style={{ background: x.d.zemin, color: x.d.renk }}>{x.d.ad}</span>
                  {x.en_az != null ? (
                    <span className="mt-1 flex items-center gap-2"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#ECEBE6]"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, (100 * Math.max(0, x.kul)) / Math.max(1, x.en_az * 1.6))}%`, background: x.d.renk }} /></span><span className="t-kucuk whitespace-nowrap">en az <span className="sayi">{sayi(x.en_az)}</span></span></span>
                  ) : null}
                </span>
                <span className="flex items-center justify-end gap-1">{takipBtn(x)}{islemBtn(x, "giris")}{islemBtn(x, "sayim")}{isBtn(x) ?? (yazar && stokIsi ? <span className="size-9 shrink-0 max-md:hidden" aria-hidden /> : null)}</span>
              </li>
            ))}
            {!L.length ? (
              <li className="px-4 py-10 text-center">
                <p className="font-medium">{S.length ? "Bu süzgece uyan ürün yok." : "Depoda henüz ürün yok"}</p>
                {!S.length ? <p className="mx-auto mt-1 max-w-md t-yan">Stok işi bitince ürünler buraya kendiliğinden girer. Elinde olanları Stok Girişi ile ekleyebilirsin; zile basıp en az adet verdiğin ürünler kritik takipte izlenir.</p> : null}
              </li>
            ) : null}
          </ul>
        </div>
        <p className="mt-2 t-kucuk">Ayrılmış: onaylı siparişlere ayrılan adet. Kullanılabilir = depoda − ayrılmış. Üretimde: açık stok işlerinden gelecek adet. Zil ürünü kritik takibe alır.</p>
      </section>

      <section aria-label="Kritik takip" className="min-w-0 xl:sticky xl:top-24">
        <h2 className="mb-3 flex items-baseline gap-2 text-base font-semibold"><BellRing className="size-4 self-center" aria-hidden />Kritik Takip<span className="sayi text-sm font-normal text-muted-foreground">{panel.length}</span><span className="ml-auto t-kucuk font-normal">en kötü durumdaki üstte</span></h2>
        <div className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          {panel.map((x) => {
            const eksik = Math.ceil(Math.max(0, x.enAz - x.kul - x.uretimde));
            return (
              <div key={x.k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-[#F1EFEA] px-4 py-3 last:border-0">
                <span className="min-w-0">
                  <b className="block truncate font-medium">{x.ad}</b>
                  <span className="t-kucuk">Kullanılabilir <b className="sayi" style={{ color: x.d.renk }}>{sayi(x.kul)}</b> / en az <span className="sayi">{sayi(x.enAz)}</span> {x.birim}{x.uretimde ? <> · üretimde <span className="sayi">+{sayi(x.uretimde)}</span></> : null}{!x.urun ? " · malzeme" : ""}</span>
                </span>
                <span className="inline-flex justify-self-end rounded-lg px-2 py-0.5 text-sm font-medium" style={{ background: x.d.zemin, color: x.d.renk }}>{x.d.ad}</span>
                <span className="col-span-2 flex items-center gap-3">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#ECEBE6]"><i className="block h-full rounded-full" style={{ width: `${Math.min(100, (100 * Math.max(0, x.kul)) / Math.max(1, x.enAz))}%`, background: x.d.renk }} /></span>
                  {x.urun && x.d === D.kritik && eksik ? isBtn(x.urun, true, eksik) : null}
                </span>
              </div>
            );
          })}
          {!panel.length ? <p className="px-4 py-8 text-center t-yan">Takipte ürün yok. Listede zile basıp en az adet ver; malzemelerde en az stok girilenler de burada görünür.</p> : null}
        </div>
        <p className="mt-2 t-kucuk">Kritik olan üretilen ürünlerde düğme eksik adet kadar stok işi açar; iş Plan havuzuna düşer. Bugün {new Date(bugun + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" })}.</p>
      </section>

      <UrunSec acik={girisAcik} kapat={() => setGirisAcik(false)} urunler={secilebilir} katalog={null} katalogDegisir onay="Stoğa Gir" sec={topluGir} />
    </div>
  );
}

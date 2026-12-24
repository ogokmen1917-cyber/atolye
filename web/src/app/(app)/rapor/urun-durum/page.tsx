// Ürün Durumu raporu: bir ürün seçilir; o üründen hangi siparişte kaç adet var, şu an nerede (üretimde hangi bölümde,
// hazır, sevk edildi, takıldı), tahmini bitişi ve termini ne, tek tabloda görünür. Ürün seçilmemişse açık işlerdeki ürünler listelenir.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, Search } from "lucide-react";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { SayfaBasi, Sayfalama } from "@/components/parca";
import { ExcelDugme, YazdirDugme } from "@/components/rapor-arac";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { adres } from "@/lib/liste";
import type { Sat, Sut } from "@/lib/rapor";
import { ASAMA_AD, baslik, bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { kalemAdetleri, tahminYukle, type KalemAdet } from "@/lib/urun-durum";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ürün Durumu · AtOlye 2.0" };
type Sorgu = Promise<{ u?: string; q?: string; kapsam?: string; il?: string; ilce?: string; sira?: string; sayfa?: string }>;
type Kalem = { id: number; siparis_id: number; urun_id: number; miktar: number };
type SipSatir = { siparis_id: number; no: string; bayi: string; il: string | null; ilce: string | null; asama: string; termin: string | null };
type Urun = { id: number; kod: string; ad: string; birim: string | null; tur: string | null; katalog: string | null };
const SAYFA = 40;
const sy = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 3 });
const KAPALI = ["tamam", "iptal"];

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const uid = /^\d+$/.test(p.u ?? "") ? +p.u! : null;
  const hepsiKapsam = p.kapsam === "hepsi";
  const git = (d: Record<string, string | undefined>) => adres("/rapor/urun-durum", { u: p.u, q: p.q, kapsam: p.kapsam, il: p.il, ilce: p.ilce, sira: p.sira, ...d, sayfa: d.sayfa });
  const bugun = bugunTr();

  if (!uid) {
    // Ürün seçimi: açık işlerde geçen ürünler, en çok adedi olan üstte. Arama kod ve adda çalışır.
    const S = await hepsi<SipSatir>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,ilce,asama,termin").not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb);
    const acik = new Set(S.map((x) => x.siparis_id));
    const [KL, U] = await Promise.all([
      hepsi<Kalem>((s) => s.from("kalem").select("id,siparis_id,urun_id,miktar").order("id"), sb),
      hepsi<Urun>((s) => s.from("urun").select("id,kod,ad,birim,tur,katalog").order("kod"), sb),
    ]);
    const ozet = new Map<number, { adet: number; sip: Set<number> }>();
    for (const k of KL) if (acik.has(k.siparis_id)) { const o = ozet.get(k.urun_id) ?? { adet: 0, sip: new Set<number>() }; o.adet += +k.miktar || 0; o.sip.add(k.siparis_id); ozet.set(k.urun_id, o); }
    const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
    type R = Urun & { adet: number; sip: number };
    const L: R[] = U.map((u) => ({ ...u, adet: ozet.get(u.id)?.adet ?? 0, sip: ozet.get(u.id)?.sip.size ?? 0 }))
      .filter((u) => (q ? `${u.kod} ${u.ad}`.toLocaleLowerCase("tr").includes(q) : u.sip > 0))
      .sort((a, b) => b.sip - a.sip || b.adet - a.adet || a.kod.localeCompare(b.kod, "tr", { numeric: true }));
    const sut: Sutun<R>[] = [
      { k: "kod", ad: "Kod", en: "130px", tip: "sip", sirala: (x) => x.kod, hucre: (x) => x.kod },
      { k: "ad", ad: "Ürün", en: "minmax(260px,1fr)", sirala: (x) => x.ad, hucre: (x) => <span className="block truncate font-medium">{baslik(x.ad)}</span> },
      { k: "katalog", ad: "Fiyat Listesi", en: "180px", sirala: (x) => x.katalog, hucre: (x) => <span className="block truncate text-sm text-muted-foreground">{x.katalog ?? "—"}</span> },
      { k: "sip", ad: "Açık Sipariş", en: "110px", tip: "sayi", sirala: (x) => x.sip, hucre: (x) => sy(x.sip) },
      { k: "adet", ad: "Açık Adet", en: "110px", tip: "sayi", sirala: (x) => x.adet, hucre: (x) => <>{sy(x.adet)} <span className="font-sans t-kucuk">{x.birim ?? ""}</span></> },
    ];
    const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1), sirada = p.sira ? sirali(L, sut, p.sira) : L;
    return (
      <>
        <SayfaBasi baslik="Ürün Durumu" alt={q ? <><span className="sayi">{L.length}</span> ürün bulundu</> : <><span className="sayi">{L.length}</span> ürün açık işlerde · birini seç, nerede kaç tane olduğunu gör</>}>
          <form action="/rapor/urun-durum" role="search" className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Ürün ara" placeholder="Ürün kodu ya da adı" className="h-10 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
          </form>
        </SayfaBasi>
        <Tablo ad="Ürünler" sutunlar={sut} satirlar={sirada.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={860} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })}
          href={(x) => ({ yol: `/rapor/urun-durum?u=${x.id}`, ad: `${x.kod} ürün durumu` })} bos={q ? "Bu aramaya uyan ürün yok." : "Açık işlerde ürün yok."} />
        <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
      </>
    );
  }

  const [{ data: urun }, KL] = await Promise.all([
    sb.from("urun").select("id,kod,ad,birim,tur,katalog").eq("id", uid).maybeSingle(),
    hepsi<Kalem>((s) => s.from("kalem").select("id,siparis_id,urun_id,miktar").eq("urun_id", uid).order("id"), sb),
  ]);
  const u = urun as Urun | null;
  if (!u) return <><SayfaBasi baslik="Ürün Durumu" alt="Ürün bulunamadı." /><Link href="/rapor/urun-durum" className="text-sm underline">Ürün listesine dön</Link></>;
  const sipIdler = [...new Set(KL.map((k) => k.siparis_id))];
  const S: SipSatir[] = [];
  for (let i = 0; i < sipIdler.length; i += 150) S.push(...await hepsi<SipSatir>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,ilce,asama,termin").in("siparis_id", sipIdler.slice(i, i + 150)).order("siparis_id"), sb));
  const sip = new Map(S.map((x) => [x.siparis_id, x]));
  const { T, K, bolumAd } = await tahminYukle(sb, bugun);
  const kapsamda = KL.filter((k) => { const x = sip.get(k.siparis_id); return x && x.asama !== "iptal" && (hepsiKapsam || !KAPALI.includes(x.asama)); });
  const A = await kalemAdetleri(sb, kapsamda.map((k) => k.id), K, bolumAd);

  type R = SipSatir & { miktar: number; a: KalemAdet; tahmini: string | null; yer: string };
  // Aynı siparişte ürün birden çok kalemdeyse tek satırda toplanır.
  const tumu: R[] = [...Map.groupBy(kapsamda, (k) => k.siparis_id)].map(([sid, G]) => {
    const x = sip.get(sid)!, a: KalemAdet = { parca: 0, uretimde: 0, hazir: 0, sevk: 0, takilan: 0, bolumler: [] };
    for (const k of G) { const y = A.get(k.id); if (!y) continue; a.parca += y.parca; a.uretimde += y.uretimde; a.hazir += y.hazir; a.sevk += y.sevk; a.takilan += y.takilan; a.bolumler.push(...y.bolumler); }
    const bolum = [...Map.groupBy(a.bolumler, (b) => b.ad)].map(([ad, L]) => `${baslik(ad)} ${sy(L.reduce((t, b) => t + b.adet, 0))}`).join(" · ");
    const yer = a.uretimde > 0 ? (bolum || "Üretimde") : a.hazir > 0 ? "Depoda, sevk bekliyor" : a.sevk > 0 ? (a.takilan >= a.sevk ? "Takıldı" : "Sahada") : ASAMA_AD[x.asama] ?? x.asama;
    return { ...x, miktar: G.reduce((t, k) => t + (+k.miktar || 0), 0), a, tahmini: a.uretimde > 0 ? T.get(sid)?.tahmini ?? null : null, yer };
  });
  const suzulu = ilSuz(tumu, p).sort((a, b) => (a.termin ?? "9").localeCompare(b.termin ?? "9") || a.no.localeCompare(b.no, "tr", { numeric: true }));
  const top = (f: (x: R) => number) => suzulu.reduce((t, x) => t + f(x), 0);
  const kutular: [string, number, string][] = [
    ["Sipariş Edilen", top((x) => x.miktar), `${suzulu.length} siparişte`], ["Üretimde", top((x) => x.a.uretimde), "henüz bitmedi"],
    ["Hazır, Sevk Bekliyor", top((x) => x.a.hazir), "depoda"], ["Sevk Edildi", top((x) => x.a.sevk), "yolda ya da sahada"], ["Takıldı", top((x) => x.a.takilan), "montaj ziyaretlerinde"],
  ];
  const sut: Sutun<R>[] = [
    { k: "no", ad: "Sipariş", en: "110px", tip: "sip", sirala: (x) => x.no, hucre: (x) => x.no },
    { k: "bayi", ad: "İstasyon", en: "minmax(200px,1.2fr)", sirala: (x) => x.bayi, hucre: (x) => <span className="block truncate font-medium">{kisaAd(x.bayi)}</span>, ayak: "Toplam" },
    { k: "il", ad: "İl / İlçe", en: "150px", sirala: (x) => (x.il ? `${x.il} ${x.ilce ?? ""}` : null), hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
    { k: "miktar", ad: "Adet", en: "80px", tip: "sayi", sirala: (x) => x.miktar, hucre: (x) => sy(x.miktar), ayak: sy(top((x) => x.miktar)) },
    { k: "yer", ad: "Şu An Nerede", en: "minmax(220px,1.4fr)", sirala: (x) => x.yer, hucre: (x) => (
      <span className="flex min-w-0 items-center gap-2"><span className={cn("rozet shrink-0", x.a.uretimde > 0 ? "bg-warn-soft text-warn" : x.a.hazir > 0 ? "bg-done-soft text-done" : x.a.sevk > 0 ? "bg-navy-soft text-foreground" : "bg-muted text-muted-foreground")}>{x.a.uretimde > 0 ? "Üretimde" : x.a.hazir > 0 ? "Hazır" : x.a.sevk > 0 ? "Sevk Edildi" : ASAMA_AD[x.asama] ?? x.asama}</span><span className="truncate text-sm" title={x.yer}>{x.a.uretimde > 0 || x.a.hazir > 0 || x.a.sevk > 0 ? x.yer : ""}</span></span>
    ) },
    { k: "uretimde", ad: "Üretimde", en: "90px", tip: "sayi", sirala: (x) => x.a.uretimde, hucre: (x) => sy(x.a.uretimde), ayak: sy(top((x) => x.a.uretimde)) },
    { k: "hazir", ad: "Hazır", en: "80px", tip: "sayi", sirala: (x) => x.a.hazir, hucre: (x) => sy(x.a.hazir), ayak: sy(top((x) => x.a.hazir)) },
    { k: "sevk", ad: "Sevk", en: "80px", tip: "sayi", sirala: (x) => x.a.sevk, hucre: (x) => sy(x.a.sevk), ayak: sy(top((x) => x.a.sevk)) },
    { k: "takilan", ad: "Takılan", en: "80px", tip: "sayi", sirala: (x) => x.a.takilan, hucre: (x) => sy(x.a.takilan), ayak: sy(top((x) => x.a.takilan)) },
    { k: "tahmin", ad: "Tahmini Bitiş", en: "110px", sirala: (x) => x.tahmini, hucre: (x) => x.a.uretimde > 0 ? <span className={cn("sayi text-sm", x.tahmini && x.termin && x.tahmini > x.termin && "font-semibold text-late")}>{tarih(x.tahmini) ?? "—"}</span> : <span className="t-yan">bitti</span> },
    { k: "termin", ad: "Termin", en: "90px", sirala: (x) => x.termin, hucre: (x) => <span className={cn("sayi text-sm", x.termin && x.termin < bugun && !KAPALI.includes(x.asama) && x.asama !== "hakedis" && "font-semibold text-late")}>{tarih(x.termin) ?? "—"}</span> },
  ];
  const L = p.sira ? sirali(suzulu, sut, p.sira) : suzulu;
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const xSut: Sut[] = [
    { k: "no", ad: "Sipariş", tip: "sip", en: "" }, { k: "bayi", ad: "İstasyon", en: "" }, { k: "il", ad: "İl / İlçe", en: "" }, { k: "miktar", ad: "Adet", tip: "sayi", en: "" }, { k: "yer", ad: "Şu An Nerede", en: "" },
    { k: "uretimde", ad: "Üretimde", tip: "sayi", en: "" }, { k: "hazir", ad: "Hazır", tip: "sayi", en: "" }, { k: "sevk", ad: "Sevk", tip: "sayi", en: "" }, { k: "takilan", ad: "Takılan", tip: "sayi", en: "" },
    { k: "tahmin", ad: "Tahmini Bitiş", tip: "tarih", en: "" }, { k: "termin", ad: "Termin", tip: "tarih", en: "" },
  ];
  const xSat: Sat[] = L.map((x) => ({ id: String(x.siparis_id), h: { no: x.no, bayi: kisaAd(x.bayi), il: [baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / "), miktar: x.miktar, yer: x.yer, uretimde: x.a.uretimde, hazir: x.a.hazir, sevk: x.a.sevk, takilan: x.a.takilan, tahmin: x.tahmini, termin: x.termin } }));
  const parcasiz = u.tur !== "uretim";

  return (
    <>
      <Link href="/rapor/urun-durum" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Ürün Durumu</Link>
      <SayfaBasi baslik={<><span className="sayi text-primary">{u.kod}</span> · {baslik(u.ad)}</>} alt={<>{hepsiKapsam ? "Kapanan işler dahil" : "Yalnız açık işler"} · adetler {u.birim ?? "adet"} cinsinden{parcasiz ? " · bu ürün atölyede üretilmiyor, parça takibi yok" : ""}</>}>
        <nav aria-label="Kapsam" className="anahtar print:hidden">
          <Link href={git({ kapsam: undefined, sayfa: undefined })} aria-current={!hepsiKapsam ? "true" : undefined} className="anahtar-oge">Açık İşler</Link>
          <Link href={git({ kapsam: "hepsi", sayfa: undefined })} aria-current={hepsiKapsam ? "true" : undefined} className="anahtar-oge">Hepsi</Link>
        </nav>
        <span className="flex gap-2 print:hidden"><ExcelDugme ad={`Ürün Durumu ${u.kod}`} sutunlar={xSut} satirlar={xSat} /><YazdirDugme /></span>
      </SayfaBasi>
      <dl className="mb-3 grid grid-cols-2 overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk sm:grid-cols-5">
        {kutular.map(([ad, n, alt]) => (
          <div key={ad} className="border-(--satir-cizgi) px-5 py-3 max-sm:border-b sm:border-r sm:last:border-r-0">
            <dt className="t-yan">{ad}</dt><dd className="sayi text-[28px] leading-tight">{sy(n)}</dd><dd className="t-kucuk">{alt}</dd>
          </div>
        ))}
      </dl>
      <IlSuzgec yol="/rapor/urun-durum" satirlar={tumu} p={p} sakla={{ u: String(uid), kapsam: p.kapsam, sira: p.sira }} className="mb-3 print:hidden" />
      <Tablo ad={`${u.kod} ürün durumu`} sutunlar={sut} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1280} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} siparişi` })} bos={hepsiKapsam ? "Bu ürün hiçbir siparişte yok." : "Bu ürün açık işlerde yok. Kapananları görmek için Hepsi'ni seç."} />
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
    </>
  );
}

export default function UrunDurumu({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

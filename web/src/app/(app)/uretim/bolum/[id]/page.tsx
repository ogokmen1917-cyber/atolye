// Bölüm Ekranı: ustanın işi. Bu bölümde şimdi yapılabilen işler iç termin sırasıyla durur; biten miktar buradan bildirilir.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Undo2 } from "lucide-react";
import { UretimBasi } from "@/components/uretim-basi";
import { Islem } from "@/components/islem";
import { Sayfalama, Secim } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { adimMiktarBildir, adimMiktarGeriAl, type AdimPay } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { MIKTAR, kutu, sayidan, yaz } from "@/lib/para";
import { baslik, bugunTr, kalanGun, katHex, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Bölüm Ekranı · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; q?: string; sayfa?: string }>;
type Adim = { id: number; sira: number; durum: string; biten: number; plan_gun: string | null; parca: { id: number; no: number; miktar: number; kalem: { id: number; birim: string; siparis_id: number; urun: { kod: string; ad: string } | null; siparis: { id: number; no: string; katalog: string | null; bayi: { ad: string; il: string | null } | null } | null } | null } | null };
type Yap = { adim_id: number; hedef: number; biten: number; yapilabilir: number };
/** Ekrandaki bir satır: bir siparişin bir kalemi. Kalemin bu bölümdeki bütün parçalarını toplar. */
type Satir = { kalem: number; siparis: number; no: string; bayi: string; il: string; katalog: string | null; kod: string; ad: string; birim: string; hedef: bigint; biten: bigint; yap: bigint; parca: number; adimlar: AdimPay[]; termin: string | null; sevk: string | null; plan: string | null };
const SAYFA = 20;
const m = (v: bigint) => yaz(v, MIKTAR);

/** Sevk ve Montaj Planı'nda sevk günü verilmiş iş: o güne yetişmesi için öne alındı. */
function SevkRozet({ gun }: { gun: string | null }) {
  if (!gun) return null;
  return <span className="mt-1 inline-flex h-5 items-center rounded-[5px] bg-[#FBF1DC] px-1.5 text-xs font-medium whitespace-nowrap text-[#A86A0C]" title="Sevk ve Montaj Planı'nda bu güne sevk yazıldı; iş öne alındı">Sevk <span className="sayi ml-1">{tarih(gun)}</span></span>;
}

/** Üretim Planı'nda bu bölüm için gün verilmiş iş. */
function PlanRozet({ gun }: { gun: string | null }) {
  if (!gun) return null;
  return <span className="mt-1 ml-1 inline-flex h-5 items-center rounded-[5px] bg-navy-soft px-1.5 text-xs font-medium whitespace-nowrap text-foreground" title="Üretim Planı'nda bu güne planlandı">Plan <span className="sayi ml-1">{tarih(gun)}</span></span>;
}

async function Icerik({ params, sp }: { params: Promise<{ id: string }>; sp: Sorgu }) {
  const bid = +(await params).id, p = await sp;
  if (!Number.isInteger(bid)) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [BB, YT, A, Y, T, MJ] = await Promise.all([
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_yetkili").select("bolum_id,kisi_id"),
    hepsi<Adim>((s) => s.from("adim").select("id,sira,durum,biten,plan_gun,parca(id,no,miktar,kalem(id,birim,siparis_id,urun(kod,ad),siparis(id,no,katalog,bayi(ad,il))))").eq("bolum_id", bid).neq("durum", "bitti").order("id"), sb),
    hepsi<Yap>((s) => s.from("adim_yapilabilir").select("adim_id,hedef,biten,yapilabilir").eq("bolum_id", bid).order("adim_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    // Sevk ve Montaj Planı'nda sevk günü verilmiş işler öne alınır.
    hepsi<{ siparis_id: number; sevk_plan: string }>((s) => s.from("montaj_isi").select("siparis_id,sevk_plan").not("sevk_plan", "is", null).neq("durum", "kapandi").order("siparis_id"), sb),
  ]);
  const sevkGunu = new Map(MJ.map((m) => [m.siparis_id, m.sevk_plan]));
  const hepsiB = (BB.data ?? []) as { id: number; kod: string; ad: string }[];
  const benim = new Set(((YT.data ?? []) as { bolum_id: number; kisi_id: number }[]).filter((y) => y.kisi_id === ben?.id).map((y) => y.bolum_id));
  const bolumler = ben?.rol === "usta" ? hepsiB.filter((b) => benim.has(b.id)) : hepsiB;
  const bolum = hepsiB.find((b) => b.id === bid) ?? null;
  if (!bolum) notFound();
  const yap = new Map(Y.map((y) => [y.adim_id, y]));
  const termin = new Map(T.map((t) => [t.siparis_id, t.ic_termin]));
  const bugun = bugunTr();
  const gerialabilir = ben?.rol === "uretim_mudur" || ben?.rol === "yonetici";

  // Aynı kalemin parçaları tek satırda toplanır; parça sırasıyla bildirilir.
  const grup = new Map<number, Satir>();
  for (const a of [...A].sort((x, y) => (x.parca?.no ?? 0) - (y.parca?.no ?? 0) || x.id - y.id)) {
    const k = a.parca?.kalem;
    if (!a.parca || !k) continue;
    const y = yap.get(a.id);
    if (!y) continue; // parçası üretimde olmayan (hazır, sevk edilmiş) ya da onay bekleyen adım bu ekranın işi değil
    const hedef = sayidan(y?.hedef ?? a.parca.miktar, MIKTAR) ?? 0n, biten = sayidan(y?.biten ?? a.biten, MIKTAR) ?? 0n, simdi = sayidan(y?.yapilabilir ?? 0, MIKTAR) ?? 0n;
    const s = grup.get(k.id) ?? { kalem: k.id, siparis: k.siparis_id, no: k.siparis?.no ?? "", bayi: k.siparis?.bayi ? kisaAd(k.siparis.bayi.ad) : (k.siparis?.no ?? "").startsWith("STK") ? "Stok İşi" : "", il: baslik(k.siparis?.bayi?.il ?? null), katalog: k.siparis?.katalog ?? null, kod: k.urun?.kod ?? "", ad: k.urun?.ad ?? "", birim: k.birim, hedef: 0n, biten: 0n, yap: 0n, parca: 0, adimlar: [], termin: termin.get(k.siparis_id) ?? null , sevk: sevkGunu.get(k.siparis_id) ?? null, plan: null };
    s.hedef += hedef; s.biten += biten; s.yap += simdi; s.parca += 1;
    if (a.plan_gun && (!s.plan || a.plan_gun < s.plan)) s.plan = a.plan_gun;
    s.adimlar.push({ id: a.id, en: Number(y?.yapilabilir ?? 0), biten: Number(y?.biten ?? a.biten) });
    grup.set(k.id, s);
  }
  // Öncelik: Üretim Planı'nda gün verilmiş iş önce o güne göre; sonra sevk günü ya da iç termin, hangisi erkense.
  const oncelik = (x: Satir) => x.plan ?? [x.sevk, x.termin].filter((v): v is string => !!v).sort()[0] ?? "9999";
  const planli = (x: Satir) => (x.plan ? 0 : 1);
  const tum = [...grup.values()].sort((a, b) => planli(a) - planli(b) || oncelik(a).localeCompare(oncelik(b)) || a.siparis - b.siparis || a.kalem - b.kalem);
  const yapilabilir = tum.filter((x) => x.yap > 0n), bekleyen = tum.filter((x) => x.yap === 0n);
  const gorunum = p.g === "bekleyen" ? "bekleyen" : "simdi";
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const L = (gorunum === "simdi" ? yapilabilir : bekleyen).filter((x) => !q || `${x.no} ${x.bayi} ${x.kod} ${x.ad}`.toLocaleLowerCase("tr").includes(q));
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const gorunen = L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);
  const git = (d: Record<string, string | undefined>) => adres(`/uretim/bolum/${bid}`, { g: p.g, q: p.q, ...d, sayfa: d.sayfa });
  const geciken = yapilabilir.filter((x) => x.termin && x.termin < bugun).length;

  const terminYazi = (x: Satir) => { const g = kalanGun(x.termin, bugun); return { g, gec: g !== null && g < 0, yazi: g === null ? "" : g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün` }; };
  const dugmeler = (x: Satir, buyuk = false) => (
    <>
      {gerialabilir && x.biten > 0n ? (
        <Islem gorunum="ikincil" buyuk={buyuk} className="px-3" baslik="Miktarı Geri Al" aciklama={`${x.no} · ${x.ad}: bu bölümde ${m(x.biten)} ${x.birim} bitmiş görünüyor. Yanlış girildiyse geri al; kayıt silinmez, düzeltme olarak işlenir.`}
          alanlar={[{ k: "miktar", etiket: `Geri Alınacak Miktar (${x.birim})`, zorunlu: true, ilk: kutu(x.biten, MIKTAR) }, { k: "neden", etiket: "Neden", tip: "textarea", zorunlu: true }]}
          onay="Geri Al" islem={adimMiktarGeriAl.bind(null, x.adimlar)}><Undo2 aria-hidden /><span className="sr-only">{x.ad} miktarını geri al</span></Islem>
      ) : null}
      {x.yap > 0n ? (
        <Islem gorunum="koyu" buyuk={buyuk} className={buyuk ? "flex-1" : undefined} baslik="Biten Miktarı Bildir" aciklama={`${x.no} · ${x.ad}. Şu an en çok ${m(x.yap)} ${x.birim} bildirilebilir.`}
          alanlar={[{ k: "miktar", etiket: `Biten Miktar (${x.birim})`, zorunlu: true, ilk: kutu(x.yap, MIKTAR) }]}
          onay="Bildir" islem={adimMiktarBildir.bind(null, x.adimlar)}>Miktar Gir<span className="sr-only">: {x.no} {x.ad}</span></Islem>
      ) : null}
    </>
  );
  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "6px", hucre: (x) => <i aria-hidden title={x.katalog ?? undefined} className="-my-2 block h-14 w-1.5 rounded-full" style={{ background: katHex(x.katalog) }} /> },
    { k: "no", ad: "Sipariş", en: "112px", tip: "sip", hucre: (x) => x.no },
    { k: "urun", ad: "Ürün", en: "minmax(220px,1.6fr)", hucre: (x) => <><span className="block truncate font-medium" title={x.ad}>{x.ad}</span><span className="block truncate t-yan"><span className="sayi">{x.kod}</span> · {x.bayi}{x.il ? ` · ${x.il}` : ""}</span></> },
    { k: "biten", ad: "Biten", en: "128px", hucre: (x) => (
      <span className="block">
        <span className="sayi text-sm">{m(x.biten)} / {m(x.hedef)} <span className="font-sans text-muted-foreground">{x.birim}</span></span>
        <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-done" style={{ width: `${x.hedef ? Number((x.biten * 100n) / x.hedef) : 0}%` }} /></span>
      </span>
    ) },
    { k: "yap", ad: gorunum === "simdi" ? "Yapılabilir" : "Durum", en: "132px", hucre: (x) => x.yap > 0n
      ? <span className="sayi text-base font-semibold">{m(x.yap)} <span className="font-sans text-sm font-normal text-muted-foreground">{x.birim}</span></span>
      : <span className="t-yan">Önceki bölüm bekleniyor</span> },
    { k: "termin", ad: "İç Termin", en: "124px", hucre: (x) => { const t = terminYazi(x); return <>{x.termin ? <><span className="sayi block text-sm font-medium">{tarih(x.termin)}</span><span className={cn("block t-yan", t.gec ? "text-late" : t.g !== null && t.g <= 3 && "text-[#A86A0C]")}>{t.yazi}</span></> : <span className="t-yan">Termin yok</span>}<SevkRozet gun={x.sevk} /><PlanRozet gun={x.plan} /></>; } },
    { k: "islem", ad: "", en: "minmax(150px,auto)", hucre: (x) => <span className="relative z-10 flex justify-end gap-2">{dugmeler(x)}</span> },
  ];

  return (
    <>
      <UretimBasi secili="usta" alt={<><b className="font-medium text-foreground">{baslik(bolum.ad)}</b> · <span className="sayi">{yapilabilir.length}</span> kalem şimdi yapılabilir{geciken ? <span className="text-late"> · <span className="sayi">{geciken}</span> kalemin iç termini geçti</span> : null}</>} />
      {bolumler.length > 1 ? (
        <nav aria-label="Bölüm" className="mb-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {bolumler.map((b) => (
            <Link key={b.id} href={`/uretim/bolum/${b.id}`} aria-current={b.id === bid ? "page" : undefined} title={baslik(b.ad)}
              className={cn("flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", b.id === bid ? "bg-navy text-white" : "bg-yuz text-muted-foreground shadow-gomuk hover:text-foreground")}>
              <span className="sayi">{b.kod}</span><span className={cn(b.id !== bid && "max-xl:hidden")}>{baslik(b.ad)}</span>
            </Link>
          ))}
        </nav>
      ) : null}
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <form action={`/uretim/bolum/${bid}`} role="search" className="max-sm:w-full">
          {p.g ? <input type="hidden" name="g" value={p.g} /> : null}
          <input name="q" defaultValue={p.q ?? ""} aria-label="Sipariş ya da ürün ara" placeholder="Sipariş No ya da Ürün" className="h-10 w-full rounded-[10px] bg-yuz px-4 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy sm:w-64 md:text-sm" />
        </form>
        <Secim etiket="Göster" secenek={[{ href: git({ g: undefined }), ad: `Şimdi Yapılabilir ${yapilabilir.length}`, secili: gorunum === "simdi" }, { href: git({ g: "bekleyen" }), ad: `Önceki Bölümde ${bekleyen.length}`, secili: gorunum === "bekleyen" }]} />
      </div>
      {/* Telefonda (usta tezgâh başında) tablo yerine kart: düğme her zaman görünür, yana kaydırma yok. */}
      <div className="hidden md:block">
        <Tablo ad={`${baslik(bolum.ad)} işleri`} sutunlar={sutunlar} satirlar={gorunen} anahtar={(x) => x.kalem} enAz={940}
          href={(x) => ({ yol: `/uretim/is/${x.siparis}`, ad: `${x.no} iş kartı` })}
          bos={q ? "Bu aramaya uyan iş yok." : gorunum === "simdi" ? "Şu an yapılabilir iş yok. Önceki bölümden iş gelince burada görünür." : "Önceki bölümü bekleyen iş yok."} />
      </div>
      {gorunen.length ? (
        <ul aria-label={`${baslik(bolum.ad)} işleri`} className="grid gap-3 md:hidden">
          {gorunen.map((x) => { const t = terminYazi(x); return (
            <li key={x.kalem} className="rounded-2xl bg-yuz p-4 shadow-kabarik" style={{ borderLeft: `6px solid ${katHex(x.katalog)}` }}>
              <div className="flex items-baseline justify-between gap-3">
                <Link href={`/uretim/is/${x.siparis}`} className="sayi font-semibold text-primary">{x.no}</Link>
                <span className={cn("sayi text-sm", t.gec ? "text-late" : "text-muted-foreground")}>{x.termin ? `${tarih(x.termin)} · ` : "Termin yok"}<span className="font-sans">{t.yazi}</span></span>
              </div>
              {x.sevk || x.plan ? <div className="mt-1"><SevkRozet gun={x.sevk} /><PlanRozet gun={x.plan} /></div> : null}
              <p className="mt-1 font-medium">{x.ad}</p>
              <p className="t-yan"><span className="sayi">{x.kod}</span> · {x.bayi}{x.il ? ` · ${x.il}` : ""}</p>
              <div className="mt-3 flex items-end justify-between gap-3">
                <p className="t-yan">Biten <span className="sayi text-foreground">{m(x.biten)} / {m(x.hedef)}</span> {x.birim}</p>
                {x.yap > 0n ? <p className="t-yan">Yapılabilir <span className="sayi text-base font-semibold text-foreground">{m(x.yap)}</span> {x.birim}</p> : <p className="t-yan">Önceki bölüm bekleniyor</p>}
              </div>
              <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-done" style={{ width: `${x.hedef ? Number((x.biten * 100n) / x.hedef) : 0}%` }} /></span>
              {x.yap > 0n || (gerialabilir && x.biten > 0n) ? <div className="mt-3 flex gap-2">{dugmeler(x, true)}</div> : null}
            </li>
          ); })}
        </ul>
      ) : <p className="rounded-2xl bg-yuz p-5 t-yan shadow-kabarik md:hidden">{q ? "Bu aramaya uyan iş yok." : gorunum === "simdi" ? "Şu an yapılabilir iş yok. Önceki bölümden iş gelince burada görünür." : "Önceki bölümü bekleyen iş yok."}</p>}
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
    </>
  );
}

export default function BolumEkrani({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} sp={searchParams} /></Suspense>;
}

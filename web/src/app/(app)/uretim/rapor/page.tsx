// Üretim Raporu: pazartesi toplantısında bakılan tek sayfa. Üstte bölüm kartları (açık adım, gecikmiş adım, önümüzdeki
// haftaların yükü, en çok geciken iş), altında bu hafta bitmesi gereken işler. Yazdırılabilir.
import { ModulIzi } from "@/components/modul-izi";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Etiket, Secim } from "@/components/parca";
import { YazdirDugme } from "@/components/rapor-arac";
import { Tablo, type Sutun } from "@/components/tablo";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim Raporu · AtOlye 2.0" };
type Sorgu = Promise<{ h?: string }>;
type Satir = Is & { ic: string | null; plan: string | null; yer: string; adim: number };
type Acik = { siparis_id: number; bolum_id: number; ad: string; adim: number };
const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
/** ISO hafta numarası: sütun altında "51", "52" gibi yazılır. */
function haftaNo(d: string) {
  const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7));
  const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((+t - +y) / 86400000 - 3 + ((y.getUTCDay() + 6) % 7)) / 7);
}

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const bugun = bugunTr();
  const pzt = gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7)), oncekiPzt = gunEkle(pzt, -7);
  const gelecek = p.h === "gelecek";
  const [bas, son] = gelecek ? [gunEkle(pzt, 7), gunEkle(pzt, 13)] : [pzt, gunEkle(pzt, 6)];
  const [tum, acik, ic, M, B, A] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<Acik>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; sevk_plan: string | null }>((s) => s.from("montaj_isi").select("siparis_id,sevk_plan").order("siparis_id"), sb),
    sb.from("bolum").select("id,kod,ad").order("id"),
    hepsi<{ bolum_id: number; bitis_at: string }>((s) => s.from("adim").select("bolum_id,bitis_at").eq("durum", "bitti").gte("bitis_at", oncekiPzt + "T00:00:00+03:00").order("id"), sb),
  ]);
  const icT = new Map(ic.map((t) => [t.siparis_id, t.ic_termin])), plan = new Map(M.map((m) => [m.siparis_id, m.sevk_plan]));
  const acikS = Map.groupBy(acik, (a) => a.siparis_id);
  const L: Satir[] = tum.map((x) => {
    const C = [...(acikS.get(x.siparis_id) ?? [])].sort((a, b) => b.adim - a.adim);
    return { ...x, ic: icT.get(x.siparis_id) ?? null, plan: plan.get(x.siparis_id) ?? null, adim: C.reduce((a, c) => a + c.adim, 0),
      yer: C.length ? `${baslik(C[0].ad)} · ${C[0].adim} adım${C.length > 1 ? ` · +${C.length - 1} bölüm` : ""}` : "" };
  });
  const uretimde = new Set(L.map((x) => x.siparis_id));
  // Bu haftanın (ya da gelecek haftanın) listesi: iç termini ya da sevk günü o haftada olan, atölyede adımı kalan işler. Bu haftada gecikenler de girer.
  const gerek = L.filter((x) => x.adim > 0 && ((x.ic && x.ic <= son && (!gelecek || x.ic >= bas)) || (x.plan && x.plan <= son && (!gelecek || x.plan >= bas))))
    .sort((a, b) => (a.plan ? 0 : 1) - (b.plan ? 0 : 1) || (a.plan ?? "").localeCompare(b.plan ?? "") || (a.ic ?? "9999").localeCompare(b.ic ?? "9999"));

  // Bölüm kartları. Ürün süreleri girilmediği için yük saat değil açık adımla ölçülür.
  const kovalar: [string, (t: string | null) => boolean][] = [
    ["Gecikti", (t) => !!t && t < bugun],
    ["Bu hf", (t) => !!t && t >= bugun && t <= gunEkle(pzt, 6)],
    [String(haftaNo(gunEkle(pzt, 7))), (t) => !!t && t >= gunEkle(pzt, 7) && t <= gunEkle(pzt, 13)],
    [String(haftaNo(gunEkle(pzt, 14))), (t) => !!t && t >= gunEkle(pzt, 14) && t <= gunEkle(pzt, 20)],
    ["Sonra", (t) => !t || t > gunEkle(pzt, 20)],
  ];
  const gun = (t: string) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const kartlar = ((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => {
    const C = acik.filter((a) => a.bolum_id === b.id && uretimde.has(a.siparis_id));
    const yuk = kovalar.map(([ad, f]) => ({ ad, n: C.filter((c) => f(icT.get(c.siparis_id) ?? null)).reduce((a, c) => a + c.adim, 0) }));
    const en = C.map((c) => ({ c, t: icT.get(c.siparis_id) ?? null })).filter((x) => x.t && x.t < bugun).sort((a, b) => a.t!.localeCompare(b.t!))[0];
    const D = A.filter((a) => a.bolum_id === b.id && a.bitis_at).map((a) => gun(a.bitis_at));
    const toplam = C.reduce((a, c) => a + c.adim, 0);
    return { ...b, toplam, gecikmis: yuk[0].n, yuk, en: en ? { no: L.find((x) => x.siparis_id === en.c.siparis_id)?.no ?? "", sid: en.c.siparis_id, gun: -(kalanGun(en.t, bugun) ?? 0) } : null,
      bu: D.filter((d) => d >= pzt).length, gecen: D.filter((d) => d >= oncekiPzt && d < pzt).length };
  }).sort((a, b) => b.toplam - a.toplam);
  // Sıkışan bölüm: açık adımlarının en az onda biri ve en az beşi gecikmiş işlere ait.
  const sikisik = (k: (typeof kartlar)[number]) => k.gecikmis >= 5 && k.gecikmis * 10 >= k.toplam;

  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
    { k: "no", ad: "Sip No", en: "104px", tip: "sip", hucre: (x) => x.no },
    { k: "ad", ad: "Bayi", en: "minmax(200px,1.3fr)", hucre: (x) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-yan">{baslik(x.il) || "İl yok"}</span></> },
    { k: "yer", ad: "Nerede Bekliyor", en: "minmax(200px,1.2fr)", hucre: (x) => <span className="block truncate text-sm" title={x.yer}>{x.yer || <span className="text-muted-foreground">Yapılabilir adım yok</span>}</span> },
    { k: "ic", ad: "İç Termin", en: "120px", hucre: (x) => { const g = kalanGun(x.ic, bugun); return x.ic ? <span className="whitespace-nowrap"><span className="sayi block text-sm font-medium">{tarih(x.ic)}</span><span className={cn("block t-kucuk", g !== null && g < 0 ? "text-late" : "text-muted-foreground")}>{g === null ? "" : g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün`}</span></span> : <span className="t-yan">Yok</span>; } },
    { k: "sevk", ad: "Sevk", en: "124px", hucre: (x) => !x.plan ? <Etiket ton="gri">Plan yok</Etiket> : x.plan < bugun ? <Etiket ton="kirmizi">Günü geçti</Etiket> : x.plan === bugun ? <Etiket ton="kirmizi">Sevk bugün</Etiket> : <Etiket ton="sari">Plan {tarih(x.plan)}</Etiket> },
    { k: "hazir", ad: "Hazır", en: "84px", tip: "sayi", hucre: (x) => <>{x.parca_hazir ?? 0} / {x.parca_toplam ?? 0}</> },
  ];
  const gecikenSay = L.filter((x) => x.ic && x.ic < bugun).length;

  return (
    <>
      <Link href="/uretim" className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Üretim</Link>
      <header className="mt-1 mb-4 flex flex-wrap items-end gap-3">
        <div><ModulIzi /><h1 className="t-sayfa">Üretim Raporu</h1><p className="t-yan"><span className="sayi">{tarih(bugun, true)}</span> · <span className="sayi">{L.length}</span> sipariş üretimde · <span className={gecikenSay ? "text-late" : ""}><span className="sayi">{gecikenSay}</span> iç termini geçti</span> · <span className="sayi">{kartlar.reduce((a, k) => a + k.bu, 0)}</span> adım bu hafta bitti</p></div>
        <div className="ml-auto flex items-center gap-2 print:hidden">
          <Secim etiket="Hafta" secenek={[{ href: "/uretim/rapor", ad: "Bu Hafta", secili: !gelecek }, { href: "/uretim/rapor?h=gelecek", ad: "Gelecek Hafta", secili: gelecek }]} />
          <YazdirDugme />
        </div>
      </header>

      <section aria-label="Bölümler" className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kartlar.map((k) => { const ust = Math.max(1, ...k.yuk.map((y) => y.n)); return (
          <Link key={k.id} href={`/uretim/bolum/${k.id}`} aria-label={`${baslik(k.ad)}: ${k.toplam} açık adım, ${k.gecikmis} gecikmiş. Usta ekranını aç`}
            className={cn("flex flex-col gap-2.5 rounded-2xl bg-card px-4 pt-3.5 pb-3 shadow-kabarik-kucuk outline-none break-inside-avoid hover:shadow-kabarik focus-visible:ring-2 focus-visible:ring-navy", sikisik(k) && "ring-2 ring-late/45")}>
            <span className="flex items-center gap-2.5"><span className={cn("sayi grid h-7 min-w-9 place-items-center rounded-lg px-1.5 text-xs font-medium", sikisik(k) ? "bg-navy text-white" : "bg-navy-soft text-foreground")}>{k.kod}</span><span className="truncate font-medium">{baslik(k.ad)}</span></span>
            <span className="flex items-baseline gap-2"><b className="sayi text-2xl leading-none font-semibold">{k.toplam}</b><span className="t-yan">açık adım</span><span className={cn("ml-auto sayi text-sm", k.gecikmis ? "text-late" : "text-muted-foreground")}>{k.gecikmis} gecikmiş</span></span>
            <span aria-hidden className="grid h-12 grid-cols-5 items-end gap-1.5">
              {k.yuk.map((y, i) => <i key={y.ad} className={cn("block rounded-t-[5px]", i === 0 ? "bg-late/35" : "bg-cubuk-orta")} style={{ height: `${y.n ? Math.max(8, (y.n / ust) * 100) : 4}%` }} title={`${y.ad}: ${y.n}`} />)}
            </span>
            <span aria-hidden className="-mt-1.5 grid grid-cols-5 gap-1.5 text-center text-xs text-muted-foreground">{k.yuk.map((y) => <span key={y.ad} className="truncate">{y.ad}</span>)}</span>
            <span className="border-t border-border pt-2 t-yan">
              {k.en ? <>En çok geciken: <b className="sayi font-medium text-foreground">{k.en.no}</b> · <span className="sayi">{k.en.gun}</span> gün</> : <>Bu hafta <b className="sayi font-medium text-foreground">{k.bu}</b> adım bitti · geçen hafta <span className="sayi">{k.gecen}</span></>}
            </span>
          </Link>
        ); })}
      </section>

      <section aria-label={gelecek ? "Gelecek Hafta Bitmesi Gerekenler" : "Bu Hafta Bitmesi Gerekenler"} className="break-inside-avoid">
        <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 t-bolum">{gelecek ? "Gelecek Hafta Bitmesi Gerekenler" : "Bu Hafta Bitmesi Gerekenler"} <span className="sayi text-base text-muted-foreground">{gerek.length}</span>
          <span className="t-yan">iç termini ya da sevk günü {tarih(bas)} – {tarih(son)} arasında olan{gelecek ? "" : " ya da geciken"}, atölyede adımı kalan işler · sevk günü olan önce</span></h2>
        <Tablo ad="Bitmesi gerekenler" sutunlar={sutunlar} satirlar={gerek} anahtar={(x) => x.siparis_id} enAz={900} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${x.no} iş kartı` })}
          bos={gelecek ? "Gelecek hafta yetişmesi gereken iş yok." : "Bu hafta yetişmesi gereken iş yok."} />
      </section>
      <p className="mt-3 t-yan">Kartta sütunlar işlerin iç terminine göre açık adımdır: kırmızı geciken, sonra bu hafta ve gelecek haftalar. Ürün süreleri girilmediği için saat değil adım sayılır. Kenarı kırmızı kart sıkışan bölümdür.</p>
    </>
  );
}

export default function Rapor({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, CalendarCheck, CalendarX, ChevronRight, Clock, Factory, ListChecks, Truck, UserPlus, UserX, Wrench, type LucideIcon } from "lucide-react";
import { Etiket, Grup, Kutu, OzetKutu, SayfaBasi, Secim, Yuvarlak, type Ton } from "@/components/parca";
import { IS_SUTUN, baslik, sendenMi, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AnaEkran } from "./ana-ekran";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Ana Sayfa · AtOlye 2.0" };
type Arama = Promise<{ gorunum?: string }>;
type Sb = Awaited<ReturnType<typeof sunucuSb>>;
const aktifIsler = (sb: Sb) => hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)").order("termin", { ascending: true, nullsFirst: false }), sb);
const selam = () => {
  const saat = +new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Europe/Istanbul" });
  return saat < 5 ? "İyi Geceler" : saat < 12 ? "Günaydın" : saat < 18 ? "İyi Günler" : "İyi Akşamlar";
};
const say = (L: Is[], asama: string) => L.filter((x) => x.asama === asama).length;

function Konu({ ikon, ton, baslik: b, alt, kim, etiket, href }: { ikon: LucideIcon; ton: "yesil" | "turuncu"; baslik: string; alt: string; kim: string; etiket: { ton: Ton; ad: string }; href: string }) {
  return (
    <li className="relative grid min-h-[58px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-lg bg-row px-3 py-2 text-sm shadow-[0_1px_0_rgb(17_18_20/0.05)] hover:ring-1 hover:ring-border md:grid-cols-[auto_minmax(0,1.8fr)_minmax(0,1fr)_150px_auto]">
      <Yuvarlak ikon={ikon} ton={ton} />
      <div className="min-w-0">
        <Link href={href} className="block font-medium after:absolute after:inset-0">{b}</Link>
        <span className="block t-yan">{alt}</span>
      </div>
      <span className="t-yan max-md:hidden">{kim}</span>
      <span className="max-md:hidden"><Etiket ton={etiket.ton}>{etiket.ad}</Etiket></span>
      <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
    </li>
  );
}

/** Yöneticinin ana sayfası: karar bekleyen konular ve işin hangi bölümde beklediği. Her sayı veritabanından hesaplanır. */
async function YoneticiGorunumu({ ad, sb }: { ad: string; sb: Sb }) {
  const [tum, sorumlu, yuk, bolum] = await Promise.all([
    aktifIsler(sb),
    hepsi<{ id: number }>((s) => s.from("siparis").select("id").not("sorumlu_id", "is", null).order("id"), sb),
    sb.from("bolum_yuk").select("kod,acik_adim,suresiz_adim"),
    sb.from("bolum").select("kod,ad"),
  ]);
  const atanmis = new Set(sorumlu.map((x) => x.id));
  const ekipsiz = tum.filter((x) => x.asama === "montaj" && !x.montaj_ekip).length;
  const terminsiz = tum.filter((x) => !x.termin).length;
  const sorumsuz = tum.filter((x) => !atanmis.has(x.siparis_id)).length;
  const Y = (yuk.data ?? []) as { kod: string; acik_adim: number; suresiz_adim: number }[];
  const suresiz = Y.reduce((a, y) => a + (y.suresiz_adim ?? 0), 0);
  const yogun = [...Y].sort((a, b) => b.acik_adim - a.acik_adim)[0];
  const yogunAd = yogun ? baslik((bolum.data ?? []).find((b) => b.kod === yogun.kod)?.ad ?? yogun.kod) : null;
  const bekleyen = tum.filter(sendenMi).length;
  const hazir = tum.filter((x) => x.asama === "sevk" && (x.parca_hazir ?? 0) >= (x.parca_toplam ?? 0)).length;
  const kategori = Object.entries(tum.reduce<Record<string, number>>((a, x) => { const k = x.kategori ?? "Diğer"; a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

  const dikkat = [
    ekipsiz ? <Konu key="e" ikon={UserPlus} ton="turuncu" baslik={`${ekipsiz} montaj işine ekip atanmadı`} alt="Sevki biten işler sahaya çıkamıyor" kim="Sevkiyat ve Montaj" etiket={{ ton: "kirmizi", ad: "Bugün" }} href="/satis?asama=montaj&ekip=yok" /> : null,
    suresiz ? <Konu key="s" ikon={Clock} ton="turuncu" baslik={`${suresiz.toLocaleString("tr-TR")} üretim adımının süresi girilmemiş`} alt="Termin tahmini ve bölüm yükü hesaplanamıyor" kim="Ürün Kartları" etiket={{ ton: "sari", ad: "Bu Hafta" }} href="/urun" /> : null,
    terminsiz ? <Konu key="t" ikon={CalendarX} ton="turuncu" baslik={`${terminsiz} işte termin yok`} alt="Onaylanmamış işlerde termin, onayla birlikte verilir" kim="Satış" etiket={{ ton: "sari", ad: "Bu Hafta" }} href="/satis?asama=survey" /> : null,
    sorumsuz ? <Konu key="k" ikon={UserX} ton="turuncu" baslik={`${sorumsuz} işte sorumlu temsilci yok`} alt="Temsilcilerin kendi iş listesi dolmuyor" kim="Satış" etiket={{ ton: "sari", ad: "Bu Hafta" }} href="/satis" /> : null,
  ].filter(Boolean);

  return (
    <>
      <SayfaBasi baslik={`${selam()}, ${baslik(ad).split(" ")[0]}`} alt={`${tum.length} aktif iş${dikkat.length ? ` · ${dikkat.length} konu senin kararını bekliyor` : ""}`}>
        <Secim etiket="Görünüm" secenek={[{ href: "/ana", ad: "Satış", secili: false }, { href: "/ana?gorunum=yonetici", ad: "Yönetici", secili: true }]} />
      </SayfaBasi>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OzetKutu sayi={tum.length} ad="Aktif İş" ikon={ListChecks} ton="duz" href="/satis" />
        <OzetKutu sayi={bekleyen} ad="Satışta Bekleyen" ikon={AlertTriangle} ton="turuncu" href="/ana" />
        <OzetKutu sayi={ekipsiz} ad="Ekipsiz Montaj" ikon={UserPlus} ton="turuncu" href="/satis?asama=montaj&ekip=yok" />
        <OzetKutu sayi={say(tum, "uretim")} ad="Üretimde" ikon={Factory} href="/uretim" />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {dikkat.length ? <Grup renk="var(--late)" ad="Dikkat İsteyenler" sayi={`${dikkat.length} konu`}><ul className="grid grid-cols-1 gap-1.5">{dikkat}</ul></Grup> : null}
          <Grup renk="#D9D5CA" ad="Bölümlerde Durum" sayi="iş nerede bekliyor">
            <ul className="grid grid-cols-1 gap-1.5">
              <Konu ikon={CalendarCheck} ton="yesil" baslik="Satış" alt={`${say(tum, "survey")} survey, ${say(tum, "kargo")} kargo, ${say(tum, "hakedis")} hakediş aşamasında`} kim="Müşteri temsilcileri" etiket={{ ton: bekleyen ? "turuncu" : "gri", ad: `${bekleyen} Bekleyen` }} href="/ana" />
              <Konu ikon={Factory} ton="yesil" baslik="Üretim" alt={yogunAd ? `En yoğun bölüm ${yogunAd} (${yogun.acik_adim} açık adım)` : "Açık üretim adımı yok"} kim="Üretim müdürü" etiket={{ ton: "yesil", ad: `${say(tum, "uretim")} İş` }} href="/uretim" />
              <Konu ikon={Truck} ton="yesil" baslik="Sevkiyat" alt={`${hazir} iş tam hazır, ${say(tum, "sevk") - hazir} iş kısmi`} kim="Sevkiyat sorumlusu" etiket={{ ton: "sari", ad: `${say(tum, "sevk")} Bekleyen` }} href="/satis?asama=sevk" />
              <Konu ikon={Wrench} ton="yesil" baslik="Montaj" alt={`${say(tum, "montaj")} iş montajda`} kim="Montaj sorumlusu" etiket={{ ton: ekipsiz ? "kirmizi" : "lila", ad: ekipsiz ? `${ekipsiz} Ekipsiz` : `${say(tum, "montaj")} İş` }} href="/satis?asama=montaj" />
            </ul>
          </Grup>
        </div>
        <aside className="grid min-w-0 grid-cols-1 gap-3.5">
          <Kutu baslik="Kategoriye Göre Aktif İş">
            <ul className="divide-y text-sm">{kategori.map(([k, n]) => (
              <li key={k}><Link href={`/satis?kat=${encodeURIComponent(k)}&grup=yok`} className="flex justify-between py-2 hover:underline"><span className="text-muted-foreground">{k}</span><b className="font-semibold sayi">{n}</b></Link></li>
            ))}</ul>
          </Kutu>
        </aside>
      </div>
    </>
  );
}

async function Icerik({ sp }: { sp: Arama }) {
  const [{ gorunum }, ben, sb] = await Promise.all([sp, benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  if (ben.rol === "uretim_mudur" || ben.rol === "usta") redirect("/uretim");
  const gorunumu = ben.rol === "yonetici" && gorunum === "yonetici" ? <YoneticiGorunumu ad={ben.ad} sb={sb} /> : <AnaEkran ad={ben.ad} yonetici={ben.rol === "yonetici"} sb={sb} />;
  if (ben.rol !== "yonetici") return gorunumu;
  // Hesap İste ile gelen ve e-postası doğrulanmış istekler.
  const { data: B } = await sb.rpc("hesap_bekleyen");
  const n = ((B ?? []) as { kaynak: string; dogrulandi: boolean }[]).filter((b) => b.kaynak === "istek" && b.dogrulandi).length;
  return (
    <>
      {n ? <Link href="/ayarlar" className="mb-3 flex items-center gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-foreground ring-1 ring-warn/25 hover:ring-warn/50">
        <Yuvarlak ikon={UserPlus} ton="turuncu" /><span className="flex-1"><b className="font-semibold">{n} hesap onay bekliyor.</b> <span className="text-muted-foreground">Rolünü seçip onaylayınca giriş yapabilirler.</span></span><ChevronRight aria-hidden className="size-5 text-muted-foreground" />
      </Link> : null}
      {gorunumu}
    </>
  );
}

export default function AnaSayfa({ searchParams }: { searchParams: Arama }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <Icerik sp={searchParams} />
    </Suspense>
  );
}

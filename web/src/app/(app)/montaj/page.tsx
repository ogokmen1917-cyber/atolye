// Montaj: Ekipler sekmesinde solda (üçte iki) ekip bekleyen işler ile göre gruplu, sağda ekipler ve gidecekleri iller (sürükle bırak).
// Biten İşler sekmesi kapanan montajları listeler. Günler Sevk ve Montaj Planı ile aynı veridir.
import { Suspense } from "react";
import Link from "next/link";
import { CalendarRange, CheckCheck, ChevronRight, Factory, Users } from "lucide-react";
import { SayfaBasi, Sayfalama } from "@/components/parca";
import { MontajBitti } from "@/components/montaj-bitti";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { TelListe, type TelSatir } from "@/components/tel-liste";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { isOzeti } from "@/lib/is-ozet";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { PLAN_DURUM, type PlanDurum } from "@/lib/plan-ortak";
import { tahminYukle } from "@/lib/urun-durum";
import { cn } from "@/lib/utils";
import { MontajPano, type PIs } from "./pano";

export const metadata = { title: "Montaj · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; il?: string; ilce?: string; sira?: string; sayfa?: string }>;
type MIs = { id: number; siparis_id: number; ekip_id: number | null; randevu: string | null; plan_bitis: string | null; sevk_plan: string | null; sahada_bas: string | null; kapandi_at: string | null; teslim_alan: string | null; plan_durum?: string | null };
const SAYFA = 30;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const g = p.g === "biten" ? "biten" : p.g === "uretim" ? "uretim" : "ekip";
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [tum, M, E, SD, HG] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", g === "biten" ? ["hakedis", "tamam"] : ["uretim", "sevk", "montaj"]).eq("teslim", "montajli").order("siparis_id"), sb),
    hepsi<MIs>((s) => s.from("montaj_isi").select("id,siparis_id,ekip_id,randevu,plan_bitis,sevk_plan,sahada_bas,kapandi_at,teslim_alan,plan_durum").order("siparis_id"), sb),
    sb.from("ekip").select("id,ad,il").order("ad"),
    hepsi<{ siparis_id: number; durum: string }>((s) => s.from("saha_dosya").select("siparis_id,durum").order("siparis_id"), sb),
    // Planı onaylanmış siparişlerin hazır olacağı gün: randevu bundan önceye verilemez.
    hepsi<{ id: number; hazir_gun: string | null }>((s) => s.from("siparis").select("id,hazir_gun").not("hazir_gun", "is", null).order("id"), sb),
  ]);
  const hazirGun = new Map(HG.map((h) => [h.id, h.hazir_gun]));
  const saha = new Map(SD.map((d) => [d.siparis_id, d.durum]));
  // Saha formundan muaf tutulan iş, formu onaylanmış gibi ilerler.
  for (const m of ((await sb.from("siparis").select("id,saha_muaf_neden").not("saha_muaf_neden", "is", null)).data ?? []) as { id: number; saha_muaf_neden: string | null }[]) if (m.saha_muaf_neden) saha.set(m.id, "muaf");
  const ekipler = ((E.data ?? []) as { id: number; ad: string; il: string | null }[]).map((e) => ({ id: e.id, ad: baslik(e.ad), il: e.il ? baslik(e.il) : null }));
  const mi = new Map(M.map((m) => [m.siparis_id, m]));
  const bugun = bugunTr();
  const planlar = ben?.rol === "montaj" || ben?.rol === "yonetici", kapatir = planlar || ben?.rol === "saha";
  const git = (d: Record<string, string | undefined>) => adres("/montaj", { g: p.g, il: p.il, ilce: p.ilce, sira: p.sira, ...d, sayfa: d.sayfa });

  // Satırın altındaki "iş ne" yazısı: siparişin açıklaması, yoksa ürünlerin kısa adları.
  const sidler = g === "ekip" ? tum.map((x) => x.siparis_id) : [];
  const [AC, KL] = sidler.length ? await Promise.all([
    hepsi<{ id: number; aciklama: string | null }>((s) => s.from("siparis").select("id,aciklama").in("id", sidler).order("id"), sb),
    hepsi<{ id: number; siparis_id: number; urun: { ad: string } | null }>((s) => s.from("kalem").select("id,siparis_id,urun(ad)").in("siparis_id", sidler).order("id"), sb),
  ]) : [[], []];
  const aciklama = new Map(AC.map((a) => [a.id, a.aciklama])), urunler = Map.groupBy(KL, (k) => k.siparis_id);
  const detay = (x: Is) => isOzeti(x.kategori, aciklama.get(x.siparis_id) ?? null, (urunler.get(x.siparis_id) ?? []).flatMap((k) => k.urun?.ad ? [k.urun.ad] : []));

  const isler: PIs[] = tum.map((x) => { const m = mi.get(x.siparis_id); return {
    sid: x.siparis_id, mid: m?.id ?? null, no: x.no, ad: kisaAd(x.bayi), il: baslik(x.il) || "İl yok", kat: katHex(x.kategori), asama: x.asama,
    ekipId: m?.ekip_id ?? null, randevu: m?.randevu ?? null, bitis: m?.plan_bitis ?? null, sahada: m?.sahada_bas ?? null, sevk: m?.sevk_plan ?? null,
    hazir: x.parca_toplam ? `hazır ${x.parca_hazir ?? 0}/${x.parca_toplam}` : "", termin: x.termin ?? null, parca: x.parca_toplam ?? 0, saha: saha.get(x.siparis_id) ?? null, hazirGun: hazirGun.get(x.siparis_id) ?? null, detay: detay(x),
  }; });
  const ekipsiz = isler.filter((x) => !x.ekipId), sahada = new Set(isler.filter((x) => x.sahada && x.asama === "montaj").map((x) => x.ekipId)).size;
  const bos = ekipler.filter((e) => !isler.some((x) => x.ekipId === e.id)).length;

  const sekmeler = (
    <nav aria-label="Görünüm" className="anahtar mb-4">
      <Link href={git({ g: undefined, il: undefined, ilce: undefined, sira: undefined })} aria-current={g === "ekip" ? "true" : undefined} className="anahtar-oge"><Users className="size-4" aria-hidden />Ekipler</Link>
      <Link href={git({ g: "uretim", il: undefined, ilce: undefined, sira: undefined })} aria-current={g === "uretim" ? "true" : undefined} className="anahtar-oge"><Factory className="size-4" aria-hidden />Üretimden Gelecek</Link>
      <Link href="/sevk/plan" className="anahtar-oge"><CalendarRange className="size-4" aria-hidden />Takvim</Link>
      <Link href={git({ g: "biten", il: undefined, ilce: undefined, sira: undefined })} aria-current={g === "biten" ? "true" : undefined} className="anahtar-oge"><CheckCheck className="size-4" aria-hidden />Biten İşler</Link>
    </nav>
  );

  if (g === "uretim") {
    // Üretimdeki montajlı işlerin özeti: montaj yalnız görür, buradan plan yapar. Üretime müdahale edilmez.
    const [{ T }, AB] = await Promise.all([
      tahminYukle(sb, bugun),
      hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    ]);
    const bekleyen = Map.groupBy(AB, (b) => b.siparis_id);
    type U = Is & { hazir: number; toplam: number; tahmini: string | null; bolum: string; plan: PlanDurum };
    const hepsiU: U[] = tum.filter((x) => (x.parca_toplam ?? 0) > 0 && (x.parca_sevk ?? 0) < (x.parca_toplam ?? 0)).map((x) => {
      const m = mi.get(x.siparis_id), hazir = x.parca_hazir ?? 0, toplam = x.parca_toplam ?? 0;
      return { ...x, hazir, toplam, tahmini: hazir >= toplam ? null : T.get(x.siparis_id)?.tahmini ?? null,
        bolum: (bekleyen.get(x.siparis_id) ?? []).map((b) => `${baslik(b.ad)} · ${b.adim}`).join(", "),
        plan: !m || (!m.randevu && !m.sevk_plan) ? "yok" : ((m.plan_durum ?? "programda") as PlanDurum) };
    });
    const once = ilSuz(hepsiU, p).sort((a, b) => (a.tahmini ?? "0").localeCompare(b.tahmini ?? "0") || (a.termin ?? "9").localeCompare(b.termin ?? "9"));
    const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
    const sut: Sutun<U>[] = [
      { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
      { k: "sip", ad: "Sipariş", en: "minmax(230px,1.4fr)", sirala: (x) => x.no, hucre: (x) => <span className="block truncate font-medium"><span className="sayi text-primary">{x.no}</span> · {kisaAd(x.bayi)}</span> },
      { k: "il", ad: "İl / İlçe", en: "150px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
      { k: "parca", ad: "Parça Durumu", en: "170px", sirala: (x) => x.hazir / x.toplam, hucre: (x) => <span className="flex items-center gap-2"><span aria-hidden className="block h-[7px] w-20 shrink-0 overflow-hidden rounded-full bg-cubuk"><i className="block h-full bg-done" style={{ width: `${(x.hazir / x.toplam) * 100}%` }} /></span><span className="sayi text-sm">{x.hazir} / {x.toplam}</span></span> },
      { k: "bolum", ad: "Bekleyen Bölüm", en: "minmax(180px,1.2fr)", hucre: (x) => <span className="block truncate text-sm" title={x.bolum}>{x.bolum || "—"}</span> },
      { k: "tahmin", ad: "Tahmini Hazır", en: "120px", sirala: (x) => x.tahmini ?? "0", hucre: (x) => x.hazir >= x.toplam ? <span className="rozet bg-done-soft text-done">Hazır</span> : <span className={cn("sayi text-sm", x.tahmini && x.termin && x.tahmini > x.termin && "font-semibold text-late")}>{tarih(x.tahmini) ?? "—"}</span> },
      { k: "termin", ad: "Termin", en: "90px", sirala: (x) => x.termin, hucre: (x) => <span className="sayi text-sm">{tarih(x.termin) ?? "—"}</span> },
      { k: "plan", ad: "Plan", en: "130px", sirala: (x) => PLAN_DURUM[x.plan].ad, hucre: (x) => <span className={cn("rozet", PLAN_DURUM[x.plan].renk)}>{PLAN_DURUM[x.plan].ad}</span> },
      { k: "git", ad: "", en: "110px", hucre: (x) => <Link href={`/sevk/plan?g=tum&q=${encodeURIComponent(x.no)}`} className="dugme relative z-10 inline-flex items-center rounded-md bg-card px-2.5 ring-1 ring-border ring-inset hover:bg-tile">{x.plan === "yok" ? "Plana Al" : "Planı Gör"}</Link> },
    ];
    const L = p.sira ? sirali(once, sut, p.sira) : once;
    const hazirSay = hepsiU.filter((x) => x.hazir >= x.toplam).length;
    return (
      <>
        <SayfaBasi baslik="Montaj" alt={<><span className="sayi">{hepsiU.length}</span> montajlı iş üretimde ya da sevk bekliyor · <span className="sayi">{hazirSay}</span> işin bütün parçası hazır</>} />
        {sekmeler}
        <IlSuzgec yol="/montaj" satirlar={hepsiU} p={p} sakla={{ g: "uretim", sira: p.sira }} className="mb-3" />
        <Tablo ad="Üretimden gelecek işler" sutunlar={sut} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1180} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })}
          bos="Üretimde bekleyen montajlı iş yok." />
        <p className="mt-2 t-kucuk">Tahmini hazır günü Üretim Planı&apos;ndan ve bölümlerin son 4 haftadaki hızından hesaplanır. Bu ekrandan üretime müdahale edilmez.</p>
        <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
      </>
    );
  }

  if (g === "biten") {
    type B = Is & { m: MIs | undefined };
    const biten: B[] = tum.map((x) => ({ ...x, m: mi.get(x.siparis_id) })).filter((x) => x.m?.kapandi_at);
    const once: B[] = ilSuz(biten, p).sort((a, b) => b.m!.kapandi_at!.localeCompare(a.m!.kapandi_at!));
    const ekipAd = new Map(ekipler.map((e) => [e.id, e.ad]));
    const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
    const sut: Sutun<B>[] = [
      { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
      { k: "sip", ad: "Sipariş", en: "minmax(240px,1.5fr)", sirala: (x) => x.no, hucre: (x) => <span className="block truncate font-medium"><span className="sayi text-primary">{x.no}</span> · {kisaAd(x.bayi)}</span> },
      { k: "il", ad: "İl / İlçe", en: "150px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
      { k: "ekip", ad: "Ekip", en: "minmax(130px,1fr)", sirala: (x) => (x.m?.ekip_id ? ekipAd.get(x.m.ekip_id) : null), hucre: (x) => <span className="text-sm">{x.m?.ekip_id ? ekipAd.get(x.m.ekip_id) ?? "—" : "—"}</span> },
      { k: "saha", ad: "Sahada", en: "150px", sirala: (x) => x.m?.kapandi_at, hucre: (x) => <span className="sayi text-sm">{x.m?.sahada_bas ? `${tarih(x.m.sahada_bas)} – ${tarih(x.m.kapandi_at!.slice(0, 10))}` : tarih(x.m!.kapandi_at!.slice(0, 10))}</span> },
      { k: "ta", ad: "Teslim Alan", en: "minmax(140px,1fr)", sirala: (x) => x.m?.teslim_alan, hucre: (x) => <span className="block truncate text-sm">{baslik(x.m?.teslim_alan ?? null) || "—"}</span> },
      { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
    ];
    const L = p.sira ? sirali(once, sut, p.sira) : once;
    return (
      <>
        <SayfaBasi baslik="Montaj" alt={<><span className="sayi">{L.length}</span> montaj kapandı{p.sira ? "" : " · en yenisi üstte"}</>} />
        {sekmeler}
        <IlSuzgec yol="/montaj" satirlar={biten} p={p} sakla={{ g: "biten", sira: p.sira }} className="mb-3" />
        <Tablo ad="Biten işler" sutunlar={sut} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1020} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos="Kapanmış montaj yok." />
        <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
      </>
    );
  }

  // Telefon: hazır olanlar (bütün parçası hazır ya da sahada) ve hazır olmayanlar, montaj gününe göre.
  const ekipAdi = new Map(ekipler.map((e) => [e.id, e.ad]));
  const hazirMi = (x: Is) => x.asama !== "uretim" || ((x.parca_toplam ?? 0) > 0 && (x.parca_hazir ?? 0) >= (x.parca_toplam ?? 0));
  const telSira = (a: Is, b: Is) => (mi.get(a.siparis_id)?.randevu ?? "9999").localeCompare(mi.get(b.siparis_id)?.randevu ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999");
  const telHazir = tum.filter(hazirMi).sort(telSira), telDegil = tum.filter((x) => !hazirMi(x)).sort(telSira);
  const telSatir = (x: Is, hazir: boolean): TelSatir => { const m = mi.get(x.siparis_id); return {
    id: x.siparis_id, href: `/siparis/${x.siparis_id}`, no: x.no, ad: kisaAd(x.bayi),
    alt: [baslik(x.il), m?.ekip_id ? ekipAdi.get(m.ekip_id) : null, m?.randevu ? `montaj ${tarih(m.randevu)}` : x.termin ? `termin ${tarih(x.termin)}` : null].filter(Boolean).join(" · "),
    detay: detay(x),
    uyari: !m?.ekip_id ? "Ekip atanmadı" : undefined,
    sayi: `${x.parca_hazir ?? 0} / ${x.parca_toplam ?? 0}`, sayiAd: "parça hazır",
    alti: planlar && hazir && x.asama !== "uretim" ? <>{x.asama === "montaj" ? <Link href={`/montaj/ziyaret/${x.siparis_id}`} className="dugme inline-flex items-center rounded-md border border-border bg-card px-3.5">Ziyaret Yaz</Link> : null}<MontajBitti sid={x.siparis_id} no={x.no} ad={kisaAd(x.bayi)} sevk={x.asama === "sevk"} /></> : undefined,
    eylem: !planlar && hazir && x.asama === "montaj" && kapatir ? { href: `/montaj/ziyaret/${x.siparis_id}`, ad: "Ziyaret Yaz" } : undefined,
  }; };

  return (
    <>
      <SayfaBasi baslik="Montaj" alt={<><span className="sayi">{sahada}</span> ekip sahada, <span className="sayi">{bos}</span> ekip boşta{ekipsiz.length ? <span className="text-late"> · <span className="sayi">{ekipsiz.length}</span> iş ekip bekliyor, ekipsiz sevk edilmez</span> : null}</>} />
      {sekmeler}
      <TelListe gruplar={[
        { baslik: "Hazır · Malzeme Tamam", ton: "hazir", bos: "Montaja hazır iş yok.", satirlar: telHazir.map((x) => telSatir(x, true)) },
        { baslik: "Hazır Değil · Üretimde", ton: "degil", bos: "Üretimde bekleyen iş yok.", satirlar: telDegil.map((x) => telSatir(x, false)) },
      ]} />
      <div className="max-md:hidden"><MontajPano isler={isler} ekipler={ekipler} bugun={bugun} planlar={planlar} kapatir={kapatir} /></div>
    </>
  );
}

export default function Montaj({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

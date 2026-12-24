// Montaj: Ekipler sekmesinde solda (üçte iki) ekip bekleyen işler ile göre gruplu, sağda ekipler ve gidecekleri iller (sürükle bırak).
// Biten İşler sekmesi kapanan montajları listeler. Günler Sevk ve Montaj Planı ile aynı veridir.
import { Suspense } from "react";
import Link from "next/link";
import { CalendarRange, CheckCheck, ChevronRight, Users } from "lucide-react";
import { SayfaBasi, Sayfalama } from "@/components/parca";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { MontajPano, type PIs } from "./pano";

export const metadata = { title: "Montaj · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; il?: string; ilce?: string; sira?: string; sayfa?: string }>;
type MIs = { id: number; siparis_id: number; ekip_id: number | null; randevu: string | null; plan_bitis: string | null; sevk_plan: string | null; sahada_bas: string | null; kapandi_at: string | null; teslim_alan: string | null };
const SAYFA = 30;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const g = p.g === "biten" ? "biten" : "ekip";
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [tum, M, E, SD] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", g === "biten" ? ["hakedis", "tamam"] : ["uretim", "sevk", "montaj"]).eq("teslim", "montajli").order("siparis_id"), sb),
    hepsi<MIs>((s) => s.from("montaj_isi").select("id,siparis_id,ekip_id,randevu,plan_bitis,sevk_plan,sahada_bas,kapandi_at,teslim_alan").order("siparis_id"), sb),
    sb.from("ekip").select("id,ad,il").order("ad"),
    hepsi<{ siparis_id: number; durum: string }>((s) => s.from("saha_dosya").select("siparis_id,durum").order("siparis_id"), sb),
  ]);
  const saha = new Map(SD.map((d) => [d.siparis_id, d.durum]));
  const ekipler = ((E.data ?? []) as { id: number; ad: string; il: string | null }[]).map((e) => ({ id: e.id, ad: baslik(e.ad), il: e.il ? baslik(e.il) : null }));
  const mi = new Map(M.map((m) => [m.siparis_id, m]));
  const bugun = bugunTr();
  const planlar = ben?.rol === "montaj" || ben?.rol === "yonetici", kapatir = planlar || ben?.rol === "saha";
  const git = (d: Record<string, string | undefined>) => adres("/montaj", { g: p.g, il: p.il, ilce: p.ilce, sira: p.sira, ...d, sayfa: d.sayfa });

  const isler: PIs[] = tum.map((x) => { const m = mi.get(x.siparis_id); return {
    sid: x.siparis_id, mid: m?.id ?? null, no: x.no, ad: kisaAd(x.bayi), il: baslik(x.il) || "İl yok", kat: katHex(x.kategori), asama: x.asama,
    ekipId: m?.ekip_id ?? null, randevu: m?.randevu ?? null, bitis: m?.plan_bitis ?? null, sahada: m?.sahada_bas ?? null, sevk: m?.sevk_plan ?? null,
    hazir: x.parca_toplam ? `hazır ${x.parca_hazir ?? 0}/${x.parca_toplam}` : "", termin: x.termin ?? null, parca: x.parca_toplam ?? 0, saha: saha.get(x.siparis_id) ?? null,
  }; });
  const ekipsiz = isler.filter((x) => !x.ekipId), sahada = new Set(isler.filter((x) => x.sahada && x.asama === "montaj").map((x) => x.ekipId)).size;
  const bos = ekipler.filter((e) => !isler.some((x) => x.ekipId === e.id)).length;

  const sekmeler = (
    <nav aria-label="Görünüm" className="anahtar mb-4">
      <Link href={git({ g: undefined, il: undefined, ilce: undefined, sira: undefined })} aria-current={g === "ekip" ? "true" : undefined} className="anahtar-oge"><Users className="size-4" aria-hidden />Ekipler</Link>
      <Link href="/sevk/plan" className="anahtar-oge"><CalendarRange className="size-4" aria-hidden />Takvim</Link>
      <Link href={git({ g: "biten", il: undefined, ilce: undefined, sira: undefined })} aria-current={g === "biten" ? "true" : undefined} className="anahtar-oge"><CheckCheck className="size-4" aria-hidden />Biten İşler</Link>
    </nav>
  );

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

  return (
    <>
      <SayfaBasi baslik="Montaj" alt={<><span className="sayi">{sahada}</span> ekip sahada, <span className="sayi">{bos}</span> ekip boşta{ekipsiz.length ? <span className="text-late"> · <span className="sayi">{ekipsiz.length}</span> iş ekip bekliyor, ekipsiz sevk edilmez</span> : null}</>} />
      {sekmeler}
      <MontajPano isler={isler} ekipler={ekipler} bugun={bugun} planlar={planlar} kapatir={kapatir} />
    </>
  );
}

export default function Montaj({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

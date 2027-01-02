// Sevk Planı. Açılış görünümü Pano'dur (planlama); "Tablo" ise haftanın temiz çıktısıdır:
// ekranda okunur, kağıda ve PDF'e aynı düzende gider. Bir işe dokununca ekip ve günleri düzenlenir.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, ChevronLeft, ChevronRight, Search, Send, X } from "lucide-react";
import { AcilirSecenek } from "@/components/parca";
import { Islem } from "@/components/islem";
import { ModulIzi } from "@/components/modul-izi";
import { PlanCikti } from "@/components/plan-cikti";
import { planTopluGonder } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { planVeri } from "@/lib/plan";
import { PLAN_DURUM, aralik, hafta, planBelge, planCumle, planGrupla, type PlanSatir } from "@/lib/plan-ortak";
import type { Sat, Sut } from "@/lib/rapor";
import { bugunTr } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { PlanListe } from "./liste";
import { PlanPano } from "./pano";

export const metadata = { title: "Sevk ve Montaj Planı · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; h?: string; ekip?: string; q?: string; v?: string; onay?: string }>;
const OK = "grid size-[38px] shrink-0 place-items-center rounded-md border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:size-11";
const EN_COK = 12;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const yazar = ["yonetici", "sevkiyat", "montaj"].includes(ben?.rol ?? "");
  const onaylar = ben?.rol === "yonetici" || ben?.rol === "uretim_mudur";
  const V = await planVeri(sb);
  const bugun = bugunTr();
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr"), onaySuz = p.onay === "1";
  const git = (d: Record<string, string | undefined>) => adres("/sevk/plan", { g: p.g, h: p.h, ekip: p.ekip, q: p.q, v: p.v, onay: p.onay, ...d });

  if (p.v !== "tablo" && !q) return <PlanPano satirlar={V.satirlar} ekipler={V.ekipler} bas={hafta(bugun, p.g === "gelecek" ? 1 : 0)[0]} bugun={bugun} g={p.g === "gelecek" ? "gelecek" : "bu"} yazar={yazar} onaylar={onaylar} git={(d) => git({ h: undefined, ...d })} />;

  const ekipSec = p.ekip === "yok" ? "yok" : p.ekip && /^\d+$/.test(p.ekip) ? +p.ekip : null;
  const ekipAd = ekipSec === "yok" ? "Ekibi olmayanlar" : ekipSec ? V.ekipler.find((e) => e.id === ekipSec)?.ad ?? null : null;
  const suz = V.satirlar.filter((x) => (!q || `${x.no} ${x.bayi} ${x.il} ${x.ilce} ${x.ne} ${x.aciklama}`.toLocaleLowerCase("tr").includes(q))
    && (ekipSec === null || (ekipSec === "yok" ? !x.ekip : x.ekip === ekipSec)) && (!onaySuz || x.planDurum === "onay_bekliyor"));

  // Arama, onay süzgeci ve "bütün günler" haftaya bakmaz.
  const hepsi = !!q || onaySuz || p.g === "tum";
  const kay = Math.max(0, Math.min(EN_COK, /^\d+$/.test(p.h ?? "") ? +p.h! : p.g === "gelecek" ? 1 : 0));
  const [bas, son] = hafta(bugun, kay);
  const { gruplar, gunsuz, gitti } = planGrupla(suz, hepsi ? { bugun } : { bugun, bas, son, gecen: kay === 0 });
  // Pazar yalnız o gün iş varsa haftaya yazılır.
  const sonGun = suz.some((x) => x.sevk === son) ? son : new Date(Date.parse(son + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
  const donem = hepsi ? "Bütün günler" : aralik(bas, sonGun);
  const cumle = q ? `“${p.q!.trim()}” için ${suz.length} iş bulundu.` : onaySuz ? `${suz.length} plan onay bekliyor.` : planCumle(gruplar, hepsi ? "Planda" : kay === 0 ? "Bu hafta" : kay === 1 ? "Gelecek hafta" : "O hafta");
  const gidenler = q || onaySuz ? gitti : [];

  // Onay şeridi: yazılmış ama gönderilmemiş planlar ve onay bekleyenler.
  const gonderilecek = V.satirlar.filter((x) => (x.planDurum === "taslak" || x.planDurum === "geri_cevrildi") && x.ekip && x.randevu);
  const onayBekleyen = V.satirlar.filter((x) => x.planDurum === "onay_bekliyor");

  const xSut: Sut[] = [
    { k: "no", ad: "No", tip: "sip", en: "" }, { k: "bayi", ad: "Bayi", en: "" }, { k: "il", ad: "İl / İlçe", en: "" }, { k: "proje", ad: "Proje Türü", en: "" },
    { k: "durum", ad: "Durum", en: "" }, { k: "aciklama", ad: "Açıklama", en: "" }, { k: "ekip", ad: "Ekip", en: "" },
    { k: "sevk", ad: "Sevk Tarihi", tip: "tarih", en: "" }, { k: "montaj", ad: "Hedeflenen Tarih", tip: "tarih", en: "" }, { k: "hazir", ad: "Hazır Parça", en: "" }, { k: "plan", ad: "Plan Durumu", en: "" },
  ];
  // Excel'e günü olmayanlar da gider: ekip günleri orada doldurup geri yapıştırabilir.
  const xSat: Sat[] = [...gruplar.flatMap((g) => g.L), ...gunsuz, ...gidenler].map((x: PlanSatir) => ({ id: String(x.sid), h: { no: x.no, bayi: x.bayi, il: [x.il, x.ilce].filter(Boolean).join(" / "), proje: x.proje, durum: x.durum.ad, aciklama: x.aciklama, ekip: x.ekipAd, sevk: x.sevk, montaj: x.randevu, hazir: `${x.hazir} / ${x.toplam}`, plan: PLAN_DURUM[x.planDurum].ad } }));
  const belge = planBelge(gruplar, { donem: hepsi ? donem : `${donem} ${sonGun.slice(0, 4)}`, cumle, ekip: ekipAd, dosya: ["Sevk Plani", hepsi ? bugun : bas, ekipAd].filter(Boolean).join(" ").replace(/[^\p{L}\d ._-]/gu, "") });

  return (
    <>
      {/* Kağıtta yatay A4. Kural yalnız bu sayfa açıkken geçerlidir. */}
      <style>{"@page{size:A4 landscape;margin:12mm}@media print{main{padding:0!important;max-width:none!important}body>*,main,main *{background-color:transparent!important}.md\\:pl-\\(--menu-en\\){padding-left:0!important}}"}</style>
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0"><div className="print:hidden"><ModulIzi /></div><h1 className="t-sayfa">Sevk Planı<span className="hidden font-normal print:inline"> · {belge.alt}</span></h1><p className="t-yan">{cumle}</p></div>
        <PlanCikti belge={belge} excel={{ ad: `Sevk ve Montaj Planı ${bas}`, sutunlar: xSut, satirlar: xSat }} aktar={yazar ? { ekipler: V.ekipler, satirlar: V.satirlar.map((x) => ({ sid: x.sid, no: x.no, bayi: x.bayi, proje: x.proje, aciklama: x.aciklama, ekip: x.ekip, sevk: x.sevk, randevu: x.randevu })) } : null} />
      </header>
      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <nav aria-label="Görünüm" className="anahtar"><Link href={git({ v: undefined, q: undefined, h: undefined, onay: undefined, g: kay === 1 ? "gelecek" : undefined })} className="anahtar-oge">Pano</Link><Link href={git({ v: "tablo" })} aria-current="page" className="anahtar-oge">Tablo</Link></nav>
        <nav aria-label="Hafta" className="flex items-center gap-2 max-md:order-last max-md:w-full">
          {kay > 0 && !hepsi ? <Link href={git({ g: undefined, h: kay > 1 ? String(kay - 1) : undefined })} aria-label="Önceki hafta" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link> : <span aria-hidden className={cn(OK, "pointer-events-none opacity-35")}><ChevronLeft className="size-[18px]" /></span>}
          <b className="min-w-28 text-center font-semibold max-md:flex-1">{donem}</b>
          {kay < EN_COK && !hepsi ? <Link href={git({ g: undefined, h: String(kay + 1) })} aria-label="Sonraki hafta" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link> : <span aria-hidden className={cn(OK, "pointer-events-none opacity-35")}><ChevronRight className="size-[18px]" /></span>}
          <Link href={hepsi ? git({ g: undefined, q: undefined, onay: undefined, h: undefined, v: "tablo" }) : git({ g: "tum", h: undefined })} className="dugme flex shrink-0 items-center rounded-md px-2.5 text-muted-foreground outline-none hover:bg-tile hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11">{hepsi ? "Bu hafta" : "Bütün günler"}</Link>
        </nav>
        <form action="/sevk/plan" role="search" className="relative min-w-0 max-md:flex-1 md:ml-auto md:w-56">
          <input type="hidden" name="v" value="tablo" />{p.ekip ? <input type="hidden" name="ekip" value={p.ekip} /> : null}
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" key={p.q} defaultValue={p.q ?? ""} aria-label="Planda ara" placeholder="Ara" className="h-[38px] w-full rounded-md border border-border bg-card pr-9 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
          {q ? <Link href={git({ q: undefined, v: "tablo", g: undefined })} aria-label="Aramayı temizle" className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md hover:bg-tile"><X className="size-4" aria-hidden /></Link> : null}
        </form>
        <details name="arac" className="group relative">
          <summary className="flex h-[38px] cursor-pointer list-none items-center gap-1.5 rounded-md border border-border bg-card px-3 font-medium outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:h-11 [&::-webkit-details-marker]:hidden"><span className="max-w-32 truncate">{ekipAd ?? <><span className="md:hidden">Ekip</span><span className="max-md:hidden">Bütün ekipler</span></>}</span><ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden /></summary>
          <div className="absolute top-[calc(100%+6px)] right-0 z-30 grid w-56 grid-cols-1 gap-0.5 rounded-lg border border-input bg-card p-1.5">
            <AcilirSecenek href={git({ ekip: undefined })} secili={ekipSec === null}>Bütün ekipler</AcilirSecenek>
            {V.ekipler.map((e) => <AcilirSecenek key={e.id} href={git({ ekip: String(e.id) })} secili={ekipSec === e.id}>{e.ad}</AcilirSecenek>)}
            <AcilirSecenek href={git({ ekip: "yok" })} secili={ekipSec === "yok"}>Ekibi olmayanlar</AcilirSecenek>
          </div>
        </details>
      </div>
      {(yazar && gonderilecek.length) || onayBekleyen.length || onaySuz ? (
        <div aria-label="Plan onayı" role="region" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border bg-card px-3.5 py-2 print:hidden">
          {yazar && gonderilecek.length ? <><span><b className="sayi font-semibold">{gonderilecek.length}</b> plan hazır, onaya gönderilmedi.</span>
            <Islem gorunum="ikincil" baslik="Hazır Planları Onaya Gönder" aciklama={`Ekibi ve montaj hedefi yazılmış ${gonderilecek.length} plan yöneticinin ve üretim müdürünün onayına gider: ${gonderilecek.slice(0, 8).map((x) => x.no).join(", ")}${gonderilecek.length > 8 ? " ve diğerleri" : ""}.`} onay="Hepsini Onaya Gönder" islem={planTopluGonder.bind(null, gonderilecek.map((x) => x.sid))}><Send aria-hidden />Hepsini Onaya Gönder</Islem></> : null}
          {onayBekleyen.length || onaySuz ? <><span><b className="sayi font-semibold">{onayBekleyen.length}</b> plan onay bekliyor.</span>
            <Link href={onaySuz ? git({ onay: undefined, g: undefined }) : git({ onay: "1", v: "tablo", h: undefined, g: undefined })} className="dugme inline-flex items-center rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11">{onaySuz ? "Bütün Planı Göster" : "Onay Bekleyenleri Göster"}</Link></> : null}
        </div>
      ) : null}
      <PlanListe gruplar={gruplar} gunsuz={gunsuz} gitti={gidenler} ekipler={V.ekipler} yazar={yazar} onaylar={onaylar} gunsuzAcik={hepsi}
        bos={onaySuz ? "Onay bekleyen plan yok." : q ? (suz.length ? "Aranan işin sevk günü yok; aşağıda." : "Bu aramaya uyan iş yok.") : ekipAd ? `${ekipAd} için bu dönemde sevk yok.` : gunsuz.length ? "Bu dönemde çıkacak iş yok. Aşağıdan bir iş seçip gün ver." : "Bu dönemde çıkacak iş yok."} />
    </>
  );
}

export default function Plan({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

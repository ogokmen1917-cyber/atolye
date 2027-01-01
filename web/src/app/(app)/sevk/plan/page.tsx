// Sevk ve Montaj Planı: ekibin Excel'de tuttuğu tablo, aynı sütunlarla sistemin içinde.
// No, Bayi, İl/İlçe, Durum ve Hazır Parça sistemden gelir; Proje Türü, Açıklama, Ekip, Sevk ve Montaj
// günlerini ekip hücreye yazar. Yazılan ekip ve günler Sevkiyat, Montaj, Takvim ve Usta Ekranı'nda görünür.
import { ModulIzi } from "@/components/modul-izi";
import { Fragment, Suspense } from "react";
import Link from "next/link";
import { ChevronDown, Search, Send, TriangleAlert, Users } from "lucide-react";
import { YalnizMasaustu } from "@/components/masaustu";
import { AcilirSecenek, Sayfalama } from "@/components/parca";
import { PlanAktar } from "@/components/plan-aktar";
import { PlanEposta, type EpostaGrup } from "@/components/plan-eposta";
import { PlanDurum } from "@/components/plan-durum";
import { Islem } from "@/components/islem";
import { planTopluGonder } from "@/lib/islem";
import { PlanPano } from "./pano";
import { PlanEkip, PlanMetin, PlanTarih } from "@/components/plan-hucre";
import { ExcelDugme, YazdirDugme } from "@/components/rapor-arac";
import { SipNo } from "@/components/tablo";
import { adres } from "@/lib/liste";
import { planVeri } from "@/lib/plan";
import { PLAN_DURUM, ekipRengi, hafta, type PlanSatir } from "@/lib/plan-ortak";
import type { Sat, Sut } from "@/lib/rapor";
import { bugunTr, tarih } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Sevk ve Montaj Planı · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; ekip?: string; q?: string; sayfa?: string; v?: string; onay?: string }>;
const SAYFA = 20;
const KOYU = "dugme flex shrink-0 items-center gap-1.5 rounded-md px-2.5 text-foreground outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy";
const HUCRE = "h-9 border-t border-border px-2";
const TON: Record<string, string> = { yesil: "bg-done-soft text-done", mavi: "bg-navy-soft text-foreground", sari: "bg-warn-soft text-warn", lila: "bg-kat-market-soft text-navy", turuncu: "bg-warn-soft text-warn", kirmizi: "bg-late-soft text-late", gri: "bg-tile text-muted-foreground" };
const GORUNUM = [["bu", "Bu Hafta"], ["gelecek", "Gelecek Hafta"], ["tum", "Tümü"]] as const;
const gunAd = (g: string) => new Date(g + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });

type Grup = { k: string; baslik: string; alt?: string; sag?: string; ton?: "gec"; L: PlanSatir[] };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const yazar = ["yonetici", "sevkiyat", "montaj"].includes(ben?.rol ?? "");
  const onaylar = ben?.rol === "yonetici" || ben?.rol === "uretim_mudur";
  const V = await planVeri(sb);
  const bugun = bugunTr();
  const g = p.g === "gelecek" || p.g === "tum" ? p.g : "bu";
  const [bas, son] = hafta(bugun, g === "gelecek" ? 1 : 0);
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const ekipSec = p.ekip === "yok" ? "yok" : p.ekip && /^\d+$/.test(p.ekip) ? +p.ekip : null;
  const git = (d: Record<string, string | undefined>) => adres("/sevk/plan", { g: p.g, ekip: p.ekip, q: p.q, v: p.v, onay: p.onay, ...d, sayfa: d.sayfa });
  const onaySuz = p.onay === "1";

  // Açılış görünümü pano; ekibin Excel düzenindeki tablo "Tablo" ile açılır. Aranan bir iş doğrudan tabloda gösterilir.
  if (p.v !== "tablo" && !q) return <YalnizMasaustu ad="Sevk ve Montaj Planı" yerine={[{ href: "/montaj", ad: "Montaj" }, { href: "/takvim", ad: "Takvim" }]}><PlanPano satirlar={V.satirlar} ekipler={V.ekipler} bas={bas} bugun={bugun} g={g} yazar={yazar} onaylar={onaylar} git={git} /></YalnizMasaustu>;

  const suz = V.satirlar.filter((x) => (!q || `${x.no} ${x.bayi} ${x.il} ${x.ilce} ${x.aciklama}`.toLocaleLowerCase("tr").includes(q))
    && (ekipSec === null || (ekipSec === "yok" ? !x.ekip : x.ekip === ekipSec)) && (!onaySuz || x.planDurum === "onay_bekliyor"));
  const siraGun = (a: PlanSatir, b: PlanSatir) => (a.sevk ?? "").localeCompare(b.sevk ?? "") || (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999") || a.no.localeCompare(b.no, "tr", { numeric: true });
  const gitmedi = (x: PlanSatir) => x.sevkEdilen < x.toplam || x.toplam === 0;
  // Sevke hazır ya da yakında hazır olacak ama günü verilmemiş işler (haftalık görünümde gösterilir).
  const tarihsizHazir = (x: PlanSatir) => !x.sevk && (x.toplam > 0 && x.hazir === x.toplam && x.sevkEdilen < x.toplam);

  const gruplar: Grup[] = [];
  const gunlereBol = (L: PlanSatir[]) => {
    for (const [gun, A] of Map.groupBy([...L].sort(siraGun), (x) => x.sevk!)) {
      const ek = [...new Set(A.map((x) => x.ekipAd).filter(Boolean))];
      gruplar.push({ k: gun, baslik: gunAd(gun), alt: `${A.length} sipariş`, sag: ek.join(", "), L: A });
    }
  };
  let gizliTarihsiz = 0;
  if (g === "tum") {
    gunlereBol(suz.filter((x) => x.sevk && gitmedi(x)));
    const T = suz.filter((x) => !x.sevk && gitmedi(x)).sort((a, b) => Number(tarihsizHazir(b)) - Number(tarihsizHazir(a)) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
    if (T.length) gruplar.push({ k: "yok", baslik: "Sevk Tarihi Verilmemiş", alt: `${T.length} sipariş`, L: T });
    // Malzemesi gitmiş işler sevk planında yer tutmasın: en sonda durur.
    const M = suz.filter((x) => !gitmedi(x)).sort((a, b) => (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
    if (M.length) gruplar.push({ k: "gitti", baslik: "Malzemesi Gitti, Montajda", alt: `${M.length} sipariş`, sag: "Sevk günü gerekmez", L: M });
  } else {
    if (g === "bu") {
      const G = suz.filter((x) => x.sevk && x.sevk < bas && gitmedi(x)).sort(siraGun);
      if (G.length) gruplar.push({ k: "gec", baslik: "Sevk Günü Geçti, Gitmedi", alt: `${G.length} sipariş`, sag: "Tarihi güncelle ya da sevk et", ton: "gec", L: G });
    }
    gunlereBol(suz.filter((x) => x.sevk && x.sevk >= bas && x.sevk <= son));
    const T = suz.filter(tarihsizHazir).sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
    gizliTarihsiz = suz.filter((x) => !x.sevk).length - T.length;
    if (T.length) gruplar.push({ k: "yok", baslik: "Sevke Hazır, Tarih Bekliyor", alt: `${T.length} sipariş`, sag: "Parçaların hepsi hazır", L: T });
  }

  // Sayfalama satıra göre: bir sayfada en çok 20 satır; grup başlıkları sayfaya göre tekrar eder.
  const duz = gruplar.flatMap((gr) => gr.L.map((x) => ({ gr, x })));
  const sayfa = Math.max(1, Math.min(+(p.sayfa ?? 1) || 1, Math.ceil(duz.length / SAYFA) || 1));
  const gorunen = duz.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);

  const haftaIci = V.satirlar.filter((x) => x.sevk && x.sevk >= bas && x.sevk <= son);
  const ekipSay = new Set(haftaIci.map((x) => x.ekip).filter(Boolean)).size;
  const eksikli = haftaIci.filter((x) => x.eksik).length;
  const bekleyen = V.satirlar.filter((x) => !x.sevk || !x.ekip).length;
  // Onay şeridi: yazılmış ama gönderilmemiş planlar ve onay bekleyenler.
  const gonderilecek = V.satirlar.filter((x) => (x.planDurum === "taslak" || x.planDurum === "geri_cevrildi") && x.ekip && x.randevu);
  const onayBekleyen = V.satirlar.filter((x) => x.planDurum === "onay_bekliyor");
  const ekipAd = ekipSec === "yok" ? "Ekipsiz" : ekipSec ? V.ekipler.find((e) => e.id === ekipSec)?.ad ?? "Tümü" : "Tümü";
  const donem = g === "tum" ? "bütün açık montajlı işler" : `${tarih(bas, true)} – ${tarih(son, true)} ${son.slice(0, 4)}`;

  const xSut: Sut[] = [
    { k: "no", ad: "No", tip: "sip", en: "" }, { k: "bayi", ad: "Bayi", en: "" }, { k: "il", ad: "İl / İlçe", en: "" }, { k: "proje", ad: "Proje Türü", en: "" },
    { k: "durum", ad: "Durum", en: "" }, { k: "aciklama", ad: "Açıklama", en: "" }, { k: "ekip", ad: "Ekip", en: "" },
    { k: "sevk", ad: "Sevk Tarihi", tip: "tarih", en: "" }, { k: "montaj", ad: "Hedeflenen Tarih", tip: "tarih", en: "" }, { k: "hazir", ad: "Hazır Parça", en: "" }, { k: "plan", ad: "Plan Durumu", en: "" },
  ];
  const ilIlce = (x: PlanSatir) => [x.il, x.ilce].filter(Boolean).join(" / ");
  const xSat: Sat[] = duz.map(({ x }) => ({ id: String(x.sid), h: { no: x.no, bayi: x.bayi, il: ilIlce(x), proje: x.proje, durum: x.durum.ad, aciklama: x.aciklama, ekip: x.ekipAd, sevk: x.sevk, montaj: x.randevu, hazir: `${x.hazir} / ${x.toplam}`, plan: PLAN_DURUM[x.planDurum].ad } }));
  const eposta: EpostaGrup[] = gruplar.map((gr) => ({ baslik: [gr.baslik, gr.alt, gr.sag].filter(Boolean).join(" · "), satirlar: gr.L.map((x) => [x.no, x.bayi, ilIlce(x), x.proje, x.durum.ad, x.aciklama, x.ekipAd, tarih(x.sevk) ?? "", tarih(x.randevu) ?? "", `${x.hazir} / ${x.toplam}`]) }));

  return (
    <YalnizMasaustu ad="Sevk ve Montaj Planı" yerine={[{ href: "/montaj", ad: "Montaj" }, { href: "/takvim", ad: "Takvim" }]}>
      <header className="mb-3 flex flex-wrap items-end gap-3"><div className="mr-auto"><ModulIzi /><h1 className="t-sayfa">Sevk ve Montaj Planı</h1><p className="t-yan">Ekibin Excel tablosu, aynı sütunlarla · {donem}</p></div><nav aria-label="Görünüm" className="anahtar print:hidden"><Link href={git({ v: undefined, q: undefined, sayfa: undefined })} className="anahtar-oge">Pano</Link><Link href={git({ v: "tablo" })} aria-current="page" className="anahtar-oge">Tablo</Link></nav></header>
      <div className="rounded-xl bg-card shadow-kabarik-kucuk">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-t-xl bg-tile px-2.5 py-2 print:hidden">
          <form action="/sevk/plan" role="search" className="relative w-52">
            {p.g ? <input type="hidden" name="g" value={p.g} /> : null}{p.ekip ? <input type="hidden" name="ekip" value={p.ekip} /> : null}
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Planda ara" placeholder="Bayi, No ya da İl" className="h-8 w-full rounded-md bg-card shadow-gomuk pr-3 pl-9 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
          </form>
          <nav aria-label="Dönem" className="anahtar">
            {GORUNUM.map(([k, ad]) => <Link key={k} href={git({ g: k === "bu" ? undefined : k, sayfa: undefined })} aria-current={g === k ? "page" : undefined} className="anahtar-oge">{ad}</Link>)}
          </nav>
          <details name="arac" className="group relative">
            <summary className={cn(KOYU, "cursor-pointer list-none [&::-webkit-details-marker]:hidden", ekipSec !== null && "bg-navy-soft")}><Users className="size-4 text-navy" aria-hidden /><span className="font-normal text-muted-foreground">Ekip</span>{ekipAd}<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden /></summary>
            <div className="absolute top-10 left-0 z-30 grid grid-cols-1 w-56 gap-0.5 rounded-2xl bg-card p-1.5 shadow-kabarik">
              <AcilirSecenek href={git({ ekip: undefined, sayfa: undefined })} secili={ekipSec === null}>Tümü</AcilirSecenek>
              <AcilirSecenek href={git({ ekip: "yok", sayfa: undefined })} secili={ekipSec === "yok"}>Ekip Atanmamış</AcilirSecenek>
              {V.ekipler.map((e) => <AcilirSecenek key={e.id} href={git({ ekip: String(e.id), sayfa: undefined })} secili={ekipSec === e.id}>{e.ad}</AcilirSecenek>)}
            </div>
          </details>
          <span className="ml-auto flex flex-wrap items-center gap-1">
            {yazar ? <PlanAktar ekipler={V.ekipler} satirlar={V.satirlar.map((x) => ({ sid: x.sid, no: x.no, bayi: x.bayi, proje: x.proje, aciklama: x.aciklama, ekip: x.ekip, sevk: x.sevk, randevu: x.randevu }))} /> : null}
            <ExcelDugme koyu ad={`Sevk ve Montaj Planı ${bas}`} sutunlar={xSut} satirlar={xSat} />
            <YazdirDugme koyu />
            <PlanEposta konu={`Sevk ve Montaj Planı · ${donem}`} gruplar={eposta} />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border px-3.5 py-2 t-kucuk">
          <span><b className="sayi mr-1 text-sm font-medium text-foreground">{haftaIci.length}</b>sipariş {g === "gelecek" ? "gelecek hafta" : "bu hafta"} planlı</span>
          <span><b className="sayi mr-1 text-sm font-medium text-foreground">{ekipSay}</b>ekip yolda</span>
          <span><b className={cn("sayi mr-1 text-sm font-medium", eksikli ? "text-warn" : "text-foreground")}>{eksikli}</b>planlı siparişin eksik parçası var, atölyede öne alındı</span>
          <span><b className="sayi mr-1 text-sm font-medium text-foreground">{bekleyen}</b>sipariş ekip ya da tarih bekliyor</span>
          <span className="ml-auto print:hidden">{yazar ? "Hücreye yazınca kaydedilir" : "Planı sevkiyat ve montaj sorumluları yazar"}</span>
        </div>
        {(yazar && gonderilecek.length) || onayBekleyen.length || onaySuz ? (
          <div aria-label="Plan onayı" role="region" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3.5 py-2.5 print:hidden">
            {yazar && gonderilecek.length ? <>
              <b className="sayi text-xl font-semibold">{gonderilecek.length}</b><span className="t-etiket leading-tight">plan hazır,<br />onaya gönderilmedi</span>
              <Islem gorunum="birincil" baslik="Hazır Planları Onaya Gönder" aciklama={`Ekibi ve hedeflenen tarihi yazılmış ${gonderilecek.length} plan yöneticinin ve üretim müdürünün onayına gider: ${gonderilecek.slice(0, 8).map((x) => x.no).join(", ")}${gonderilecek.length > 8 ? " ve diğerleri" : ""}.`} onay="Hepsini Onaya Gönder" islem={planTopluGonder.bind(null, gonderilecek.map((x) => x.sid))}><Send aria-hidden />Hepsini Onaya Gönder</Islem>
              {onayBekleyen.length || onaySuz ? <i aria-hidden className="mx-1.5 w-px self-stretch bg-border" /> : null}
            </> : null}
            {onayBekleyen.length || onaySuz ? <>
              <b className="sayi text-xl font-semibold">{onayBekleyen.length}</b><span className="t-etiket leading-tight">plan<br />onay bekliyor</span>
              <Link href={onaySuz ? git({ onay: undefined, sayfa: undefined }) : git({ onay: "1", g: "tum", v: "tablo", sayfa: undefined })} aria-current={onaySuz ? "true" : undefined} className="dugme inline-flex items-center bg-card px-3 ring-1 ring-border ring-inset outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-navy aria-[current]:bg-foreground aria-[current]:text-background">{onaySuz ? "Bütün Planı Göster" : "Onay Bekleyenleri Göster"}</Link>
            </> : null}
          </div>
        ) : null}
        <div className="overflow-x-auto rounded-b-xl">
          <table aria-label="Sevk ve montaj planı" className="w-full min-w-[1110px] 2xl:min-w-[1320px] table-fixed border-collapse text-xs">
            <colgroup><col className="w-[88px]" /><col className="w-[156px] 2xl:w-[200px]" /><col className="w-[92px] 2xl:w-[112px]" /><col /><col className="w-[116px] 2xl:w-[150px]" /><col className="w-[112px]" /><col className="w-[112px]" /><col className="w-[84px] 2xl:w-[92px]" /><col className="w-[232px] 2xl:w-[318px]" /></colgroup>
            <thead>
              <tr className="bg-tile text-left text-muted-foreground [&>th]:h-10 [&>th]:px-2 [&>th]:font-semibold">
                <th scope="col">No</th><th scope="col">Bayi · İl / İlçe</th><th scope="col">Durum</th><th scope="col">Açıklama</th><th scope="col">Ekip</th><th scope="col">Sevk Tarihi</th><th scope="col">Hedeflenen</th><th scope="col">Hazır</th><th scope="col" className="sticky right-0 bg-tile [box-shadow:inset_1px_0_0_var(--border)] print:static">Plan</th>
              </tr>
            </thead>
            <tbody>
              {gorunen.map(({ gr, x }, i) => {
                const grupBasi = i === 0 || gorunen[i - 1].gr !== gr;
                const oran = x.toplam ? x.hazir / x.toplam : 0;
                return (
                  <Fragment key={x.sid}>
                    {grupBasi ? (
                      <tr><th scope="rowgroup" colSpan={9} className={cn("h-10 border-b border-b-border bg-warn-soft px-3 text-left font-normal", i > 0 && "border-t-2 border-t-foreground")}>
                        <span className="flex items-center gap-2.5">
                          {gr.ton === "gec" ? <TriangleAlert className="size-4 shrink-0 text-late" aria-hidden /> : null}
                          <b className={cn("text-sm font-semibold", gr.ton === "gec" && "text-late")}>{gr.baslik}</b>
                          {gr.alt ? <span className="rozet bg-card px-1.5 py-0.5">{gr.alt}</span> : null}
                          {gr.sag ? <span className="ml-auto truncate t-etiket">{gr.sag}</span> : null}
                        </span>
                      </th></tr>
                    ) : null}
                    <tr className="align-middle">
                      <td className={cn(HUCRE, "sayi font-semibold text-primary")}><Link href={`/siparis/${x.sid}`} className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy"><SipNo no={x.no} /></Link></td>
                      <td className={cn(HUCRE, "py-1")} title={[x.bayi, x.il, x.ilce].filter(Boolean).join(" · ")}><span className="block truncate font-semibold">{x.bayi}</span><span className="block truncate text-muted-foreground">{[x.il, x.ilce].filter(Boolean).join(" · ") || "İl yok"}</span></td>
                      {/* Proje türü ekranda yok; Excel aktarımında ve yapıştırmada durur. */}
                      <td className={HUCRE}><span className={cn("inline-flex h-5 max-w-full items-center truncate rounded-[5px] px-1.5 font-medium", TON[x.durum.ton] ?? TON.gri)}>{x.durum.ad}</span></td>
                      <td className={cn(HUCRE, !yazar && "truncate")} title={yazar ? undefined : x.aciklama}>{yazar ? <PlanMetin sid={x.sid} alan="aciklama" deger={x.aciklama} ad={`${x.no} açıklama`} yer="Açıklama yaz…" /> : x.aciklama || "—"}</td>
                      <td className={HUCRE}>{yazar ? <PlanEkip sid={x.sid} alan="ekip" deger={x.ekip ? String(x.ekip) : ""} ad={`${x.no} ekip`} ekipler={V.ekipler} />
                        : x.ekip ? <span className="inline-flex items-center gap-1.5"><i aria-hidden className="size-2 rounded-full" style={{ background: ekipRengi(x.ekip) }} />{x.ekipAd}</span> : <span className="text-late">Atanmadı</span>}</td>
                      <td className={HUCRE}>{yazar ? <PlanTarih sid={x.sid} alan="sevk_plan" deger={x.sevk ?? ""} ad={`${x.no} sevk tarihi`} /> : <span className="sayi">{tarih(x.sevk) ?? "—"}</span>}</td>
                      {/* Montaj için tek gün: hedeflenen tarih. */}
                      <td className={HUCRE}>{yazar ? <PlanTarih sid={x.sid} alan="randevu" deger={x.randevu ?? ""} ad={`${x.no} hedeflenen tarih`} enAz={x.sevk} /> : <span className="sayi">{tarih(x.randevu) ?? "—"}</span>}</td>
                      <td className={cn(HUCRE, "py-1")}>
                        <span className="relative block h-5 overflow-hidden rounded-[3px] bg-cubuk"><i aria-hidden className={cn("absolute inset-y-0 left-0 block", oran >= 1 ? "bg-cubuk-tam" : "bg-cubuk-orta")} style={{ width: `${oran * 100}%` }} /><b className="sayi relative block px-1.5 leading-5 font-medium">{x.hazir} / {x.toplam}</b></span>
                        {x.eksik && x.sevk ? <span className="mt-1 flex items-center gap-1 rounded-[4px] bg-warn-soft px-1 text-warn" title={`${x.eksik.adet} parça henüz hazır değil (en çok ${x.eksik.yer}). Sevk günü verildiği için Usta Ekranı'nda en üste çıkar.`}><TriangleAlert className="size-3 shrink-0" aria-hidden /><span className="truncate"><span className="sayi">{x.eksik.adet}</span> parça öne alındı</span></span> : null}
                      </td>
                      <td className={cn(HUCRE, "sticky right-0 bg-card py-1 [box-shadow:inset_1px_0_0_var(--border)] print:static")}><PlanDurum sid={x.sid} no={x.no} durum={x.planDurum} not={x.planNot} ekipVar={!!x.ekip} tarihVar={!!x.randevu} yazar={yazar} onaylar={onaylar} /></td>
                    </tr>
                  </Fragment>
                );
              })}
              {!gorunen.length ? <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">{onaySuz ? "Onay bekleyen plan yok." : q || ekipSec !== null ? "Bu aramaya uyan iş yok." : g === "tum" ? "Açık montajlı iş yok." : `Bu dönemde sevk günü verilmiş iş yok. Tümü'nde bütün işler var; ekip ve sevk günü yazınca iş buraya gelir.`}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      {g !== "tum" && gizliTarihsiz > 0 ? <p className="mt-2 t-yan"><span className="sayi">{gizliTarihsiz}</span> iş henüz üretimde ve sevk günü yok; <Link href={git({ g: "tum", sayfa: undefined })} className="font-medium text-navy underline-offset-2 hover:underline">Tümü</Link>&apos;nde görünür.</p> : null}
      <Sayfalama sayfa={sayfa} toplam={duz.length} boy={SAYFA} git={(s) => git({ sayfa: s > 1 ? String(s) : undefined })} />
    </YalnizMasaustu>
  );
}

export default function Plan({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

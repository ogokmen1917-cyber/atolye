// Sevk ve Montaj Planı, pano görünümü: üstte onay bekleyenler, ortada haftanın günleri kart kart, altta günü olmayan hazır işler.
// Akış: montaj ekibi ve günleri seçip onaya gönderir; yönetici ya da üretim müdürü onaylar ya da nedenini yazıp geri gönderir.
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ModulIzi } from "@/components/modul-izi";
import { PlanDurum } from "@/components/plan-durum";
import { PlanEkip, PlanTarih } from "@/components/plan-hucre";
import { SipNo } from "@/components/tablo";
import { PLAN_DURUM, ekipRengi, gitmedi, hafta, type Ekip, type PlanSatir } from "@/lib/plan-ortak";
import { baslik } from "@/lib/satis";
import { tarih } from "@/lib/satis";
import { cn } from "@/lib/utils";

const KART = "overflow-hidden rounded-[9px] border border-border bg-card";
const gunEkle = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const kisaGun = (g: string | null) => (g ? new Date(g + "T00:00:00Z").toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : "—");
const GUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

function Hazir({ x, dar }: { x: PlanSatir; dar?: boolean }) {
  const yuzde = x.toplam ? Math.round((x.hazir / x.toplam) * 100) : 0;
  return <span className={cn("flex items-center gap-2", dar ? "min-w-0 flex-1" : "shrink-0 max-md:w-full md:w-[130px]")}><span aria-hidden className="block h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-cubuk"><i className="block h-full bg-done" style={{ width: `${yuzde}%` }} /></span><span className="sayi shrink-0 t-kucuk">{x.hazir}/{x.toplam}<span className="sr-only"> parça hazır</span></span></span>;
}
function Kim({ x }: { x: PlanSatir }) {
  return <span className="min-w-0 flex-1 max-md:basis-full"><span className="block truncate font-medium" title={x.bayi}>{x.bayi}</span><span className="block truncate t-kucuk"><SipNo no={x.no} /> · {[x.il, x.ilce].filter(Boolean).map(baslik).join(" · ")}</span></span>;
}
const EkipAd = ({ x }: { x: PlanSatir }) => <span className="flex min-w-0 items-center gap-1.5 text-sm"><i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: x.ekip ? ekipRengi(x.ekip) : "var(--color-muted-foreground)" }} /><span className="truncate">{x.ekipAd || "Ekip yok"}</span></span>;

export function PlanPano({ satirlar, ekipler, bas, bugun, g, yazar, onaylar, git }: { satirlar: PlanSatir[]; ekipler: Ekip[]; bas: string; bugun: string; g: string; yazar: boolean; onaylar: boolean; git: (d: Record<string, string | undefined>) => string }) {
  // Pazar günü biten haftayı değil, başlayacak haftayı gösterir.
  const bugunIs = satirlar.some((x) => x.sevk === bugun && gitmedi(x));
  const ilk = new Date(bugun + "T00:00:00Z").getUTCDay() === 0 && !bugunIs ? gunEkle(bas, 7) : bas, pazar = satirlar.some((x) => x.sevk === gunEkle(ilk, 6));
  // Pazar sütunu yalnız o güne iş yazılmışsa açılır.
  const gunler = GUN.slice(0, pazar ? 7 : 6).map((_, i) => gunEkle(ilk, i));
  const gecen = satirlar.filter((x) => x.sevk && x.sevk < bugun && gitmedi(x)).length;
  const haftaAd = bugun >= gunler[0] && bugun <= gunEkle(gunler[0], 6) ? "Bu Hafta" : gunler[0] === gunEkle(hafta(bugun)[0], 7) ? "Gelecek Hafta" : "Sonraki Hafta";
  const bekleyen = satirlar.filter((x) => x.planDurum === "onay_bekliyor").sort((a, b) => (a.sevk ?? a.randevu ?? "9").localeCompare(b.sevk ?? b.randevu ?? "9"));
  const haftada = satirlar.filter((x) => x.sevk && x.sevk >= gunler[0] && x.sevk <= gunler[gunler.length - 1]);
  const gunsuz = satirlar.filter((x) => !x.sevk && x.toplam > 0 && x.sevkEdilen < x.toplam && x.hazir > 0).sort((a, b) => (b.planDurum === "geri_cevrildi" ? 1 : 0) - (a.planDurum === "geri_cevrildi" ? 1 : 0) || b.hazir / b.toplam - a.hazir / a.toplam || (a.termin ?? "9").localeCompare(b.termin ?? "9"));
  const durum = (x: PlanSatir) => <PlanDurum sid={x.sid} no={x.no} durum={x.planDurum} not={x.planNot} ekipVar={!!x.ekip} tarihVar={!!x.randevu} yazar={yazar} onaylar={onaylar} />;
  return (
    <>
      <header className="mb-3 flex flex-wrap items-end gap-3"><div className="mr-auto"><ModulIzi /><h1 className="t-sayfa">Sevk ve Montaj Planı</h1><p className="t-yan">{haftaAd} {haftada.length} sevk · {bekleyen.length} plan onay bekliyor · {gunsuz.length} hazır işin günü yok{gecen ? <> · <Link href={git({ v: "tablo", g: undefined })} className="font-medium text-late underline-offset-2 hover:underline">{gecen} işin günü geçti</Link></> : null}</p></div>
        <nav aria-label="Görünüm" className="anahtar"><Link href={git({ v: undefined })} aria-current="page" className="anahtar-oge">Pano</Link><Link href={git({ v: "tablo" })} className="anahtar-oge">Tablo</Link></nav></header>

      {bekleyen.length ? (
        <section aria-label="Onay bekleyen planlar" className={cn(KART, "mb-3 border-warn/50")}>
          <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-warn-soft px-3.5 py-2.5"><h2 className="t-bolum">{onaylar ? "Onayını Bekleyenler" : "Onay Bekleyenler"} <span className="sayi font-normal text-muted-foreground">{bekleyen.length}</span></h2><p className="t-kucuk">Montaj günü ve ekibi seçti. Onaylanınca programa girer; geri gönderirken nedeni yazılır.</p></header>
          <ul>{bekleyen.map((x) => (
            <li key={x.sid} className="flex min-h-[58px] flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-(--satir-cizgi) px-3.5 py-2">
              <Kim x={x} /><span className="shrink-0 md:w-[110px]"><EkipAd x={x} /></span>
              <span className="flex shrink-0 items-center gap-2 md:w-[230px]"><span><span className="block t-kucuk">Sevk</span><span className="sayi text-sm font-medium">{kisaGun(x.sevk)}</span></span><ChevronRight className="size-4 text-muted-foreground" aria-hidden /><span><span className="block t-kucuk">Montaj hedefi</span><span className="sayi text-sm font-medium">{kisaGun(x.randevu)}</span></span></span>
              <Hazir x={x} />{durum(x)}
            </li>))}</ul>
        </section>
      ) : null}

      <section aria-label="Haftanın sevkleri" className={cn(KART, "mb-3")}>
        <header className="flex flex-wrap items-center gap-2 px-3.5 py-2.5"><h2 className="t-bolum">{haftaAd}</h2><span className="sayi t-kucuk">{tarih(gunler[0], true)} – {tarih(gunler[gunler.length - 1], true)}</span>
          <Link href={git({ g: undefined })} aria-label="Önceki hafta" aria-disabled={g !== "gelecek"} className={cn("grid size-[34px] place-items-center rounded-[9px] border border-border hover:bg-tile", g !== "gelecek" && "pointer-events-none opacity-40")}><ChevronLeft className="size-4" aria-hidden /></Link>
          <Link href={git({ g: "gelecek" })} aria-label="Sonraki hafta" aria-disabled={g === "gelecek"} className={cn("grid size-[34px] place-items-center rounded-[9px] border border-border hover:bg-tile", g === "gelecek" && "pointer-events-none opacity-40")}><ChevronRight className="size-4" aria-hidden /></Link>
          <span className="ml-auto flex flex-wrap gap-x-4 gap-y-1 text-sm">{ekipler.map((e) => <span key={e.id} className="flex items-center gap-1.5"><i aria-hidden className="size-2 rounded-full" style={{ background: ekipRengi(e.id) }} />{e.ad}</span>)}</span></header>
        <div className="md:overflow-x-auto"><ol className={cn("grid grid-cols-1 border-t border-border", pazar ? "md:min-w-[1080px] md:grid-cols-7" : "md:min-w-[1080px] md:grid-cols-6")}>{gunler.map((gun, i) => { const L = haftada.filter((x) => x.sevk === gun); return (
          <li key={gun} className={cn("px-3 pt-2 pb-3 md:min-h-[220px] md:px-2", !L.length && "max-md:pb-2", i && "border-(--satir-cizgi) max-md:border-t md:border-l", gun === bugun ? "bg-navy-soft/60" : !L.length && "bg-tile")}>
            <p className="flex items-baseline gap-1.5 px-0.5 text-sm"><b className="font-semibold">{GUN[i]}</b><span className="sayi t-kucuk">{+gun.slice(8)}</span>{gun === bugun ? <span className="rozet bg-navy text-white">Bugün</span> : null}<span className="ml-auto t-kucuk">{L.length ? `${L.length} sevk` : "boş"}</span></p>
            <ul className="mt-1 grid grid-cols-1 gap-2">{L.map((x) => (
              <li key={x.sid} className="relative min-w-0 rounded-[9px] border border-border border-l-4 bg-card px-2.5 py-2" style={{ borderLeftColor: x.ekip ? ekipRengi(x.ekip) : "var(--color-border)" }}>
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1"><SipNo no={x.no} /><span className={cn("rozet", PLAN_DURUM[x.planDurum].renk)} title={x.planNot || undefined}>{x.planDurum === "programda" ? "Onaylandı" : PLAN_DURUM[x.planDurum].ad}</span></p>
                <Link href={git({ v: "tablo", g: "tum", q: x.no })} className="block truncate text-sm font-semibold outline-none after:absolute after:inset-0 hover:underline focus-visible:ring-2 focus-visible:ring-navy" title={x.bayi}>{x.bayi}</Link>
                <p className="truncate t-kucuk">{baslik(x.il)}</p>
                <div className="mt-1.5 grid grid-cols-1 gap-1"><EkipAd x={x} /><Hazir x={x} dar /></div>
                <p className="mt-1 t-kucuk">Montaj hedefi <span className="sayi font-medium text-foreground">{kisaGun(x.randevu)}</span></p>
              </li>))}</ul>
          </li>); })}</ol></div>
      </section>

      <section aria-label="Sevke hazır, günü olmayan işler" className={KART}>
        <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3.5 py-2.5"><h2 className="t-bolum">Sevke Hazır, Günü Yok <span className="sayi font-normal text-muted-foreground">{gunsuz.length}</span></h2><p className="t-kucuk">Ekibi, sevk gününü ve montaj hedefini seç. Seçtiğin an kaydedilir; günü seçince iş yukarıdaki haftaya geçer.</p>{gunsuz.length > 12 ? <Link href={git({ v: "tablo", g: "tum" })} className="ml-auto text-sm font-medium text-navy hover:underline">Tümünü tabloda aç</Link> : null}</header>
        {gunsuz.length ? <ul>{gunsuz.slice(0, 12).map((x) => (
          <li key={x.sid} className="flex min-h-[56px] flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-(--satir-cizgi) px-3.5 py-2">
            <Kim x={x} /><Hazir x={x} />
            {yazar ? <><span className="shrink-0 max-md:w-full md:w-[140px]"><PlanEkip sid={x.sid} alan="ekip" deger={x.ekip ? String(x.ekip) : ""} ad={`${x.no} ekip`} ekipler={ekipler} /></span>
              <label className="shrink-0 max-md:flex-1 md:w-[124px]"><span className="block t-kucuk">Sevk günü</span><PlanTarih sid={x.sid} alan="sevk_plan" deger={x.sevk ?? ""} ad={`${x.no} sevk tarihi`} /></label>
              <label className="shrink-0 max-md:flex-1 md:w-[124px]"><span className="block t-kucuk">Montaj hedefi</span><PlanTarih sid={x.sid} alan="randevu" deger={x.randevu ?? ""} ad={`${x.no} hedeflenen tarih`} enAz={x.sevk} /></label></> : <span className="w-[110px] shrink-0"><EkipAd x={x} /></span>}
            <span className="shrink-0 max-md:w-full md:w-[190px]">{durum(x)}</span>
          </li>))}</ul> : <p className="border-t border-(--satir-cizgi) px-5 py-8 text-center t-yan">Günü bekleyen hazır iş yok.</p>}
      </section>
    </>
  );
}

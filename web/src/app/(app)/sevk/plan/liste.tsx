"use client";
// Sevk Planı'nın temiz yüzü: telefonda her gün bir kart, bilgisayarda ve kağıtta tek tablo.
// Liste yalnız okunur; bir işe dokununca ekip, günler ve eksikleri gösteren pencere açılır ve değişiklik oradan kaydedilir.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { PlanDurum } from "@/components/plan-durum";
import { SipNo } from "@/components/tablo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { planYaz, type PlanAlan } from "@/lib/islem";
import { PLAN_DURUM, ekipRengi, gunAdi, gunAy, hazirlik, type Ekip, type PlanGrup, type PlanSatir } from "@/lib/plan-ortak";
import { cn } from "@/lib/utils";

const harf = (ad: string) => { const k = ad.split(/\s+/).filter(Boolean); return ((k[0]?.[0] ?? "") + (k.length > 1 ? k[k.length - 1][0] : k[0]?.[1] ?? "")).toLocaleUpperCase("tr"); };
function EkipAd({ x }: { x: PlanSatir }) {
  if (!x.ekip) return <span className="font-medium text-late">Ekip yok</span>;
  return <span className="inline-flex max-w-full items-center gap-2"><i aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white not-italic print:hidden" style={{ background: ekipRengi(x.ekip) }}>{harf(x.ekipAd)}</i><span className="truncate print:whitespace-normal">{x.ekipAd}</span></span>;
}
const Durum = ({ x }: { x: PlanSatir }) => (x.planDurum === "programda" || x.planDurum === "yok" ? null : <span className={cn("rozet print:bg-transparent! print:px-0", PLAN_DURUM[x.planDurum].renk)}>{PLAN_DURUM[x.planDurum].ad}</span>);
const yer = (x: PlanSatir) => [x.il, x.ilce].filter(Boolean).join(" / ") || "İl yok";

/** Telefon kartındaki ve günü olmayanlar listesindeki satır. */
function Satir({ x, gec, ac }: { x: PlanSatir; gec?: boolean; ac: () => void }) {
  const h = hazirlik(x);
  return (
    <button type="button" onClick={ac} className="flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{x.bayi}</span>
        <span className="block t-kucuk">{yer(x)}{x.ne ? ` · ${x.ne}` : ""}</span>
        {h.uyari ? <span className="mt-0.5 block font-medium text-late">{h.yazi}</span> : null}
        <Durum x={x} />
      </span>
      <span className="grid max-w-[46%] shrink-0 justify-items-end gap-1 text-right">
        {x.sevk || x.ekip ? <EkipAd x={x} /> : null}
        {gec && x.sevk ? <span className="t-kucuk text-late!">sevk {gunAy(x.sevk)}</span> : null}
        {x.randevu ? <span className="t-kucuk">montaj {gunAy(x.randevu)}</span> : null}
        {!x.sevk && !x.ekip ? <span className="t-kucuk">{h.uyari ? `${x.hazir} / ${x.toplam}` : "hazır"}</span> : null}
      </span>
    </button>
  );
}

function Pencere({ x, ekipler, yazar, onaylar, kapat }: { x: PlanSatir; ekipler: Ekip[]; yazar: boolean; onaylar: boolean; kapat: () => void }) {
  const router = useRouter();
  const [f, setF] = useState({ ekip: x.ekip ? String(x.ekip) : "", sevk: x.sevk ?? "", randevu: x.randevu ?? "", aciklama: x.aciklama });
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();
  const ilk: Record<keyof typeof f, string> = { ekip: x.ekip ? String(x.ekip) : "", sevk: x.sevk ?? "", randevu: x.randevu ?? "", aciklama: x.aciklama };
  const ALAN: [keyof typeof f, PlanAlan][] = [["aciklama", "aciklama"], ["ekip", "ekip"], ["sevk", "sevk_plan"], ["randevu", "randevu"]];
  const degisen = ALAN.filter(([k]) => f[k].trim() !== ilk[k].trim());
  const h = hazirlik(x);
  const yaz = (k: keyof typeof f, v: string) => { setF({ ...f, [k]: v }); setHata(null); };
  const kaydet = () => {
    const gunDegisti = degisen.some(([k]) => k === "sevk" || k === "randevu");
    if (gunDegisti && f.sevk && f.randevu && f.randevu < f.sevk) { setHata("Montaj hedefi sevk gününden önce olamaz."); return; }
    baslat(async () => {
      for (const [k, alan] of degisen) {
        const r = await planYaz(x.sid, alan, f[k], crypto.randomUUID());
        if (r.hata) { setHata(r.hata); router.refresh(); return; }
      }
      toast.success(f.sevk && f.sevk !== ilk.sevk ? `${x.no}: sevk günü ${gunAy(f.sevk)} ${gunAdi(f.sevk)}` : `${x.no}: plan kaydedildi`);
      router.refresh(); kapat();
    });
  };
  const SA = "flex min-h-12 items-center justify-between gap-3 border-t border-(--satir-cizgi)", KUTU = "h-9 min-w-0 rounded-md border border-input bg-card px-2.5 text-base outline-none hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60 md:text-sm";
  const gunSatiri = (k: "sevk" | "randevu", ad: string) => (
    <label className={SA}><span className="shrink-0 text-muted-foreground">{ad}</span>
      {yazar ? <span className="flex min-w-0 items-center gap-2"><span className="t-kucuk">{/^20\d\d-/.test(f[k]) ? gunAdi(f[k]) : ""}</span><input type="date" aria-label={`${x.no} ${ad.toLocaleLowerCase("tr")}`} value={f[k]} disabled={bekliyor} onChange={(e) => yaz(k, e.target.value)} className={cn(KUTU, "sayi")} /></span>
        : <b className="font-medium">{f[k] ? `${gunAy(f[k])} ${gunAdi(f[k])}` : "Yok"}</b>}
    </label>
  );
  return (
    <DialogContent initialFocus={false} className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-y-auto p-4 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-md">
      <div className="mb-3 pr-9"><p className="sayi text-xs text-primary"><SipNo no={x.no} /></p><DialogTitle className="text-lg leading-snug font-semibold">{x.bayi}</DialogTitle><DialogDescription className="t-kucuk">{yer(x)}{x.ne ? ` · ${x.ne}` : ""}</DialogDescription></div>
      <label className={SA}><span className="shrink-0 text-muted-foreground">Ekip</span>
        {yazar ? <select aria-label={`${x.no} ekip`} value={f.ekip} disabled={bekliyor} onChange={(e) => yaz("ekip", e.target.value)} className={cn(KUTU, "max-w-[65%]")}><option value="">Ekip seç</option>{ekipler.map((e) => <option key={e.id} value={e.id}>{e.ad}</option>)}</select> : <EkipAd x={x} />}
      </label>
      {gunSatiri("sevk", "Sevk günü")}
      {gunSatiri("randevu", "Montaj hedefi")}
      <div className={SA}><span className="text-muted-foreground">Hazır</span><b className={cn("font-medium", h.uyari && "text-late")}>{x.toplam ? (h.uyari ? `${x.toplam} parçadan ${x.hazir} hazır` : `${x.toplam} parça, tamam`) : h.yazi}</b></div>
      {x.eksikler.length ? (
        <div className="mb-3 rounded-md bg-late-soft px-3 py-2 text-late"><p className="font-medium">Eksikler</p>
          <ul>{x.eksikler.slice(0, 6).map((e, i) => <li key={i}><span className="sayi">{e.adet}</span> {e.ad}{e.yer ? `, ${e.yer}` : ""}</li>)}{x.eksikler.length > 6 ? <li>ve {x.eksikler.length - 6} ürün daha</li> : null}</ul></div>
      ) : null}
      {yazar ? <label className="block border-t border-(--satir-cizgi) pt-2.5 pb-3"><span className="mb-1 block text-muted-foreground">Ne gidiyor, not</span><textarea aria-label={`${x.no} açıklama`} rows={2} maxLength={500} value={f.aciklama} disabled={bekliyor} placeholder="Boşsa ürün adları yazılır" onChange={(e) => yaz("aciklama", e.target.value)} className={cn(KUTU, "h-auto w-full resize-y py-1.5")} /></label> : null}
      {x.planDurum !== "programda" && x.planDurum !== "yok" ? <div className={cn(SA, "py-2")}><PlanDurum sid={x.sid} no={x.no} durum={x.planDurum} not={x.planNot} ekipVar={!!x.ekip} tarihVar={!!x.randevu} yazar={yazar && !degisen.length} onaylar={onaylar} /></div> : null}
      {hata ? <p role="alert" className="mb-2 font-medium text-late">{hata}</p> : null}
      <div className={cn("mt-1 grid gap-2", yazar && "grid-cols-2")}>
        <Link href={`/siparis/${x.sid}`} className="dugme flex items-center justify-center rounded-md border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11">Siparişi aç</Link>
        {yazar ? <button type="button" disabled={bekliyor || !degisen.length} onClick={kaydet} className="dugme rounded-md bg-foreground text-background outline-none hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40">{bekliyor ? "Kaydediliyor…" : "Planı kaydet"}</button> : null}
      </div>
    </DialogContent>
  );
}

export function PlanListe({ gruplar, gunsuz, gitti, ekipler, yazar, onaylar, gunsuzAcik, bos }: { gruplar: PlanGrup[]; gunsuz: PlanSatir[]; gitti: PlanSatir[]; ekipler: Ekip[]; yazar: boolean; onaylar: boolean; gunsuzAcik: boolean; bos: string }) {
  const [sid, setSid] = useState<number | null>(null);
  const secili = sid === null ? null : [...gruplar.flatMap((g) => g.L), ...gunsuz, ...gitti].find((x) => x.sid === sid) ?? null;
  const tamam = gunsuz.filter((x) => !x.eksik).length;
  const KUTU = "overflow-hidden rounded-lg border border-border bg-card";
  const TD = "px-3.5 py-2.5 align-top border-t border-(--satir-cizgi)";
  return (
    <>
      {!gruplar.length ? <p className={cn(KUTU, "px-4 py-10 text-center text-muted-foreground")}>{bos}</p> : null}

      {/* Telefon: gün gün kart */}
      <div className="grid grid-cols-1 gap-3 md:hidden print:hidden">
        {gruplar.map((g) => (
          <section key={g.k} aria-label={g.gun ? `${gunAdi(g.gun)} ${gunAy(g.gun)}` : "Günü geçti"} className={KUTU}>
            <header className="mb-0! flex items-baseline gap-2 border-b border-border bg-tile px-3.5 py-2"><h2 className={g.tur === "gec" ? "text-late!" : undefined}>{g.gun ? gunAdi(g.gun) : "Günü geçti"}</h2><span className="text-muted-foreground">{g.gun ? gunAy(g.gun) : "gitmedi"}</span><span className="ml-auto t-kucuk">{g.L.length} iş</span></header>
            <ul className="divide-y divide-(--satir-cizgi)">{g.L.map((x) => <li key={x.sid}><Satir x={x} gec={g.tur === "gec"} ac={() => setSid(x.sid)} /></li>)}</ul>
          </section>
        ))}
      </div>

      {/* Bilgisayar ve kağıt: tek tablo */}
      {gruplar.length ? (
        <div className={cn(KUTU, "max-md:hidden print:block! print:overflow-visible print:rounded-none print:border-x-0")}>
          <table aria-label="Sevk planı" className="w-full table-fixed border-collapse text-sm">
            <colgroup><col className="w-[12%]" /><col className="w-[25%]" /><col /><col className="w-[15%]" /><col className="w-[10%]" /><col className="w-[13%]" /></colgroup>
            <thead><tr className="text-left [&>th]:px-3.5 [&>th]:py-2"><th scope="col">Sevk günü</th><th scope="col">İstasyon</th><th scope="col">Ne gidiyor</th><th scope="col">Ekip</th><th scope="col">Montaj</th><th scope="col">Hazırlık</th></tr></thead>
            {gruplar.map((g) => (
              <tbody key={g.k}>{g.L.map((x, i) => { const h = hazirlik(x), T = cn(TD, !i && "border-t-input"); return (
                <tr key={x.sid} onClick={() => setSid(x.sid)} className="cursor-pointer hover:bg-tile print:break-inside-avoid">
                  <td className={cn(T, i > 0 && "border-t-transparent")}>{!i ? <b className={cn("block font-semibold", g.tur === "gec" && "text-late")}>{g.gun ? gunAdi(g.gun) : "Günü geçti"}</b> : null}{g.tur === "gec" ? <span className="t-kucuk">{gunAy(x.sevk!)}</span> : !i ? <span className="t-kucuk">{gunAy(g.gun!)}</span> : null}</td>
                  <td className={T}><button type="button" onClick={(e) => { e.stopPropagation(); setSid(x.sid); }} className="block min-h-0! max-w-full text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">{x.bayi}</button><span className="block t-kucuk"><span className="text-primary"><SipNo no={x.no} /></span> · {yer(x)}</span></td>
                  <td className={cn(T, "break-words")}>{x.ne || "—"}</td>
                  <td className={T}><EkipAd x={x} /></td>
                  <td className={T}>{x.randevu ? gunAy(x.randevu) : "—"}</td>
                  <td className={T}><span className={cn("block", h.uyari && "font-medium text-late")}>{h.yazi}</span><Durum x={x} /></td>
                </tr>); })}</tbody>
            ))}
          </table>
        </div>
      ) : null}

      {gunsuz.length ? (
        <details open={gunsuzAcik} className="group mt-3 rounded-lg border border-dashed border-input bg-card/40 open:border-solid open:bg-card print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-3.5 py-2.5 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy [&::-webkit-details-marker]:hidden"><span className="flex-1"><b className="block font-medium">{gunsuz.length} işin günü yok</b><span className="t-kucuk">{tamam === gunsuz.length ? "Hazır, sevk günü bekliyor" : tamam ? `${tamam} tanesi hazır, sevk günü bekliyor` : "Parçaları henüz hazır değil"}</span></span><ChevronRight className="size-4 transition-transform group-open:rotate-90" aria-hidden /></summary>
          <ul aria-label="Günü olmayan işler" className="divide-y divide-(--satir-cizgi) border-t border-border">{gunsuz.map((x) => <li key={x.sid}><Satir x={x} ac={() => setSid(x.sid)} /></li>)}</ul>
        </details>
      ) : null}
      {gitti.length ? (
        <section aria-label="Malzemesi gitmiş işler" className={cn(KUTU, "mt-3 print:hidden")}><h2 className="border-b border-border bg-tile px-3.5 py-2">Malzemesi gitti, montajda</h2><ul className="divide-y divide-(--satir-cizgi)">{gitti.map((x) => <li key={x.sid}><Satir x={x} ac={() => setSid(x.sid)} /></li>)}</ul></section>
      ) : null}

      <Dialog open={!!secili} onOpenChange={(a) => { if (!a) setSid(null); }}>
        {secili ? <Pencere key={`${secili.sid}-${secili.ekip}-${secili.sevk}-${secili.randevu}-${secili.aciklama}`} x={secili} ekipler={ekipler} yazar={yazar} onaylar={onaylar} kapat={() => setSid(null)} /> : null}
      </Dialog>
    </>
  );
}

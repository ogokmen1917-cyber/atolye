"use client";
// Takvim ızgarası: günler ve o güne düşen işler. Taşınabilir iş başka güne sürüklenir; bırakınca onay penceresi açılır.
// Sürükleme yalnız kolaylıktır: aynı değişiklik seçili günün listesindeki Tarihi Değiştir düğmesiyle de yapılır (telefon, klavye).
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GripVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TIP_IKON, TIP_KISA, TIP_RENK } from "@/components/takvim-ikon";
import { takvimTasi, type TakvimTip } from "@/lib/islem";
import { katHex } from "@/lib/satis";
import type { Olay, Tarihsiz, Tip } from "@/lib/takvim";
import { cn } from "@/lib/utils";

const TIP_AD: Record<Tip, string> = { termin: "müşteri termini", ic: "iç termini", survey: "surveyi", sevk: "sevk günü", montaj: "montaj randevusu", gorev: "görevi" };
const VERI = "application/x-atolye-olay";
type Tasinan = { tip: TakvimTip; ref: number; ad: string; gun: string | null; saat: string | null };
export type Hucre = { gun: string; disAy: boolean; bugun: boolean; secili: boolean; href: string; olaylar: Olay[] };
const uzun = (g: string) => new Date(g + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const tut = (e: React.DragEvent, t: Tasinan) => { e.dataTransfer.setData(VERI, JSON.stringify(t)); e.dataTransfer.effectAllowed = "move"; };

function Cip({ o }: { o: Olay }) {
  const Ikon = TIP_IKON[o.tip];
  const sinif = cn("flex h-[22px] min-w-0 items-center gap-1 rounded-md border-l-[3px] bg-tile pr-1.5 pl-1 text-xs whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy",
    o.gec && "bg-late-soft text-late", o.bitti && "text-muted-foreground line-through", o.tasinir && "cursor-grab active:cursor-grabbing");
  const ic = <><Ikon className={cn("size-3 shrink-0", o.gec ? "text-late" : "text-navy")} aria-hidden />{o.no && o.tip !== "gorev" ? <b className="sayi font-medium">{o.no.replace(/^SIP-/, "")}</b> : null}<span className="truncate">{o.ad}</span></>;
  const ortak = { className: sinif, style: { borderLeftColor: katHex(o.kat) }, title: `${o.no ? o.no + " " : ""}${o.ad} · ${o.alt}${o.tasinir ? " · sürükleyerek taşı" : ""}`, draggable: o.tasinir, onDragStart: o.tasinir ? (e: React.DragEvent) => tut(e, { tip: o.tip as TakvimTip, ref: o.ref, ad: `${o.no ? o.no + " " : ""}${o.ad}`, gun: o.gun, saat: o.saat }) : undefined };
  return o.href ? <Link href={o.href} {...ortak}>{ic}</Link> : <span {...ortak}>{ic}</span>;
}

/** Haftam görünümündeki iş kartı: tür, saat, sipariş, kim ve ne. Biten iş silik durur. */
function Kart({ o }: { o: Olay }) {
  const sinif = cn("block min-w-0 rounded-md border border-l-[3px] bg-card px-2 py-1.5 leading-tight outline-none focus-visible:ring-2 focus-visible:ring-navy",
    o.gec && "border-late/40 bg-late-soft", o.bitti && "opacity-60", o.tasinir && "cursor-grab active:cursor-grabbing");
  const ic = <>
    <span className="flex items-center justify-between gap-1"><span className="truncate text-xs font-semibold tracking-wide uppercase" style={{ color: TIP_RENK[o.tip] }}>{TIP_KISA[o.tip]}{o.bitti ? " ✓" : ""}</span>{o.saat ? <span className="sayi t-kucuk">{o.saat}</span> : null}</span>
    {o.no ? <span className="sayi block truncate text-xs font-medium text-primary">{o.no}</span> : null}
    <b className={cn("block text-sm font-medium [overflow-wrap:anywhere]", o.bitti && "line-through")}>{o.ad}</b>
    <span className="block truncate t-kucuk">{o.alt.replace(/^(Müşteri termini|İç termin|Survey|Sevk|Montaj|Görev)( · |$)/, "") || (o.tip === "termin" ? "Müşteri termini" : "")}{o.gec ? <span className="text-late"> · tarihi geçti</span> : null}</span>
  </>;
  const ortak = { className: sinif, style: { borderLeftColor: TIP_RENK[o.tip] }, title: `${o.no ? o.no + " " : ""}${o.ad} · ${o.alt}${o.tasinir ? " · sürükleyerek taşı" : ""}`, draggable: o.tasinir, onDragStart: o.tasinir ? (e: React.DragEvent) => tut(e, { tip: o.tip as TakvimTip, ref: o.ref, ad: `${o.no ? o.no + " " : ""}${o.ad}`, gun: o.gun, saat: o.saat }) : undefined };
  return o.href ? <Link href={o.href} {...ortak}>{ic}</Link> : <span {...ortak}>{ic}</span>;
}
const GUN_KISA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const GUN_UZUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

export function TakvimIzgara({ hucreler, hafta }: { hucreler: Hucre[]; /** Hafta görünümü: tek satır, günün bütün işleri görünür. */ hafta?: boolean }) {
  const router = useRouter();
  const [ustunde, setUstunde] = useState<string | null>(null);
  const [bekleyen, setBekleyen] = useState<(Tasinan & { hedef: string }) | null>(null);
  const [neden, setNeden] = useState("");
  const [calisiyor, baslat] = useTransition();
  const sinir = hafta ? 12 : 3;
  const birak = (e: React.DragEvent, g: string) => {
    e.preventDefault(); setUstunde(null);
    try { const t = JSON.parse(e.dataTransfer.getData(VERI)) as Tasinan; if (t.gun !== g) { setNeden(""); setBekleyen({ ...t, hedef: g }); } } catch { /* başka bir şey sürüklendi */ }
  };
  return (
    <>
      {hafta ? (
        <ol aria-label="Günler" className="grid grid-cols-7 lg:grid-cols-[repeat(6,minmax(0,1fr))_minmax(0,0.55fr)]">
          {hucreler.map((h, i) => (
            <li key={h.gun} aria-label={`${uzun(h.gun)}, ${h.olaylar.length} iş`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes(VERI)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (ustunde !== h.gun) setUstunde(h.gun); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUstunde(null); }} onDrop={(e) => birak(e, h.gun)}
              className={cn("relative flex min-w-0 flex-col border-l border-(--satir-cizgi) first:border-l-0 lg:min-h-[420px]", h.bugun && "bg-primary/5", i === 6 && !h.bugun && "bg-tile/60", h.secili && "max-lg:shadow-[inset_0_0_0_2px_var(--navy)]", ustunde === h.gun && "bg-done-soft shadow-[inset_0_0_0_2px_var(--done)]")}>
              <Link href={h.href} aria-label={`${uzun(h.gun)} gününü aç`} aria-current={h.secili ? "date" : undefined}
                className={cn("cetvel flex h-11 items-center gap-1.5 border-b border-foreground px-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy max-lg:h-16 max-lg:flex-col max-lg:justify-center max-lg:gap-0 max-lg:px-0.5 max-lg:leading-tight", h.bugun && "bg-navy bg-none text-white")}>
                <span className="truncate max-lg:text-xs"><span className="max-xl:hidden">{i === 6 ? GUN_KISA[i] : GUN_UZUN[i]}</span><span className="xl:hidden">{GUN_KISA[i]}</span></span>
                <span className="sayi text-base font-medium max-lg:text-sm">{+h.gun.slice(8)}</span>
                {h.olaylar.length ? <span className={cn("sayi ml-auto t-kucuk max-lg:ml-0", h.bugun && "text-white/75", !h.bugun && h.olaylar.some((o) => o.gec) && "text-late")}>{h.olaylar.length}</span> : null}
              </Link>
              <div className="grid content-start gap-1.5 p-1.5 max-lg:hidden">
                {h.olaylar.slice(0, sinir).map((o) => <Kart key={o.k} o={o} />)}
                {h.olaylar.length > sinir ? <Link href={h.href} className="px-1 t-kucuk hover:text-foreground">+{h.olaylar.length - sinir} daha</Link> : null}
                {!h.olaylar.length ? <span aria-hidden className="py-2 text-center t-kucuk">–</span> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : (
      <ol aria-label="Günler" className="grid grid-cols-7">
        {hucreler.map((h, i) => {
          const fazla = h.olaylar.length - sinir;
          return (
            <li key={h.gun} aria-label={`${uzun(h.gun)}, ${h.olaylar.length} iş`}
              onDragOver={(e) => { if (e.dataTransfer.types.includes(VERI)) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (ustunde !== h.gun) setUstunde(h.gun); } }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setUstunde(null); }} onDrop={(e) => birak(e, h.gun)}
              className={cn("relative min-w-0 border-t border-l border-(--satir-cizgi) p-1 first:border-l-0 md:px-1.5 [&:nth-child(7n+1)]:border-l-0", hafta ? "min-h-[300px] max-md:min-h-16" : "min-h-[112px] max-md:min-h-14",
                h.disAy && "bg-tile", i % 7 >= 5 && !h.disAy && "bg-tile/60", h.secili && "rounded-[4px] shadow-[inset_0_0_0_2px_var(--navy)]", ustunde === h.gun && "rounded-[4px] bg-done-soft shadow-[inset_0_0_0_2px_var(--done)]")}>
              <Link href={h.href} aria-label={`${uzun(h.gun)} gününü aç`} aria-current={h.secili ? "date" : undefined} className="flex h-[22px] items-center justify-between rounded-md px-0.5 outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy max-md:h-full max-md:flex-col max-md:justify-start max-md:gap-1 max-md:py-1">
                <span className={cn("sayi text-xs", h.bugun ? "grid h-[22px] min-w-[22px] place-items-center rounded-full bg-navy px-1 text-white" : h.disAy ? "text-muted-foreground" : "font-medium")}>{+h.gun.slice(8)}</span>
                {h.olaylar.length ? <span className={cn("t-kucuk md:hidden", h.olaylar.some((o) => o.gec) && "text-late")}><span className="sayi">{h.olaylar.length}</span></span> : null}
                {h.olaylar.length > sinir ? <span className="t-kucuk max-md:hidden"><span className="sayi">{h.olaylar.length}</span> iş</span> : null}
              </Link>
              <div className="grid gap-0.5 pt-0.5 max-md:hidden">
                {h.olaylar.slice(0, sinir).map((o) => <Cip key={o.k} o={o} />)}
                {fazla > 0 ? <Link href={h.href} className="px-1 t-kucuk hover:text-foreground">+{fazla} daha</Link> : null}
              </div>
            </li>
          );
        })}
      </ol>
      )}
      <Dialog open={!!bekleyen} onOpenChange={(a) => { if (!a) setBekleyen(null); }}>
        <DialogContent className="sm:max-w-md">
          {bekleyen ? (
            <form className="grid gap-4" onSubmit={(e) => {
              e.preventDefault();
              baslat(async () => {
                const r = await takvimTasi(bekleyen.tip, bekleyen.ref, { gun: bekleyen.hedef, neden, saat: bekleyen.saat ?? "", islem: crypto.randomUUID() });
                if (r.hata) { toast.error(r.hata); return; }
                toast.success(r.mesaj ?? "Kaydedildi"); setBekleyen(null); router.refresh();
              });
            }}>
              <DialogHeader>
                <DialogTitle>{bekleyen.gun ? "Tarihi Değiştir" : "Tarih Ver"}</DialogTitle>
                <DialogDescription>{bekleyen.ad}: {TIP_AD[bekleyen.tip]} {bekleyen.gun ? <><span className="whitespace-nowrap">{uzun(bekleyen.gun)}</span> gününden </> : null}<b className="font-medium whitespace-nowrap text-foreground">{uzun(bekleyen.hedef)}</b> gününe {bekleyen.gun ? "alınacak" : "yazılacak"}.</DialogDescription>
              </DialogHeader>
              {bekleyen.tip === "ic" ? (
                <div className="grid gap-1.5">
                  <label htmlFor="tasi-neden" className="text-sm font-medium">Neden Değişiyor</label>
                  <textarea id="tasi-neden" required rows={2} value={neden} onChange={(e) => setNeden(e.target.value)} className="w-full rounded-xl bg-yuz px-3 py-2 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
                </div>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" className="h-10 px-5" onClick={() => setBekleyen(null)}>Vazgeç</Button>
                <Button type="submit" disabled={calisiyor} className="h-10 px-5">{calisiyor ? "Kaydediliyor…" : "Kaydet"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Tarihi olmayan iş: masaüstünde takvimdeki bir güne sürüklenir. Yanındaki düğme aynı işi pencereyle yapar. */
export function TarihsizOge({ t, children }: { t: Tarihsiz; children?: React.ReactNode }) {
  const Ikon = TIP_IKON[t.tip];
  return (
    <li draggable={t.tasinir} onDragStart={t.tasinir ? (e) => tut(e, { tip: t.tip, ref: t.ref, ad: `${t.no} ${t.ad}`, gun: null, saat: null }) : undefined}
      className={cn("flex h-9 min-w-0 items-center gap-1.5 overflow-hidden rounded-md bg-card pr-1 pl-0.5 text-xs shadow-kabarik-kucuk", t.tasinir && "cursor-grab active:cursor-grabbing")}>
      <GripVertical className={cn("size-3.5 shrink-0 text-muted-foreground max-md:hidden", !t.tasinir && "invisible")} aria-hidden />
      <Ikon className="size-3.5 shrink-0 text-navy max-md:ml-2" aria-hidden />
      <Link href={`/siparis/${t.ref}`} draggable={false} className="flex min-w-0 flex-1 items-center gap-1.5 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy"><b className="sayi max-w-[45%] shrink-0 truncate font-medium text-primary" title={t.no}>{t.no.replace(/SIP-/g, "")}</b><span className="truncate">{t.ad}</span></Link>
      <span className="t-kucuk max-sm:hidden">{t.il}</span>
      {children}
    </li>
  );
}

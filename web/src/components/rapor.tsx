// Rapor parçaları: özet kutuları, grafikler ve döküm hücreleri. Bütün raporlar aynı parçalarla çizilir.
import Link from "next/link";
import { Boxes, CalendarDays, ChartLine, CircleCheck, Clock, Factory, Receipt, TriangleAlert, Truck, User, Wrench, type LucideIcon } from "lucide-react";
import { Etiket, Ilerleme, KatIkon } from "@/components/parca";
import { paraYaz } from "@/lib/para";
import type { Grafik, Hucre, Ozet, Sat, Sut } from "@/lib/rapor";
import { tarih } from "@/lib/satis";
import { cn } from "@/lib/utils";

const IKON: Record<Ozet["ikon"], LucideIcon> = { satis: ChartLine, para: Receipt, saat: Clock, uyari: TriangleAlert, uretim: Factory, sevk: Truck, kutu: Boxes, montaj: Wrench, kisi: User, takvim: CalendarDays, onay: CircleCheck };
const RENK = { kirmizi: "text-late", yesil: "text-done", turuncu: "text-primary" };
/** Simge kutusunun rengi: uyarı kırmızı, para yeşil, saat turuncu, gerisi antrasit. Ana Ekran'daki kutularla aynı. */
const IKON_RENK: Partial<Record<Ozet["ikon"], string>> = { uyari: "bg-late-soft text-late", para: "bg-done-soft text-done", onay: "bg-done-soft text-done", saat: "bg-warn-soft text-warn", sevk: "bg-done-soft text-done" };

export function Ozetler({ ozet }: { ozet: Ozet[] }) {
  if (!ozet.length) return null;
  return (
    <section aria-label="Özet" className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {ozet.map((o) => {
        const Ikon = IKON[o.ikon];
        return (
          <div key={o.ad} role="group" aria-label={`${o.ad}: ${o.deger}${o.birim ? ` ${o.birim}` : ""}`} className="min-w-0 rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk">
            <p className="flex items-center gap-2.5 font-medium"><span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", IKON_RENK[o.ikon] ?? "bg-navy-soft text-navy")}><Ikon className="size-[18px]" aria-hidden /></span><span className="truncate">{o.ad}</span></p>
            <p className={cn("sayi mt-2.5 text-[28px] leading-[1.15]", o.ton && RENK[o.ton])}>{o.deger}{o.birim ? <span className="ml-1 font-sans text-sm tracking-normal text-muted-foreground">{o.birim}</span> : null}</p>
            {o.alt ? <p className="mt-0.5 truncate t-kucuk" title={o.alt}>{o.alt}</p> : null}
          </div>
        );
      })}
    </section>
  );
}

function Kutu({ ad, yan, children }: { ad: string; yan?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={ad} className="min-w-0 break-inside-avoid rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk">
      <h2 className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">{ad}<span className="ml-auto flex flex-wrap gap-x-3 t-kucuk font-normal">{yan}</span></h2>
      {children}
    </section>
  );
}

function Sutunlu({ g }: { g: Extract<Grafik, { tip: "sutun" }> }) {
  const toplam = g.etiket.map((_, i) => g.seri.reduce((a, s) => a + s.v[i], 0)), enCok = Math.max(1, ...toplam);
  const kolon = { gridTemplateColumns: `repeat(${g.etiket.length}, minmax(0, 1fr))` };
  return (
    <Kutu ad={g.ad} yan={g.seri.length > 1 ? g.seri.map((s) => <span key={s.ad} className="inline-flex items-center gap-1"><i aria-hidden className="size-2.5 rounded-[3px]" style={{ background: s.renk }} />{s.ad}</span>) : null}>
      {toplam.some((t) => t > 0) ? (
        <>
          {/* Sütunlar süs değildir: değerler ekran okuyucuya tablo olarak okunur. */}
          <table className="sr-only"><caption>{g.ad}</caption><tbody>{g.etiket.map((e, i) => <tr key={e + i}><th scope="row">{e}</th><td>{toplam[i]}</td></tr>)}</tbody></table>
          <div aria-hidden className="grid h-[150px] items-end gap-2 border-b border-input px-1" style={kolon}>
            {g.etiket.map((e, i) => (
              <div key={e + i} className="flex h-full min-w-0 flex-col justify-end gap-px">
                <span className="sayi mb-0.5 text-center text-xs font-medium">{toplam[i] || ""}</span>
                {[...g.seri].reverse().map((s) => (s.v[i] ? <i key={s.ad} className="block rounded-[3px]" style={{ height: `${Math.max(4, (s.v[i] / enCok) * 124)}px`, background: s.renk }} /> : null))}
              </div>
            ))}
          </div>
          <div aria-hidden className="grid gap-2 px-1 pt-1 text-center t-kucuk" style={kolon}>{g.etiket.map((e, i) => <span key={e + i} className="truncate">{e}</span>)}</div>
        </>
      ) : <p className="py-10 text-center t-yan">Bu dönemde kayıt yok.</p>}
    </Kutu>
  );
}

function Yatay({ g }: { g: Extract<Grafik, { tip: "yatay" }> }) {
  const enCok = Math.max(1, ...g.satir.map((s) => s.v));
  return (
    <Kutu ad={g.ad} yan={g.yan}>
      {g.satir.length ? (
        <ul className="grid gap-0.5">
          {g.satir.map((s) => {
            const ic = (
              <>
                <span className="truncate text-sm">{s.ad}</span>
                <span aria-hidden className="h-2 overflow-hidden rounded-full bg-tile"><i className="block h-full rounded-full bg-[var(--kat-kurumsal)]" style={{ width: `${Math.max(s.v ? 3 : 0, (s.v / enCok) * 100)}%` }} /></span>
                <b className="sayi text-right text-sm font-medium">{Number.isInteger(s.v) ? s.v : ""}</b>
                {s.yan ? <span className="sayi text-right t-kucuk whitespace-nowrap">{s.yan}</span> : <span />}
              </>
            );
            const sinif = "grid min-h-7 grid-cols-[minmax(88px,132px)_minmax(40px,1fr)_auto_minmax(0,auto)] items-center gap-2.5 rounded-lg px-1";
            return <li key={s.ad}>{s.href ? <Link href={s.href} className={cn(sinif, "outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy")}>{ic}</Link> : <span className={sinif}>{ic}</span>}</li>;
          })}
        </ul>
      ) : <p className="py-6 text-center t-yan">Kayıt yok.</p>}
    </Kutu>
  );
}

export function Grafikler({ grafik }: { grafik: Grafik[] }) {
  if (!grafik.length) return null;
  return (
    <div className={cn("mb-3 grid gap-3", grafik.length > 1 && (grafik[0].tip === "sutun" ? "lg:grid-cols-[minmax(0,1fr)_380px]" : "lg:grid-cols-2"))}>
      {grafik.map((g) => (g.tip === "sutun" ? <Sutunlu key={g.ad} g={g} /> : <Yatay key={g.ad} g={g} />))}
    </div>
  );
}

const sayiYaz = (v: number) => v.toLocaleString("tr-TR", { maximumFractionDigits: 3 });
/** Doluluk hücresi: yüzde varsa renkli (yeşil, sarı, kırmızı), yoksa adım sayısı. */
function Isi({ v }: { v: { yuzde: number | null; n: number } }) {
  if (v.yuzde == null) return v.n ? <span className="sayi">{v.n}</span> : <span className="text-muted-foreground">—</span>;
  const s = v.yuzde > 100 ? "bg-late-soft text-late" : v.yuzde >= 80 ? "bg-warn-soft text-warn" : "bg-done-soft text-done";
  return <span title={`${v.n} adım`} className={cn("sayi inline-grid h-6 min-w-12 place-items-center rounded-md px-1.5 text-xs font-medium", s)}>%{v.yuzde}</span>;
}

/** Bir döküm hücresini türüne göre çizer. İlk metin sütununda kategori ikonu ve küçük alt satır durur. */
export function hucreCiz(s: Sut, x: Sat, ilkMetin: boolean, toplam = false): React.ReactNode {
  const v: Hucre = x.h[s.k] ?? null;
  if (v == null) return toplam ? null : <span className="text-muted-foreground">—</span>;
  if (typeof v === "object") {
    if ("ton" in v) return <Etiket ton={v.ton}>{v.ad}</Etiket>;
    if ("a" in v) return <Ilerleme hazir={v.a} toplam={v.b} />;
    return <Isi v={v} />;
  }
  if (s.tip === "para") return typeof v === "number" ? paraYaz(BigInt(Math.round(v))).replace(" ₺", "") : v;
  if (s.tip === "tarih") return <span className="sayi text-sm">{tarih(String(v)) ?? "—"}</span>;
  if (s.tip === "sayi") return typeof v === "number" ? <span className={cn(s.k === "geciken" && v > 0 && "text-late", (s.k === "geciken" || s.k === "kalan" || s.k === "depoda" || s.k === "suresiz") && v === 0 && "text-muted-foreground")}>{sayiYaz(v)}</span> : v;
  if (s.tip === "sip") return v;
  if (!ilkMetin) return <span className="block truncate text-sm" title={String(v)}>{v}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      {x.kat !== undefined && !toplam ? <KatIkon kat={x.kat} kucuk /> : null}
      <span className="min-w-0 truncate font-medium" title={String(v)}>{v}{x.alt && !toplam ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">{x.alt}</span> : null}</span>
    </span>
  );
}

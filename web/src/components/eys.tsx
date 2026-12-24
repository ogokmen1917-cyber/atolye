// Yeni düzenin ortak parçaları: sekmeler, tıklanan liste, göz simgeleri ve sağ kart. İnsan Kaynakları, Saha Dosyaları ve Makineler kullanır.
import Link from "next/link";
import { Check, Clock, FileText, Upload } from "lucide-react";
import { KART } from "@/components/ik";
import { ASAMA_AD, type Goz } from "@/lib/eys";
import { cn } from "@/lib/utils";

export function Sekmeler({ ad, L }: { ad: string; L: { href: string; ad: string; secili: boolean; sayi?: number }[] }) {
  return <nav aria-label={ad} className="anahtar">{L.map((s) => <Link key={s.href + s.ad} href={s.href} scroll={false} aria-current={s.secili ? "true" : undefined} className="anahtar-oge">{s.ad}{s.sayi != null ? <span className="sayi text-xs">{s.sayi}</span> : null}</Link>)}</nav>;
}
export function DenetimSekme({ acik }: { acik: string }) {
  return <div className="mb-3"><Sekmeler ad="Denetim" L={[["", "Tümü"], ["9001", "ISO 9001"], ["14001", "ISO 14001"], ["45001", "ISO 45001"], ["15085", "EN 15085-2"]].map(([k, a]) => ({ href: k ? `/ik/denetim?s=${k}` : "/ik/denetim", ad: a, secili: acik === k })).concat({ href: "/ik/plan", ad: "Yıllık Plan", secili: acik === "plan" })} /></div>;
}

const GOZ: Record<Exclude<Goz, "yok">, [typeof Check, string, string]> = { tamam: [Check, "bg-done-soft text-done", "tamam"], kismi: [Clock, "bg-warn-soft text-warn", "eksik bilgi var ya da süresi yaklaşıyor"], eksik: [Upload, "bg-late-soft text-late", "eksik"] };
/** Tablodaki küçük durum gözü. Renk tek başına anlam taşımaz: simgesi ve okunur adı da vardır. */
export function GozSimge({ g, ad, secili }: { g: Goz; ad: string; secili?: boolean }) {
  if (g === "yok") return <span className="grid size-7 place-items-center text-muted-foreground" role="img" aria-label={`${ad}: gerekmez`}>–</span>;
  const [I, r, t] = GOZ[g];
  return <span role="img" aria-label={`${ad}: ${t}`} title={`${ad}: ${t}`} className={cn("grid size-7 place-items-center rounded-lg", r, secili && "ring-2 ring-foreground")}><I className="size-[15px]" aria-hidden /></span>;
}
export function GozAciklama() {
  return <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 t-kucuk">{([["tamam", "Tamam"], ["kismi", "Eksik Bilgi ya da Yaklaşıyor"], ["eksik", "Eksik"]] as const).map(([g, a]) => <span key={g} className="flex items-center gap-1.5"><GozSimge g={g} ad={a} />{a}</span>)}<span>– Gerekmez</span></p>;
}

export type Kolon<T> = { k: string; ad: React.ReactNode; en: string; orta?: boolean; sag?: boolean; cizgi?: boolean; hucre: (x: T) => React.ReactNode };
/** Satırın tamamı sağdaki kartı açar. Hücredeki bağlantı ve düğmeler `relative z-10` ile üstte kalır. */
export function Dizi<T>({ ad, kolon, satir, anahtar, href, secili, enAz = 720, ust, bos }: { ad: string; kolon: Kolon<T>[]; satir: T[]; anahtar: (x: T) => string | number; href: (x: T) => { yol: string; ad: string }; secili?: string | number | null; enAz?: number; ust?: React.ReactNode; bos: React.ReactNode }) {
  const izgara = { gridTemplateColumns: kolon.map((s) => s.en).join(" ") }, h = (s: Kolon<T>) => cn("min-w-0", s.orta && "flex justify-center text-center", s.sag && "text-right", s.cizgi && "border-l border-border");
  return (
    <div className="overflow-x-auto"><div role="table" aria-label={ad} className="text-sm" style={{ minWidth: enAz }}>
      {ust ? <div aria-hidden className="grid items-end px-3 pt-1 t-kucuk" style={izgara}>{ust}</div> : null}
      <div role="row" className="grid items-end border-b border-border px-3 pt-1 pb-2 t-kucuk" style={izgara}>{kolon.map((s) => <span key={s.k} role="columnheader" className={cn(h(s), "px-1.5")}>{s.ad}</span>)}</div>
      {satir.map((x) => { const l = href(x), sec = anahtar(x) === secili; return (
        <div role="row" key={anahtar(x)} className={cn("relative grid min-h-[43px] items-center border-b border-border px-3 last:border-b-0", sec ? "bg-satir-secili" : "hover:bg-tile")} style={izgara}>
          <Link href={l.yol} scroll={false} aria-label={l.ad} aria-current={sec ? "true" : undefined} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" />
          {kolon.map((s) => <span role="cell" key={s.k} className={cn(h(s), "self-stretch px-1.5 py-1.5 flex items-center", s.sag && "justify-end", !s.orta && "[&>*]:min-w-0")}>{s.hucre(x)}</span>)}
        </div>); })}
      {!satir.length ? <div className="px-5 py-10 text-center t-yan">{bos}</div> : null}
    </div></div>
  );
}
/** Liste solda, seçilen kart sağda. Telefonda seçilen kart listenin üstüne çıkar. */
export function Ikili({ sol, sag, secildi, genis }: { sol: React.ReactNode; sag: React.ReactNode; secildi?: boolean; genis?: boolean }) {
  return <div className={cn("grid items-start gap-3", sag && (genis ? "lg:grid-cols-[minmax(0,1fr)_300px]" : "lg:grid-cols-[minmax(0,1fr)_330px]"))}><section className={cn(KART, "min-w-0")}>{sol}</section>{sag ? <aside className={cn(KART, "min-w-0 lg:sticky lg:top-3", secildi && "max-lg:order-first")}>{sag}</aside> : null}</div>;
}
export function ListeBasi({ children, sag }: { children: React.ReactNode; sag?: React.ReactNode }) { return <header className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 pb-1">{children}{sag ? <span className="flex flex-wrap items-center gap-2">{sag}</span> : null}</header>; }
export function Bolum({ baslik, sag, children }: { baslik: string; sag?: React.ReactNode; children: React.ReactNode }) {
  return <section className="border-t border-border p-4 first:border-t-0"><div className="mb-1.5 flex min-h-7 items-center justify-between gap-2"><h3 className="text-base font-semibold">{baslik}</h3>{sag}</div>{children}</section>;
}
export function SatirCizgi({ sol, sag, alt }: { sol: React.ReactNode; sag?: React.ReactNode; alt?: React.ReactNode }) {
  return <li className="flex min-h-10 items-center justify-between gap-3 border-b border-border py-1.5 text-sm last:border-b-0"><span className="min-w-0"><span className="block leading-snug">{sol}</span>{alt ? <span className="block t-kucuk">{alt}</span> : null}</span>{sag != null ? <span className="shrink-0 text-right">{sag}</span> : null}</li>;
}
export function BelgeAdi({ children }: { children: React.ReactNode }) { return <span className="inline-flex min-w-0 items-center gap-2"><FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0">{children}</span></span>; }
export function Adimlar({ n }: { n: number }) {
  return <span className="flex items-center gap-2"><span aria-hidden className="flex gap-[3px]">{[1, 2, 3, 4].map((i) => <i key={i} className={cn("h-1 w-[17px] rounded-full", i <= n ? (n === 4 ? "bg-done" : "bg-muted-foreground") : "bg-cubuk")} />)}</span><span className="t-kucuk">{ASAMA_AD[n]}</span></span>;
}
export function Seviye({ n }: { n: number }) { return <span aria-hidden className="inline-flex gap-1">{[1, 2, 3].map((i) => <i key={i} className={cn("size-2 rounded-full", i <= n ? "bg-foreground" : "ring-1 ring-muted-foreground ring-inset")} />)}</span>; }
export const DUGME = "inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-50 [&_svg]:size-4";
export const KOYU = cn(DUGME, "bg-navy text-white hover:bg-navy/85"), ACIK = cn(DUGME, "bg-card ring-1 ring-border ring-inset hover:bg-tile");
/** Üst menüdeki küçük düğmeler. */
export const UST = "h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]";

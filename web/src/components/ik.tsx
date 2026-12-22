// İnsan Kaynakları ve SEÇ-G ekranlarının ortak parçaları.
import { Suspense } from "react";
import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import { GorevTik } from "@/components/ik-dugme";
import { gunAz, ggaayyyy, type BelgeDurum, type Gorev } from "@/lib/ik";
import { cn } from "@/lib/utils";

export const KART = "rounded-2xl bg-card shadow-kabarik-kucuk";
export type Ton = "done" | "warn" | "late" | "yan";
export const YAZI: Record<Ton, string> = { done: "text-done", warn: "text-warn", late: "text-late", yan: "text-muted-foreground" };
const DOLGU: Record<Ton, string> = { done: "bg-done", warn: "bg-[#E0B640]", late: "bg-late", yan: "bg-[#8A8378]" };
/** Takvimde ve çubuklarda aynı renk aynı anlamı taşır. */
export const RENK = { calisma: "#8A8378", mesai: "#C27A3E", izin: "#9DB0BF", rapor: "#C9C1B4" };

export function Bekleme({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>{children}</Suspense>;
}
const ZEMIN = ["bg-[#D8B98F]/30", "bg-[#C9B96A]/25", "bg-[#8C97AD]/25", "bg-[#D99E7B]/25"];
export function BasHarf({ ad, boy = 30 }: { ad: string; boy?: number }) {
  const p = ad.trim().split(/\s+/);
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full font-semibold text-foreground/80", ZEMIN[[...ad].reduce((t, c) => t + c.charCodeAt(0), 0) % 4])} style={{ width: boy, height: boy, fontSize: Math.round(boy * 0.36) }}>{(p[0][0] + (p.length > 1 ? p[p.length - 1][0] : "")).toLocaleUpperCase("tr")}</span>;
}
export function KisiAdi({ ad, alt, boy }: { ad: string; alt?: string | null; boy?: number }) {
  return <span className="flex min-w-0 items-center gap-2.5"><BasHarf ad={ad} boy={boy} /><span className="min-w-0"><span className="block truncate font-medium leading-snug">{ad}</span>{alt ? <span className="block truncate t-kucuk">{alt}</span> : null}</span></span>;
}
export function Durum({ ton, children, sayi }: { ton: Ton; children: React.ReactNode; sayi?: boolean }) {
  const I = ton === "done" ? CircleCheck : ton === "warn" ? Clock : ton === "late" ? CircleAlert : null;
  return <span className={cn("inline-flex items-center gap-1.5 text-sm whitespace-nowrap", YAZI[ton], sayi && "sayi")}>{I ? <I className="size-4 shrink-0" aria-hidden /> : null}{children}</span>;
}
export function Cubuk({ dolu, toplam, ton, renk, className }: { dolu: number; toplam: number; ton?: Ton; renk?: string; className?: string }) {
  return <span aria-hidden className={cn("block h-[7px] overflow-hidden rounded-full bg-cubuk", className)}><i className={cn("block h-full rounded-full", ton && DOLGU[ton])} style={{ width: `${toplam ? Math.min(100, (dolu / toplam) * 100) : 0}%`, background: renk }} /></span>;
}
export function BelgeDurumu({ x }: { x: BelgeDurum }) {
  if (x.durum === "yok") return <Durum ton="yan">Yok</Durum>;
  if (x.durum === "eksik") return <Durum ton="late">{x.belge ? "Bitiş Yok" : "Eksik"}</Durum>;
  if (x.belge?.bitis) return <Durum ton={x.durum === "bitti" ? "late" : x.durum === "yakin" ? "warn" : "done"} sayi>{ggaayyyy(x.belge.bitis)}</Durum>;
  return <Durum ton="done">Tamam</Durum>;
}
/** Son güne kalan zaman; geciken kırmızı, bir hafta içindeki hardal. */
export function SonGun({ gun, bugun }: { gun: string; bugun: string }) {
  const n = gunAz(bugun, gun);
  return <span className={cn("shrink-0 text-right text-sm leading-tight", n < 0 ? "text-late" : n <= 7 ? "text-warn" : "text-muted-foreground")}><span className="sayi block">{ggaayyyy(gun)}</span><span className="block text-xs">{n < 0 ? `${-n} gün gecikti` : n === 0 ? "Bugün" : `${n} gün kaldı`}</span></span>;
}
export function GorevSatir({ g, bugun, kisi }: { g: Gorev; bugun: string; kisi?: string }) {
  const alt = [kisi, g.konu, g.sorumlu, g.kanit].filter(Boolean).join(" · ");
  return (
    <li className="flex items-center gap-2 border-t border-border py-2 pr-4 pl-2 first:border-t-0">
      <GorevTik id={g.id} yapildi={!!g.yapildi_at} ad={g.ad} />
      <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{g.ad}</span>{alt ? <span className="block t-kucuk">{alt}</span> : null}</span>
      {g.yapildi_at ? <Durum ton="done" sayi>{ggaayyyy(g.yapildi_at)}</Durum> : <SonGun gun={g.son_gun} bugun={bugun} />}
    </li>
  );
}
export function KartBasi({ baslik, sag, children }: { baslik: React.ReactNode; sag?: React.ReactNode; children?: React.ReactNode }) {
  return <header className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-4 py-2.5"><h2 className="t-bolum">{baslik}</h2>{children}{sag ? <span className="ml-auto t-yan">{sag}</span> : null}</header>;
}
export function Bilgi({ L }: { L: [string, React.ReactNode][] }) {
  return <dl className="grid gap-3 text-sm">{L.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="text-right">{v || <span className="text-muted-foreground">Yok</span>}</dd></div>)}</dl>;
}

// Parça sayfası: bütün ekranlar bu parçalardan kurulur. Yeni bir görünüm gerekiyorsa önce buraya eklenir.
import Link from "next/link";
import { Search, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Sayfa başlığı. Arama her ekranda aynı yerdedir ve /ara sayfasına gider. */
export function SayfaBasi({ baslik, alt, children }: { baslik: string; alt?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[32px] leading-tight font-semibold tracking-tight md:text-[40px]">{baslik}</h1>
        {alt ? <p className="text-sm text-muted-foreground">{alt}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 max-md:w-full">
        <Arama className="md:w-80" />
        {children}
      </div>
    </header>
  );
}

export function Arama({ ilk, buyuk, className }: { ilk?: string; buyuk?: boolean; className?: string }) {
  return (
    <form action="/ara" role="search" className={cn("relative max-md:flex-1", className)}>
      <span aria-hidden className={cn("pointer-events-none absolute top-1/2 left-1.5 grid -translate-y-1/2 place-items-center rounded-full bg-done text-white", buyuk ? "size-11" : "size-9")}>
        <Search className="size-[18px]" />
      </span>
      <input name="q" defaultValue={ilk} required aria-label="Sipariş, istasyon ya da il ara" placeholder="Sipariş no, istasyon ya da il"
        className={cn("w-full rounded-full border border-done bg-card pr-4 outline-none placeholder:text-muted-foreground focus-visible:ring-3 focus-visible:ring-done/30", buyuk ? "h-14 pl-16 text-lg" : "h-[46px] pl-[52px] text-sm")} />
    </form>
  );
}

const DUGME = {
  ana: "bg-primary text-white hover:bg-primary/90",
  yesil: "bg-done text-white hover:bg-done/90",
  cerceve: "bg-card ring-1 ring-border ring-inset hover:bg-row",
  secili: "bg-ink text-white",
};
/** Ekranda tek "ana" (turuncu) düğme olur. */
export function Dugme({ href, tur = "cerceve", ikon: Ikon, children, className }: { href: string; tur?: keyof typeof DUGME; ikon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} aria-current={tur === "secili" ? "true" : undefined}
      className={cn("inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-medium whitespace-nowrap", DUGME[tur], className)}>
      {Ikon ? <Ikon className="size-[18px]" aria-hidden /> : null}
      {children}
    </Link>
  );
}

/** Yan yana seçenekler (sırala, grupla, süz). Seçili olan siyah. */
export function Secim({ etiket, secenek }: { etiket: string; secenek: { href: string; ad: string; secili: boolean }[] }) {
  return (
    <div role="group" aria-label={etiket} className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
      <span className="text-[13px] text-muted-foreground">{etiket}</span>
      <div className="flex max-w-full min-w-0 overflow-x-auto rounded-xl bg-card ring-1 ring-border ring-inset [scrollbar-width:none]">
        {secenek.map((s) => (
          <Link key={s.href} href={s.href} aria-current={s.secili ? "true" : undefined}
            className={cn("flex h-10 shrink-0 items-center px-4 text-sm font-medium whitespace-nowrap", s.secili ? "rounded-xl bg-ink text-white" : "hover:bg-row")}>
            {s.ad}
          </Link>
        ))}
      </div>
    </div>
  );
}

export type Ton = "mavi" | "yesil" | "sari" | "lila" | "turuncu" | "kirmizi" | "gri";
const TON: Record<Ton, [string, string]> = {
  mavi: ["bg-[#E4E7F0] text-[#3B4A6B]", "bg-[#5B74B8]"],
  yesil: ["bg-done-soft text-[#1F6B45]", "bg-done"],
  sari: ["bg-[#F4E6B8] text-[#7A5A0A]", "bg-[#C7961C]"],
  lila: ["bg-[#E6DFF5] text-[#55418F]", "bg-[#8E7CC3]"],
  turuncu: ["bg-[#FFE3D6] text-[#B8380B]", "bg-primary"],
  kirmizi: ["bg-[#F6DAD4] text-[#9A1F15]", "bg-late"],
  gri: ["bg-background text-muted-foreground", "bg-[#8A8C84]"],
};
/** Durum etiketi. Her rengin tek anlamı vardır: yeşil yürüyor, turuncu senden bekliyor, kırmızı gecikti ya da eksik. */
export function Etiket({ ton, children }: { ton: Ton; children: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium whitespace-nowrap", TON[ton][0])}>
      <i aria-hidden className={cn("size-[7px] rounded-full", TON[ton][1])} />
      {children}
    </span>
  );
}

const YUVARLAK = { yesil: "bg-done-soft text-done", turuncu: "bg-[#FFE3D6] text-[#C2410C]", duz: "bg-card text-foreground ring-1 ring-border ring-inset" };
/** Yuvarlak ikon. Satırın tek işlemini ya da kutunun konusunu gösterir. */
export function Yuvarlak({ ikon: Ikon, ton = "duz", className }: { ikon: LucideIcon; ton?: keyof typeof YUVARLAK; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-[38px] shrink-0 place-items-center rounded-full", YUVARLAK[ton], className)}>
      <Ikon className="size-[19px]" />
    </span>
  );
}

/** Grup başlığı: renk, ad, sayı ve varsa "tümünü gör" bağlantısı. Altına satırlar gelir. */
export function Grup({ renk, ad, sayi, hepsi, children }: { renk: string; ad: string; sayi: string; hepsi?: { href: string; ad: string }; children: React.ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <header className="mb-2 flex items-center gap-2.5">
        <i aria-hidden className="size-3 rounded-[4px]" style={{ background: renk }} />
        <h2 className="text-base font-semibold">{ad}</h2>
        <span className="text-sm text-muted-foreground">{sayi}</span>
        {hepsi ? <Link href={hepsi.href} className="ml-auto text-[13px] font-medium text-done hover:underline">{hepsi.ad} ›</Link> : null}
      </header>
      {children}
    </section>
  );
}

/** Hazır parça çizgisi: ince çizgi, dolan kısmı yeşil. */
export function Ilerleme({ hazir, toplam }: { hazir: number; toplam: number }) {
  if (!toplam) return <span className="text-[12.5px] text-muted-foreground">Parça yok</span>;
  return (
    <span className="flex items-center gap-2 text-sm whitespace-nowrap">
      <span aria-hidden className="relative h-px w-[90px] bg-foreground/35">
        <i className="absolute -top-0.5 left-0 h-[5px] bg-done" style={{ width: `${Math.max(2, Math.round((hazir / toplam) * 100))}%` }} />
      </span>
      {hazir} / {toplam}
    </span>
  );
}

/** Özet kutusu: yalnız özet ekranlarında, en çok dört tane. */
export function OzetKutu({ sayi, ad, ikon, ton = "yesil", href }: { sayi: number | string; ad: string; ikon: LucideIcon; ton?: "yesil" | "turuncu" | "duz"; href?: string }) {
  const ic = (
    <>
      <Yuvarlak ikon={ikon} ton={ton} />
      <span>
        <b className={cn("block text-[30px] leading-none font-semibold tabular-nums", ton === "turuncu" && "text-primary")}>{sayi}</b>
        <span className="text-[13px] text-muted-foreground">{ad}</span>
      </span>
    </>
  );
  const sinif = "flex items-center gap-3 rounded-2xl bg-row px-4 py-3.5";
  return href ? <Link href={href} className={cn(sinif, "hover:ring-1 hover:ring-border")}>{ic}</Link> : <div className={sinif}>{ic}</div>;
}

/** Liste boşsa ne yapılacağını söyler. */
export function BosDurum({ baslik, children }: { baslik: string; children?: React.ReactNode }) {
  return (
    <p className="rounded-2xl border-2 border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
      <b className="block font-medium text-foreground">{baslik}</b>
      {children}
    </p>
  );
}

/** Yan sütundaki bilgi kutusu. */
export function Kutu({ baslik, alt, children }: { baslik: string; alt?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[20px] border bg-card px-[18px] py-4">
      <h2 className="text-[15px] font-semibold">{baslik}</h2>
      {alt ? <p className="mb-2 text-[12.5px] text-muted-foreground">{alt}</p> : <div className="mb-2" />}
      {children}
    </section>
  );
}

/** Uzun listelerde sayfa geçişi. Bir ekranda en çok `boy` satır görünür. */
export function Sayfalama({ sayfa, toplam, boy, git }: { sayfa: number; toplam: number; boy: number; git: (sayfa: number) => string }) {
  if (toplam <= boy) return null;
  return (
    <nav aria-label="Sayfalar" className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>{(sayfa - 1) * boy + 1}–{Math.min(sayfa * boy, toplam)} / {toplam}</span>
      <span className="flex gap-2">
        {sayfa > 1 ? <Dugme href={git(sayfa - 1)}>Önceki</Dugme> : null}
        {sayfa * boy < toplam ? <Dugme href={git(sayfa + 1)}>Sonraki</Dugme> : null}
      </span>
    </nav>
  );
}

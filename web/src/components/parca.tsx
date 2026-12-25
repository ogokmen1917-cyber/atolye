// Parça sayfası: bütün ekranlar bu parçalardan kurulur. Yeni bir görünüm gerekiyorsa önce buraya eklenir.
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Fuel, Package, Plug, Search, Store, X, type LucideIcon, BadgeCheck, ClipboardList, Clock, Hammer, Receipt, Truck, Users, CircleCheck, Ban, Box, Wrench } from "lucide-react";
import { katRenk } from "@/lib/satis";
import { cn } from "@/lib/utils";

/** Sayfa başlığı. Arama üst bardadır; buraya yalnız sayfanın kendi düğmeleri gelir. */
import { ModulIzi } from "@/components/modul-izi";
export function SayfaBasi({ baslik, alt, cetvel, children }: { baslik: React.ReactNode; alt?: React.ReactNode; /** Bandın altına cetvel çizgisi: yalnız Plan Tahtası ve Takvim. */ cetvel?: boolean; children?: React.ReactNode }) {
  return (
    <header className={cn("mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 rounded-t-lg border border-b-foreground bg-card px-4 py-3", cetvel && "cetvel")}>
      <div className="min-w-0">
        <ModulIzi />
        <h1 className="t-sayfa">{baslik}</h1>
        {alt ? <p className="mt-0.5 t-yan">{alt}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2 max-md:w-full">
        {children}
      </div>
    </header>
  );
}

export function Arama({ ilk, buyuk, className }: { ilk?: string; buyuk?: boolean; className?: string }) {
  return (
    <form action="/ara" role="search" className={cn("relative max-md:flex-1", className)}>
      <span aria-hidden className={cn("pointer-events-none absolute top-1/2 left-1.5 grid -translate-y-1/2 place-items-center rounded-full bg-navy text-white", buyuk ? "size-11" : "size-9")}>
        <Search className="size-[18px]" />
      </span>
      <input name="q" defaultValue={ilk} required aria-label="Sipariş, istasyon ya da il ara" placeholder="Sipariş no, istasyon ya da il"
        className={cn("w-full rounded-full bg-yuz pr-4 shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy", buyuk ? "h-14 pl-16 text-base" : "h-[46px] pl-[52px] text-sm")} />
    </form>
  );
}

const DUGME = {
  ana: "bg-primary text-white hover:bg-primary/90",
  yesil: "bg-done text-white hover:bg-done/90",
  cerceve: "bg-card text-foreground ring-1 ring-border ring-inset hover:bg-tile",
  secili: "bg-navy text-white",
};
/** Ekranda tek "ana" (turuncu) düğme olur. */
export function Dugme({ href, tur = "cerceve", ikon: Ikon, children, className }: { href: string; tur?: keyof typeof DUGME; ikon?: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} aria-current={tur === "secili" ? "true" : undefined}
      className={cn("inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[9px] px-3.5 text-sm font-medium whitespace-nowrap", DUGME[tur], className)}>
      {Ikon ? <Ikon className="size-[18px]" aria-hidden /> : null}
      {children}
    </Link>
  );
}

/**
 * Araç çubuğu düğmesi: basınca seçenekleri açılır. Aynı çubuktaki düğmelerden yalnız biri açık kalır.
 * Sık değişmeyen seçimler (sıra, grup, süzgeç) burada durur; ekranda yer tutmaz.
 */
export function Acilir({ ikon: Ikon, etiket, deger, sayi, genis, children }: { ikon: LucideIcon; etiket: string; deger?: string; sayi?: number; genis?: boolean; children: React.ReactNode }) {
  return (
    <details name="arac" className="group relative">
      <summary className={cn("flex h-9 cursor-pointer list-none items-center gap-1.5 rounded-md bg-yuz px-3 text-sm font-medium whitespace-nowrap text-muted-foreground shadow-kabarik-kucuk outline-none focus-visible:ring-2 focus-visible:ring-navy group-open:shadow-gomuk [&::-webkit-details-marker]:hidden", sayi ? "bg-navy-soft text-foreground" : null)}>
        <Ikon className="size-4 text-navy" aria-hidden />{etiket}
        {deger ? <span className="text-foreground">{deger}</span> : null}
        {sayi ? <span className="sayi grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-xs text-white">{sayi}</span> : <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden />}
      </summary>
      <div className={cn("absolute top-11 right-0 z-30 grid gap-0.5 rounded-2xl bg-card p-1.5 shadow-kabarik max-sm:left-0", genis ? "w-80 gap-3 p-4 max-sm:w-[min(20rem,calc(100vw-2rem))]" : "w-56")}>{children}</div>
    </details>
  );
}
/** Açılır listedeki tek seçenek. */
export function AcilirSecenek({ href, secili, children }: { href: string; secili: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={secili ? "true" : undefined} className={cn("flex h-9 items-center rounded-xl px-3 text-sm font-medium hover:bg-yuz", secili && "bg-navy-soft text-foreground")}>{children}</Link>;
}
/** Süzgeç penceresinde bir başlık altında yan yana seçenekler. */
export function SuzgecGrubu({ ad, secenek }: { ad: string; secenek: { href: string; ad: string; secili: boolean }[] }) {
  return (
    <div role="group" aria-label={ad}>
      <p className="mb-1.5 t-etiket">{ad}</p>
      <div className="flex flex-wrap gap-1.5">
        {secenek.map((s) => <Link key={s.href + s.ad} href={s.href} aria-current={s.secili ? "true" : undefined} className={cn("flex h-8 items-center rounded-md bg-yuz px-3 text-sm text-muted-foreground shadow-gomuk", s.secili && "bg-navy text-white shadow-none")}>{s.ad}</Link>)}
      </div>
    </div>
  );
}
/** Açık bir süzgeci gösterir; çarpı o süzgeci kaldırır. */
export function SuzgecEtiketi({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="flex h-8 items-center gap-1.5 rounded-md bg-navy-soft pr-2 pl-3 text-sm text-foreground hover:bg-navy-soft/80"><span>{children}</span><X className="size-3.5" aria-label="Süzgeci kaldır" /></Link>;
}

/** Yan yana seçenekler (sırala, grupla, süz). Seçili olan lacivert. */
export function Secim({ etiket, secenek }: { etiket: string; secenek: { href: string; ad: string; secili: boolean }[] }) {
  return (
    <div role="group" aria-label={etiket} className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
      <span className="t-yan">{etiket}</span>
      <div className="anahtar">
        {secenek.map((s) => (
          <Link key={s.href} href={s.href} aria-current={s.secili ? "true" : undefined} className="anahtar-oge">
            {s.ad}
          </Link>
        ))}
      </div>
    </div>
  );
}

type Ciz = (c: string) => React.ReactNode;
const DURUM_IKON: [string, Ciz][] = [["gecik", (c) => <Clock className={c} aria-hidden />], ["ekip", (c) => <Users className={c} aria-hidden />], ["kargo", (c) => <Package className={c} aria-hidden />], ["hakediş", (c) => <Receipt className={c} aria-hidden />], ["fatura", (c) => <Receipt className={c} aria-hidden />], ["ödendi", (c) => <CircleCheck className={c} aria-hidden />], ["survey", (c) => <ClipboardList className={c} aria-hidden />], ["onay", (c) => <BadgeCheck className={c} aria-hidden />], ["üretim", (c) => <Hammer className={c} aria-hidden />], ["sevk", (c) => <Truck className={c} aria-hidden />], ["yük", (c) => <Truck className={c} aria-hidden />], ["gitti", (c) => <Truck className={c} aria-hidden />], ["montaj", (c) => <Wrench className={c} aria-hidden />], ["sahada", (c) => <Wrench className={c} aria-hidden />], ["stok", (c) => <Box className={c} aria-hidden />], ["hazır", (c) => <CircleCheck className={c} aria-hidden />], ["tamam", (c) => <CircleCheck className={c} aria-hidden />], ["bitti", (c) => <CircleCheck className={c} aria-hidden />], ["iptal", (c) => <Ban className={c} aria-hidden />], ["teslim", (c) => <CircleCheck className={c} aria-hidden />]];
export type Ton = "mavi" | "yesil" | "sari" | "lila" | "turuncu" | "kirmizi" | "gri";
const TON: Record<Ton, [string, string]> = {
  mavi: ["bg-navy-soft text-foreground", "bg-navy"],
  yesil: ["bg-done-soft text-done", "bg-done"],
  sari: ["bg-navy-soft text-foreground", "bg-navy"],
  lila: ["bg-navy-soft text-foreground", "bg-navy"],
  turuncu: ["bg-warn-soft text-warn", "bg-primary"],
  kirmizi: ["bg-late-soft text-late", "bg-late"],
  gri: ["bg-tile text-muted-foreground", "bg-[#8A8C84]"],
};
/** Durum simgesinin rengi (Atölye Beyazı): yeşil yürüyor, hardal birinden iş bekliyor, kırmızı yalnız gecikme ya da eksik, antrasit bilgi. */
const TON_IKON: Record<Ton, string> = { mavi: "text-navy", yesil: "text-done", sari: "text-navy", lila: "text-navy", turuncu: "text-warn", kirmizi: "text-late", gri: "text-muted-foreground" };
/** Durumun adından simgesini seçer. Bilinmeyen durumda renkli nokta. */
function durumIkonu(ad: string): Ciz | null {
  const a = ad.toLocaleLowerCase("tr");
  for (const [k, I] of DURUM_IKON) if (a.includes(k)) return I;
  return null;
}
/** Durum etiketi (A · İnce Çizgi): zemin yok; renkli simge ve koyu yazı. Durum renkle değil simgeyle de okunur. */
export function Etiket({ ton, children, ikon }: { ton: Ton; children: React.ReactNode; ikon?: LucideIcon | null }) {
  const ciz: Ciz | null = ikon ? (c) => { const I = ikon; return <I className={c} aria-hidden />; } : ikon === null ? null : typeof children === "string" ? durumIkonu(children) : null;
  return (
    <span className="durum min-h-7 font-medium text-foreground">
      {ciz ? ciz(cn("size-4 shrink-0", TON_IKON[ton])) : <i aria-hidden className={cn("size-[7px] shrink-0 rounded-full bg-current", TON_IKON[ton])} />}
      {children}
    </span>
  );
}

const YUVARLAK = { yesil: "bg-done-soft text-done", turuncu: "bg-warn-soft text-warn", duz: "bg-navy-soft text-navy" };
/** Yuvarlak ikon. Satırın tek işlemini ya da kutunun konusunu gösterir. */
export function Yuvarlak({ ikon: Ikon, ton = "duz", className }: { ikon: LucideIcon; ton?: keyof typeof YUVARLAK; className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-xl", YUVARLAK[ton], className)}>
      <Ikon className="size-[19px]" />
    </span>
  );
}

/** Grup başlığı: renk, ad, sayı ve varsa "tümünü gör" bağlantısı. Altına satırlar gelir. */
export function Grup({ renk, ad, sayi, hepsi, children }: { renk: string; ad: string; sayi: string; hepsi?: { href: string; ad: string }; children: React.ReactNode }) {
  return (
    <section className="mt-6 first:mt-0">
      <header className="mb-2 flex items-center gap-2.5">
        <i aria-hidden className="size-3 rounded-[4px]" style={{ background: renk }} />
        <h2 className="t-bolum">{ad}</h2>
        <span className="t-yan">{sayi}</span>
        {hepsi ? <Link href={hepsi.href} className="ml-auto text-sm font-medium hover:underline">{hepsi.ad} ›</Link> : null}
      </header>
      {children}
    </section>
  );
}

/** Hazır parça çizgisi: ince çizgi, dolan kısmı yeşil. */
export function Ilerleme({ hazir, toplam }: { hazir: number; toplam: number }) {
  if (!toplam) return <span className="t-yan">Parça yok</span>;
  return (
    <span className="sayi flex items-center gap-2.5 text-sm whitespace-nowrap">
      <span aria-hidden className="h-2 w-[84px] overflow-hidden rounded-full shadow-gomuk">
        <i className="block h-full rounded-full bg-done" style={{ width: `${Math.max(2, Math.round((hazir / toplam) * 100))}%` }} />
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
        <b className={cn("sayi block text-[28px] leading-none font-normal tracking-[-0.05em]", ton === "turuncu" && "text-primary")}>{sayi}</b>
        <span className="t-etiket">{ad}</span>
      </span>
    </>
  );
  const sinif = "flex items-center gap-3.5 rounded-2xl bg-yuz px-5 py-4 shadow-kabarik";
  return href ? <Link href={href} className={cn(sinif, "outline-none focus-visible:ring-2 focus-visible:ring-navy")}>{ic}</Link> : <div className={sinif}>{ic}</div>;
}

/** Liste boşsa ne yapılacağını söyler. */
export function BosDurum({ baslik, children }: { baslik: string; children?: React.ReactNode }) {
  return (
    <p className="rounded-2xl bg-yuz px-5 py-8 text-center shadow-gomuk t-yan">
      <b className="block font-medium text-foreground">{baslik}</b>
      {children}
    </p>
  );
}

/** Yan sütundaki bilgi kutusu. */
export function Kutu({ baslik, alt, children }: { baslik: string; alt?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-yuz p-5 shadow-kabarik">
      <h2 className="t-bolum">{baslik}</h2>
      {alt ? <p className="mb-3 t-yan">{alt}</p> : <div className="mb-3" />}
      {children}
    </section>
  );
}

/** Uzun listelerde sayfa geçişi. Bir ekranda en çok `boy` satır görünür. */
export function Sayfalama({ sayfa, toplam, boy, git }: { sayfa: number; toplam: number; boy: number; git: (sayfa: number) => string }) {
  if (toplam <= boy) return null;
  return (
    <nav aria-label="Sayfalar" className="mt-4 flex items-center justify-between gap-3 t-yan">
      <span className="sayi">{(sayfa - 1) * boy + 1}–{Math.min(sayfa * boy, toplam)} / {toplam}</span>
      <span className="flex gap-2">
        {sayfa > 1 ? <Dugme href={git(sayfa - 1)}>Önceki</Dugme> : null}
        {sayfa * boy < toplam ? <Dugme href={git(sayfa + 1)}>Sonraki</Dugme> : null}
      </span>
    </nav>
  );
}

const KAT_IKON: Record<string, LucideIcon> = { "OPET Kurumsal Kimlik": Fuel, "OPET Market": Store, Siemens: Plug };
/** Kategori piktogramı: her listede aynı ikon ve aynı renk. Adı ipucunda ve ekran okuyucuda okunur. */
export function KatIkon({ kat, kucuk }: { kat: string | null; kucuk?: boolean }) {
  const Ikon = KAT_IKON[kat ?? ""] ?? Package;
  return (
    <span role="img" aria-label={kat ?? "Diğer"} title={kat ?? "Diğer"} className={cn("grid shrink-0 place-items-center text-foreground", kucuk ? "size-6 rounded-lg" : "size-8 rounded-md", katRenk(kat))}>
      <Ikon className={kucuk ? "size-3.5" : "size-[17px]"} aria-hidden />
    </span>
  );
}
/** Sıralanabilir sütun başlığı. Seçiliyken yönü gösterir; tekrar tıklanınca yön döner. */
export function SiraBasligi({ href, yon, children }: { href: string; yon: "artan" | "azalan" | null; children: React.ReactNode }) {
  return (
    <Link href={href} aria-sort={yon === "artan" ? "ascending" : yon === "azalan" ? "descending" : undefined} className={cn("inline-flex items-center gap-1 hover:text-foreground", yon && "text-foreground")}>
      {children}{yon === "artan" ? <ArrowUp className="size-3.5" aria-hidden /> : yon === "azalan" ? <ArrowDown className="size-3.5" aria-hidden /> : <ArrowUpDown className="size-3.5 opacity-40" aria-hidden />}
    </Link>
  );
}

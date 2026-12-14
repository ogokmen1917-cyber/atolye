"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, CalendarClock, CalendarDays, CalendarRange, ChartColumn, ChartLine, Gauge, PackageOpen, QrCode, ChevronDown, CircleCheck, Factory, Home, Layers, List, LogOut, MapPin, Package, Plus, Receipt, Search, Tag, Truck, Users, Wrench, type LucideIcon } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { Palet, paletAc } from "@/components/palet";
import { KontrastDugmesi } from "@/components/kontrast";
import { cn } from "@/lib/utils";
import { acilisEkrani, ekranGorur } from "@/lib/rol-menu";

type Sekme = { href: string; ad: string; ikon: LucideIcon; ek?: string[]; tam?: boolean };
// Modüller işin akış sırasındadır. Üst bar, içinde bulunulan modülün ekranlarını gösterir.
const TUM_MODUL: { ad: string; kok: string; sekme: Sekme[] }[] = [
  { ad: "Ana Ekran", kok: "/ana", sekme: [{ href: "/ana", ad: "Ana Ekran", ikon: Home }] },
  { ad: "Satış", kok: "/satis", sekme: [
    { href: "/satis", ad: "Açık Siparişler", ikon: List, ek: ["/siparis", "/yeni", "/ara"] },
    { href: "/survey", ad: "Survey", ikon: MapPin },
    { href: "/kargo", ad: "Kargo", ikon: Package },
    { href: "/hakedis", ad: "Hakediş", ikon: Receipt },
    { href: "/kapali", ad: "Kapalı", ikon: CircleCheck },
    { href: "/musteri", ad: "Müşteriler", ikon: Users },
    { href: "/fiyat", ad: "Fiyatlar", ikon: Tag },
  ] },
  { ad: "Üretim", kok: "/uretim", sekme: [
    { href: "/uretim", ad: "Üretim", ikon: Factory, ek: ["/uretim/bolum", "/uretim/is"], tam: true },
    { href: "/uretim/rapor", ad: "Rapor", ikon: ChartColumn },
    { href: "/oku", ad: "QR Oku", ikon: QrCode },
  ] },
  { ad: "Sevkiyat", kok: "/sevk", sekme: [{ href: "/sevk/plan", ad: "Plan", ikon: CalendarRange }, { href: "/sevk", ad: "Sevkiyat", ikon: Truck, tam: true }] },
  { ad: "Montaj", kok: "/montaj", sekme: [{ href: "/montaj", ad: "Montaj", ikon: Wrench }] },
  { ad: "Takvim", kok: "/takvim", sekme: [{ href: "/takvim", ad: "Takvim", ikon: CalendarDays }] },
  { ad: "Ürün Kartları", kok: "/urun", sekme: [{ href: "/urun", ad: "Ürünler", ikon: Layers }] },
  { ad: "Depo", kok: "/depo", sekme: [{ href: "/depo", ad: "Depo", ikon: Boxes }] },
  { ad: "Raporlar", kok: "/rapor/satis", sekme: [
    { href: "/rapor/satis", ad: "Satış", ikon: ChartLine, ek: ["/rapor/liste"] },
    { href: "/rapor/uretim", ad: "Üretim", ikon: Factory },
    { href: "/rapor/kapasite", ad: "Kapasite", ikon: Gauge },
    { href: "/rapor/sevk", ad: "Sevk", ikon: Truck },
    { href: "/rapor/parcali", ad: "Parçalı Sevk", ikon: PackageOpen },
    { href: "/rapor/montaj", ad: "Montaj", ikon: Wrench },
    { href: "/rapor/hakedis", ad: "Hakediş", ikon: Receipt },
    { href: "/rapor/termin", ad: "Termin", ikon: CalendarClock },
  ] },
];

// Rolün göremediği sekmeler ve sekmesi kalmayan modüller menüden çıkar.
function rolMenusu(rol: string) {
  return TUM_MODUL.map((m) => ({ ...m, sekme: m.sekme.filter((s) => ekranGorur(rol, s.href)) }))
    .filter((m) => m.sekme.length > 0)
    .map((m) => ({ ...m, kok: m.sekme[0].href }));
}

export function UstMenu({ ad, rol }: { ad: string; rol: string }) {
  const MODUL = rolMenusu(rol);
  // Komut paletindeki ekran listesi: modül › ekran.
  const EKRANLAR = MODUL.flatMap((m) => m.sekme.map((s) => ({ ad: m.sekme.length > 1 || m.ad !== s.ad ? `${m.ad} › ${s.ad}` : m.ad, href: s.href })));
  const yol = usePathname();
  const [acik, setAcik] = useState(false);
  const icinde = (h: string) => yol === h || yol.startsWith(h + "/");
  const sekmeAcik = (s: Sekme) => (s.tam ? yol === s.href : icinde(s.href)) || !!s.ek?.some(icinde);
  const modul = MODUL.find((m) => m.sekme.some(sekmeAcik)) ?? MODUL[0];
  const bas = ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");

  return (
    <header className="sticky top-0 z-40 bg-background/85 print:hidden px-3 pt-2.5 pb-2 backdrop-blur lg:px-9 lg:pt-3">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-3 rounded-[20px] bg-yuz px-3.5 shadow-kabarik max-xl:pb-2 xl:h-[60px] xl:flex-nowrap lg:px-4">
        <div className="relative flex h-12 items-center gap-2 max-xl:flex-1">
          <Link href={acilisEkrani(rol)} aria-label="AtOlye ana ekran" className="text-base font-semibold tracking-tight">AtOlye</Link>
          <i aria-hidden className="h-5 w-px bg-input" />
          <button type="button" aria-haspopup="menu" aria-expanded={acik} onClick={() => setAcik(!acik)} onKeyDown={(e) => { if (e.key === "Escape") setAcik(false); }}
            className="flex h-9 items-center gap-1 rounded-xl px-1.5 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy">
            {modul.ad} <ChevronDown className="size-4" aria-hidden />
          </button>
          {acik ? (
            <div role="menu" aria-label="Modüller" className="absolute top-12 left-16 z-50 grid w-48 gap-0.5 rounded-2xl bg-card p-1.5 shadow-kabarik">
              {MODUL.map((m) => (
                <Link key={m.kok} role="menuitem" href={m.kok} onClick={() => setAcik(false)} aria-current={m === modul ? "true" : undefined}
                  className={cn("flex h-10 items-center rounded-xl px-3 text-sm font-medium hover:bg-yuz", m === modul && "bg-navy-soft text-[#2A2A26]")}>{m.ad}</Link>
              ))}
            </div>
          ) : null}
        </div>
        {/* Ekranda tek turuncu düğme: Yeni Kayıt. Yalnız Satış modülünde ve sipariş açabilen rollerde (yönetici, satış) durur; yeni kayıt sayfasının kendisinde gösterilmez. */}
        {modul.ad === "Satış" && (rol === "yonetici" || rol === "satis") ? <Link href="/yeni" aria-hidden={yol === "/yeni" ? true : undefined} tabIndex={yol === "/yeni" ? -1 : undefined} className={cn("flex h-9 items-center gap-1.5 rounded-[18px] bg-primary px-3.5 text-sm font-medium text-white shadow-[0_2px_8px_rgb(232_80_26/0.28)] hover:bg-primary/90 max-sm:px-3", yol === "/yeni" && "invisible")}>
          <Plus className="size-4" aria-hidden /><span className="max-sm:sr-only">Yeni Kayıt</span>
        </Link> : null}
        {/* Sekmeler tek satıra sığmazsa (1280 px altı) ikinci satıra iner; hiçbir sekme gizli kalmaz. Geniş arama kutusu yalnız 1536 px ve üstünde, altında simge. */}
        <nav aria-label={`${modul.ad} ekranları`} className="flex flex-1 gap-0.5 overflow-x-auto [scrollbar-width:none] max-xl:order-3 max-xl:basis-full">
          {modul.sekme.map((s) => {
            const secili = sekmeAcik(s);
            return (
              <Link key={s.href} href={s.href} aria-current={secili ? "page" : undefined}
                className={cn("flex h-12 min-w-[66px] shrink-0 flex-col px-1.5 items-center justify-center gap-0.5 rounded-xl text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy", secili && "text-[#2A2A26]")}>
                <span className={cn("grid h-[26px] w-[30px] place-items-center rounded-[10px] bg-navy-soft text-navy", secili && "bg-navy text-white shadow-[0_2px_6px_rgb(45_40_30/0.18)]")}><s.ikon className="size-4" aria-hidden /></span>
                {s.ad}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2.5">
          {/* Arama kutusu komut paletini açar (Ctrl K). Betik çalışmıyorsa bağlantı arama sayfasına gider. */}
          <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K"
            className="relative flex h-9 w-44 items-center rounded-[18px] bg-yuz pr-2 pl-9 text-sm text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy max-2xl:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" aria-hidden />
            <span className="flex-1 truncate">Sipariş Ara</span>
            <kbd className="sayi rounded-md bg-card px-1.5 py-0.5 text-xs">Ctrl K</kbd>
          </Link>
          <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K" className="grid size-10 place-items-center rounded-[20px] bg-yuz text-muted-foreground shadow-gomuk 2xl:hidden"><Search className="size-[18px]" aria-hidden /></Link>
          <KontrastDugmesi />
          <form action={cikisYap} className="flex items-center gap-1">
            <span className="grid size-9 max-sm:hidden place-items-center rounded-full bg-navy-soft text-xs font-semibold text-[#2A2A26]" title={ad}>{bas}</span>
            <button type="submit" aria-label="Çıkış yap" title="Çıkış Yap" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground"><LogOut className="size-[18px]" aria-hidden /></button>
          </form>
        </div>
      </div>
      <Palet ekranlar={EKRANLAR} />
    </header>
  );
}

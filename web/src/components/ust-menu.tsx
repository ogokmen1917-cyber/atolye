"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft, BookOpenCheck, FolderArchive, TriangleAlert, Calculator, CalendarCheck, ClipboardCheck, Clock, Cog, HardHat, ShieldAlert, Boxes, CalendarClock, CalendarDays, CalendarRange, ChartColumn, ChartLine, Gauge, PackageOpen, PackageSearch, CircleCheck, Factory, Home, Layers, List, LogOut, MapPin, MessageSquare, Package, Plus, Receipt, Search, Tag, Truck, Users, Wrench, type LucideIcon, Presentation, UserCog } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { Palet, paletAc } from "@/components/palet";
import { AltCubuk } from "@/components/alt-cubuk";
import { KontrastDugmesi } from "@/components/kontrast";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { acilisEkrani, ekranGorur } from "@/lib/rol-menu";
import { ROL_AD } from "@/lib/hesap";

/** sayac: sekmenin yanındaki kırmızı sayının anahtarı (v2.eys_sayac). */
type Sekme = { href: string; ad: string; ikon: LucideIcon; ek?: string[]; tam?: boolean; sayac?: string };
const IK = "İnsan Kaynakları";
/** Sağ üstte kendi düğmelerini gösteren ekranlar (İnsan Kaynakları ve Raporlar modülleri dışında). */
const dugmeli = (yol: string) => /^\/(saha|makine)(\/|$)/.test(yol);
// Modüller işin akış sırasındadır. Üst satır bütün modülleri, alt satır içinde bulunulan modülün ekranlarını gösterir.
export const TUM_MODUL: { ad: string; renk: string; kok: string; sekme: Sekme[] }[] = [
  { ad: "Ana Ekran", renk: "#8A8F8C", kok: "/ana", sekme: [{ href: "/ana", ad: "Ana Ekran", ikon: Home }] },
  { ad: "Satış", renk: "#2F6FB0", kok: "/satis", sekme: [
    { href: "/satis", ad: "Açık Siparişler", ikon: List, ek: ["/siparis", "/yeni", "/ara"] },
    { href: "/survey", ad: "Survey", ikon: MapPin },
    { href: "/kargo", ad: "Kargo", ikon: Package },
    { href: "/hakedis", ad: "Hakediş", ikon: Receipt },
    { href: "/kapali", ad: "Kapalı", ikon: CircleCheck },
    { href: "/musteri", ad: "Müşteriler", ikon: Users },
    { href: "/fiyat", ad: "Fiyatlar", ikon: Tag },
  ] },
  { ad: "Üretim", renk: "#E0940F", kok: "/uretim", sekme: [
    { href: "/uretim", ad: "Atölye", ikon: Factory, ek: ["/uretim/bolum", "/uretim/is", "/oku"], tam: true },
    { href: "/uretim/plan", ad: "Plan Tahtası", ikon: CalendarRange },
    { href: "/makine", ad: "Makineler", ikon: Cog, sayac: "makine" },
    { href: "/uretim/rapor", ad: "Rapor", ikon: ChartColumn },
  ] },
  { ad: "Sevkiyat", renk: "#1A93A3", kok: "/sevk", sekme: [{ href: "/sevk/plan", ad: "Plan", ikon: CalendarRange }, { href: "/sevk", ad: "Sevkiyat", ikon: Truck, tam: true, ek: ["/sevk/yukle", "/sevk/liste"] }] },
  { ad: "Montaj", renk: "#1E8E5A", kok: "/montaj", sekme: [{ href: "/montaj", ad: "Montaj", ikon: Wrench }, { href: "/saha", ad: "Saha Dosyaları", ikon: HardHat, sayac: "saha" }] },
  { ad: "Takvim", renk: "#8A8F8C", kok: "/takvim", sekme: [{ href: "/takvim", ad: "Takvim", ikon: CalendarDays }] },
  { ad: "Depo ve Ürünler", renk: "#B8601C", kok: "/depo", sekme: [{ href: "/depo", ad: "Depo", ikon: Boxes }, { href: "/urun", ad: "Ürünler", ikon: Layers }] },
  { ad: IK, renk: "#7455B8", kok: "/ik", sekme: [
    { href: "/ik", ad: "Bugün", ikon: Home, tam: true, sayac: "bugun" },
    { href: "/ik/personel", ad: "Personel", ikon: Users },
    { href: "/ik/izin", ad: "İzin ve Mesai", ikon: Clock, ek: ["/ik/mesai"] },
    { href: "/ik/mesai", ad: "Mesai Girişi", ikon: CalendarCheck },
    { href: "/ik/olay", ad: "Olay ve Kalite", ikon: ShieldAlert, sayac: "olay" },
    { href: "/ik/dokuman", ad: "Dokümanlar", ikon: BookOpenCheck },
    { href: "/ik/denetim", ad: "Denetim", ikon: ClipboardCheck, ek: ["/ik/plan"] },
  ] },
  { ad: "Raporlar", renk: "#7455B8", kok: "/rapor/satis", sekme: [
    { href: "/rapor/satis", ad: "Satış", ikon: ChartLine, ek: ["/rapor/liste"] },
    { href: "/rapor/urun-durum", ad: "Ürün Durumu", ikon: PackageSearch },
    { href: "/rapor/uretim", ad: "Üretim", ikon: Factory },
    { href: "/rapor/kapasite", ad: "Kapasite", ikon: Gauge },
    { href: "/rapor/sevk", ad: "Sevk", ikon: Truck },
    { href: "/rapor/parcali", ad: "Parçalı Sevk", ikon: PackageOpen },
    { href: "/rapor/montaj", ad: "Montaj", ikon: Wrench },
    { href: "/rapor/hakedis", ad: "Hakediş", ikon: Receipt },
    { href: "/rapor/termin", ad: "Termin", ikon: CalendarClock },
    { href: "/rapor/iscilik", ad: "İşçilik", ikon: Calculator },
    { href: "/uretim/masa", ad: "Haftalık Masa", ikon: Presentation },
  ] },
  // Yalnız yönetici: diğer rollerin listelerinde /ayarlar yok.
  { ad: "Ayarlar", renk: "#8A8F8C", kok: "/ayarlar", sekme: [{ href: "/ayarlar", ad: "Kullanıcılar", ikon: UserCog }] },
];

// Rolün göremediği sekmeler ve sekmesi kalmayan modüller menüden çıkar. İzin takvimini görenin mesai girişi o sekmenin içindedir.
function rolMenusu(rol: string, yetki?: string[] | null) {
  return TUM_MODUL.map((m) => ({ ...m, sekme: m.sekme.filter((s) => ekranGorur(rol, s.href, yetki) && !(s.href === "/ik/mesai" && ekranGorur(rol, "/ik/izin", yetki))) }))
    .filter((m) => m.sekme.length > 0)
    .map((m) => ({ ...m, kok: m.sekme[0].href }));
}

export function UstMenu({ ad, rol, yetki, sayac = {}, modulSayi = {} }: { ad: string; rol: string; yetki?: string[] | null; sayac?: Record<string, number>; modulSayi?: Record<string, number> }) {
  const MODUL = rolMenusu(rol, yetki);
  // Komut paletindeki ekran listesi: modül › ekran.
  const EKRANLAR = MODUL.flatMap((m) => m.sekme.map((s) => ({ ad: m.sekme.length > 1 || m.ad !== s.ad ? `${m.ad} › ${s.ad}` : m.ad, href: s.href })));
  const yol = usePathname();
  // Dar ekranda menü yana kayar; açık olan ekranın adı görünür kalsın.
  const kutu = useRef<HTMLElement>(null);
  useEffect(() => {
    kutu.current?.querySelectorAll("nav").forEach((n) => {
      const a = n.querySelector<HTMLElement>(":scope > [aria-current]");
      if (a) n.scrollLeft += a.getBoundingClientRect().left - n.getBoundingClientRect().left - 12;
    });
  }, [yol]);
  const icinde = (h: string) => yol === h || yol.startsWith(h + "/");
  const sekmeAcik = (s: Sekme) => (s.tam ? yol === s.href : icinde(s.href)) || !!s.ek?.some(icinde);
  const modul = MODUL.find((m) => m.sekme.some(sekmeAcik)) ?? MODUL[0];
  // Mesajlar hiçbir modüle ait değildir: açıkken üst satırda modül seçili görünmez.
  const serbest = icinde("/mesaj") || icinde("/arac") || icinde("/bildir");
  const bas = ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
  // Yeni Kayıt yalnız Satış modülünde ve satışçının Ana Ekranında görünür.
  const yeniKayit = (modul.ad === "Satış" && (rol === "yonetici" || rol === "satis")) || (modul.ad === "Ana Ekran" && rol === "satis");

  // Web ve tablette modüller solda dikey menüdedir (dar halde yalnız simge); telefonda üstte yana kayan şerit olarak kalır.
  // Modülün ekranları her yerde içeriğin üstündeki kutulu sekmelerdir.
  const menuDegis = () => {
    const c = document.documentElement.classList, genis = getComputedStyle(document.documentElement).getPropertyValue("--menu-en").trim() !== "60px";
    c.toggle("menu-dar", genis); c.toggle("menu-genis", !genis);
    try { localStorage.setItem("atolye-menu", genis ? "dar" : "genis"); } catch { /* saklanamazsa bu oturumda geçerli kalır */ }
  };
  const ALT = "grid h-9 place-items-center border border-border bg-card text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy";
  return (
    <>
    <header data-menu ref={kutu} className="z-40 print:hidden max-md:sticky max-md:top-0 max-md:bg-background">
      <div className="flex bg-muted max-md:items-center max-md:gap-2 max-md:border-b max-md:border-border max-md:px-2 md:fixed md:inset-y-0 md:left-0 md:z-40 md:w-(--menu-en) md:flex-col md:gap-2 md:overflow-y-auto md:border-r md:border-border md:p-2.5 md:[scrollbar-width:none]">
        <div className="flex items-center gap-2 max-md:hidden">
          <Link href={acilisEkrani(rol)} aria-label="AtOlye ana ekran" className="menu-yazi flex h-9 flex-1 items-center px-1 text-foreground"><Logo className="h-[18px] w-auto" /></Link>
          <button type="button" onClick={menuDegis} aria-label="Menüyü daralt ya da genişlet" title="Menüyü daralt ya da genişlet" className={cn(ALT, "w-9 shrink-0")}><PanelLeft className="size-[17px]" aria-hidden /></button>
        </div>
        <div className="flex items-center gap-2.5 border border-border bg-card p-2 max-md:hidden" title={ad}>
          <span className="grid size-8 shrink-0 place-items-center bg-foreground text-xs font-medium text-background">{bas}</span>
          <span className="menu-yazi min-w-0"><b className="block truncate text-sm font-medium tracking-wide uppercase">{ad}</b><span className="block t-kucuk tracking-wider uppercase">{ROL_AD[rol] ?? rol}</span></span>
        </div>
        {/* Arama komut paletini açar (Ctrl K). Betik çalışmıyorsa bağlantı arama sayfasına gider. */}
        <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K" title="Ara (Ctrl K)" className="flex h-9 items-center gap-2 border border-border bg-card px-2.5 text-sm tracking-wider text-muted-foreground uppercase hover:text-foreground max-md:hidden">
          <Search className="size-[17px] shrink-0 text-foreground" aria-hidden /><span className="menu-yazi flex-1">Ara</span><kbd className="menu-yazi bg-muted px-1.5 py-0.5 text-xs text-foreground">Ctrl K</kbd>
        </Link>
        <nav aria-label="Modüller" className="flex min-w-0 max-md:flex-1 max-md:gap-1 max-md:overflow-x-auto max-md:py-1.5 max-md:[scrollbar-width:none] md:flex-col">
          {MODUL.map((m) => {
            const secili = m === modul && !serbest, Ikon = m.sekme[0].ikon;
            return (
              <Link key={m.ad} href={m.kok} aria-current={secili ? "true" : undefined} title={m.ad}
                className={cn("flex h-[34px] shrink-0 items-center gap-2 border border-border bg-card px-2.5 text-sm font-medium tracking-wider whitespace-nowrap text-foreground uppercase outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy md:-mt-px md:h-9 md:first:mt-0",
                  secili && "relative z-10 bg-foreground text-background hover:bg-foreground")}>
                <Ikon className="size-[17px] shrink-0 max-md:hidden" aria-hidden />
                <span aria-hidden className={cn("size-2 shrink-0 md:order-last md:ml-auto", !secili && "md:hidden")} style={{ background: m.renk }} />
                <span className="menu-yazi truncate">{m.ad}</span>
                {modulSayi[m.ad] ? <span className={cn("menu-yazi sayi text-xs md:ml-auto", secili ? "opacity-80 md:mr-1" : "text-muted-foreground")}>{modulSayi[m.ad]}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className="grid shrink-0 grid-flow-col md:mt-auto md:grid-flow-row md:grid-cols-[repeat(auto-fit,minmax(34px,1fr))] md:pt-2">
          <Link href="/bildir" aria-label="Sorun bildir" title="Bildir: arıza, olay, kalite sorunu" aria-current={icinde("/bildir") ? "page" : undefined} className={cn(ALT, "max-md:hidden", icinde("/bildir") && "bg-foreground text-background")}><TriangleAlert className="size-[17px]" aria-hidden /></Link>
          <Link href="/mesaj" aria-label={sayac.mesaj ? `Mesajlar, ${sayac.mesaj} okunmamış` : "Mesajlar"} title="Mesajlar" aria-current={icinde("/mesaj") ? "page" : undefined} className={cn(ALT, "relative max-md:hidden md:-ml-px", icinde("/mesaj") && "bg-foreground text-background")}>
            <MessageSquare className="size-[17px]" aria-hidden />
            {(sayac.mesaj ?? 0) + (sayac.bildirim ?? 0) > 0 ? <span aria-hidden className="sayi absolute top-0 right-0 grid h-4 min-w-4 place-items-center bg-late px-1 text-xs leading-none font-medium text-white">{Math.max(sayac.mesaj ?? 0, sayac.bildirim ?? 0)}</span> : null}
          </Link>
          <Link href="/arac" aria-label="Dosya araçları" title="Dosya Araçları: PDF ve ZIP" aria-current={icinde("/arac") ? "page" : undefined} className={cn(ALT, "max-md:hidden md:-ml-px", icinde("/arac") && "bg-foreground text-background")}><FolderArchive className="size-[17px]" aria-hidden /></Link>
          <span className={cn(ALT, "md:-ml-px")}><KontrastDugmesi /></span>
          <form action={cikisYap} className="contents"><button type="submit" aria-label="Çıkış yap" title="Çıkış Yap" className={cn(ALT, "max-md:w-10 md:-ml-px")}><LogOut className="size-[17px]" aria-hidden /></button></form>
        </div>
      </div>
      {!serbest && (modul.sekme.length > 1 || yeniKayit) ? (
        <div className="flex items-end gap-3 border-b border-border bg-background px-3 pt-2 md:sticky md:top-0 md:z-30 md:px-6 md:pt-3 lg:px-9">
          <nav aria-label={`${modul.ad} ekranları`} className="flex min-w-0 flex-1 items-end overflow-x-auto [scrollbar-width:none]">
            {modul.sekme.map((s, sira) => {
              const secili = sekmeAcik(s);
              return (
                <Link key={s.href} href={s.href} aria-current={secili ? "page" : undefined}
                  className={cn("relative -ml-px flex h-9 shrink-0 items-center gap-2 border border-b-0 border-[color-mix(in_oklab,var(--border)_35%,transparent)] bg-muted px-3 text-sm tracking-wider whitespace-nowrap text-muted-foreground uppercase outline-none first:ml-0 hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy",
                    secili && "z-10 h-10 border-foreground bg-foreground font-medium text-background hover:text-background")}>
                  {modul.sekme.length > 1 ? <span aria-hidden className="text-xs opacity-70">{String(sira + 1).padStart(2, "0")}</span> : null}{s.ad}
                  {s.sayac && sayac[s.sayac] ? <span className="sayi grid h-[18px] min-w-[18px] place-items-center bg-late px-1 text-xs font-medium text-white">{sayac[s.sayac]}</span> : null}
                </Link>
              );
            })}
          </nav>
          {/* İnsan Kaynakları, Saha Dosyaları ve Makineler kendi ana düğmesini buraya koyar (components/ik-dugme.tsx). */}
          {modul.ad === IK || modul.ad === "Raporlar" || dugmeli(yol) ? <span id="modul-dugme" className="mb-1.5 flex shrink-0 items-center gap-2 empty:hidden" /> : null}
          {/* Yeni Kayıt yalnız Satış modülünde, sipariş açabilen rollerde; yeni kayıt sayfasının kendisinde görünmez. */}
          {yeniKayit ? <Link href="/yeni" aria-hidden={yol === "/yeni" ? true : undefined} tabIndex={yol === "/yeni" ? -1 : undefined} className={cn("mb-1.5 flex h-[34px] shrink-0 items-center gap-1.5 bg-primary px-3 text-sm font-medium tracking-wider text-primary-foreground uppercase hover:bg-primary/90", yol === "/yeni" && "invisible")}>
            <Plus className="size-4" aria-hidden /><span className="max-sm:sr-only">Yeni Kayıt</span>
          </Link> : null}
        </div>
      ) : null}
      <Palet ekranlar={EKRANLAR} />
    </header>
    <AltCubuk acilis={acilisEkrani(rol)} okunmamis={Math.max(sayac.mesaj ?? 0, sayac.bildirim ?? 0)} />
    </>
  );
}

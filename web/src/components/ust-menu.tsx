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
  { ad: "Satış", renk: "var(--kat-kurumsal)", kok: "/satis", sekme: [
    { href: "/satis", ad: "Açık Siparişler", ikon: List, ek: ["/siparis", "/yeni", "/ara"] },
    { href: "/survey", ad: "Survey", ikon: MapPin },
    { href: "/kargo", ad: "Kargo", ikon: Package },
    { href: "/hakedis", ad: "Hakediş", ikon: Receipt },
    { href: "/kapali", ad: "Kapalı", ikon: CircleCheck },
    { href: "/musteri", ad: "Müşteriler", ikon: Users },
    { href: "/fiyat", ad: "Fiyatlar", ikon: Tag },
  ] },
  { ad: "Üretim", renk: "var(--as-uretim)", kok: "/uretim", sekme: [
    { href: "/uretim", ad: "Atölye", ikon: Factory, ek: ["/uretim/bolum", "/uretim/is", "/oku"], tam: true },
    { href: "/uretim/plan", ad: "Plan Tahtası", ikon: CalendarRange },
    { href: "/makine", ad: "Makineler", ikon: Cog, sayac: "makine" },
    { href: "/uretim/rapor", ad: "Rapor", ikon: ChartColumn },
  ] },
  { ad: "Sevkiyat", renk: "var(--as-sevk)", kok: "/sevk", sekme: [{ href: "/sevk/plan", ad: "Plan", ikon: CalendarRange }, { href: "/sevk", ad: "Sevkiyat", ikon: Truck, tam: true, ek: ["/sevk/yukle", "/sevk/liste"] }] },
  { ad: "Montaj", renk: "var(--as-montaj)", kok: "/montaj", sekme: [{ href: "/montaj", ad: "Montaj", ikon: Wrench }, { href: "/saha", ad: "Saha Dosyaları", ikon: HardHat, sayac: "saha" }] },
  { ad: "Takvim", renk: "#8A8F8C", kok: "/takvim", sekme: [{ href: "/takvim", ad: "Takvim", ikon: CalendarDays }] },
  { ad: "Depo ve Ürünler", renk: "var(--as-survey)", kok: "/depo", sekme: [{ href: "/depo", ad: "Depo", ikon: Boxes }, { href: "/urun", ad: "Ürünler", ikon: Layers }] },
  { ad: IK, renk: "#B0568C", kok: "/ik", sekme: [
    { href: "/ik", ad: "Bugün", ikon: Home, tam: true, sayac: "bugun" },
    { href: "/ik/personel", ad: "Personel", ikon: Users },
    { href: "/ik/izin", ad: "İzin ve Mesai", ikon: Clock, ek: ["/ik/mesai"] },
    { href: "/ik/mesai", ad: "Mesai Girişi", ikon: CalendarCheck },
    { href: "/ik/olay", ad: "Olay ve Kalite", ikon: ShieldAlert, sayac: "olay" },
    { href: "/ik/dokuman", ad: "Dokümanlar", ikon: BookOpenCheck },
    { href: "/ik/denetim", ad: "Denetim", ikon: ClipboardCheck, ek: ["/ik/plan"] },
  ] },
  { ad: "Raporlar", renk: "var(--kat-market)", kok: "/rapor/satis", sekme: [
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
  const ALT = "grid h-9 place-items-center rounded-md border border-border bg-card text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy";
  return (
    <>
    <header data-menu ref={kutu} className="z-40 print:hidden max-md:sticky max-md:top-0 max-md:bg-card">
      <div className="flex bg-card max-md:items-center max-md:gap-1 max-md:border-b max-md:border-border max-md:pr-1.5 max-md:pl-2.5 md:fixed md:inset-y-0 md:left-0 md:z-40 md:w-(--menu-en) md:flex-col md:gap-2 md:overflow-y-auto md:border-r md:border-border md:p-2.5 md:[scrollbar-width:none]">
        <div className="flex items-center gap-2 max-md:hidden">
          <Link href={acilisEkrani(rol)} aria-label="AtOlye ana ekran" className="menu-yazi flex h-9 flex-1 items-center px-1 text-foreground"><Logo className="h-[18px] w-auto" /></Link>
          <button type="button" onClick={menuDegis} aria-label="Menüyü daralt ya da genişlet" title="Menüyü daralt ya da genişlet" className={cn(ALT, "w-9 shrink-0")}><PanelLeft className="size-[17px]" aria-hidden /></button>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg bg-tile p-2 max-md:hidden" title={ad}>
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-navy-soft font-mono text-xs font-semibold text-navy">{bas}</span>
          <span className="menu-yazi min-w-0"><b className="block truncate text-sm">{ad}</b><span className="block t-kucuk">{ROL_AD[rol] ?? rol}</span></span>
        </div>
        {/* Arama komut paletini açar (Ctrl K). Betik çalışmıyorsa bağlantı arama sayfasına gider. */}
        <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K" title="Ara (Ctrl K)" className="flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-sm text-muted-foreground hover:text-foreground max-md:hidden">
          <Search className="size-[17px] shrink-0 text-foreground" aria-hidden /><span className="menu-yazi flex-1">Ara</span><kbd className="menu-yazi rounded-sm bg-muted font-mono px-1.5 py-0.5 text-xs text-foreground">Ctrl K</kbd>
        </Link>
        <nav aria-label="Modüller" className="flex min-w-0 max-md:flex-1 max-md:gap-1.5 max-md:overflow-x-auto md:gap-0.5 max-md:pr-7 max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)] max-md:[scrollbar-width:none] md:flex-col">
          {MODUL.map((m) => {
            const secili = m === modul && !serbest, Ikon = m.sekme[0].ikon;
            return (
              <Link key={m.ad} href={m.kok} aria-current={secili ? "true" : undefined} title={m.ad}
                className={cn("flex h-10 shrink-0 items-center gap-2 rounded-r-lg px-2.5 font-mono text-xs uppercase text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:h-11 max-md:rounded-none max-md:px-1.5",
                  secili && "font-semibold max-md:shadow-[inset_0_-3px_var(--vurgu)] md:bg-(--vurgu-soft) md:shadow-[inset_3px_0_var(--vurgu)] md:hover:bg-(--vurgu-soft)")}>
                <span aria-hidden className="size-2.5 shrink-0 rounded-[2px] md:hidden" style={{ background: m.renk }} />
                <Ikon className="size-[17px] shrink-0 max-md:hidden" style={{ color: m.renk }} aria-hidden />
                <span className="menu-yazi truncate">{m.ad}</span>
                {modulSayi[m.ad] ? <span className={cn("menu-yazi sayi text-xs md:ml-auto", !secili && "text-muted-foreground")}>{modulSayi[m.ad]}</span> : null}
              </Link>
            );
          })}
        </nav>
        <div className="grid shrink-0 grid-flow-col gap-1 md:mt-auto md:grid-flow-row md:grid-cols-[repeat(auto-fit,minmax(34px,1fr))] md:pt-2">
          <Link href="/bildir" aria-label="Sorun bildir" title="Bildir: arıza, olay, kalite sorunu" aria-current={icinde("/bildir") ? "page" : undefined} className={cn(ALT, "max-md:hidden", icinde("/bildir") && "bg-foreground text-background")}><TriangleAlert className="size-[17px]" aria-hidden /></Link>
          <Link href="/mesaj" aria-label={sayac.mesaj ? `Mesajlar, ${sayac.mesaj} okunmamış` : "Mesajlar"} title="Mesajlar" aria-current={icinde("/mesaj") ? "page" : undefined} className={cn(ALT, "relative max-md:hidden ", icinde("/mesaj") && "bg-foreground text-background")}>
            <MessageSquare className="size-[17px]" aria-hidden />
            {(sayac.mesaj ?? 0) + (sayac.bildirim ?? 0) > 0 ? <span aria-hidden className="sayi absolute top-0 right-0 grid h-4 min-w-4 place-items-center rounded-full bg-late px-1 text-xs leading-none font-medium text-white">{Math.max(sayac.mesaj ?? 0, sayac.bildirim ?? 0)}</span> : null}
          </Link>
          <Link href="/arac" aria-label="Dosya araçları" title="Dosya Araçları: PDF ve ZIP" aria-current={icinde("/arac") ? "page" : undefined} className={cn(ALT, "max-md:hidden ", icinde("/arac") && "bg-foreground text-background")}><FolderArchive className="size-[17px]" aria-hidden /></Link>
          <span className={cn(ALT, "max-md:hidden")}><KontrastDugmesi /></span>
          <form action={cikisYap} className="contents max-md:hidden"><button type="submit" aria-label="Çıkış yap" title="Çıkış Yap" className={ALT}><LogOut className="size-[17px]" aria-hidden /></button></form>
          {/* Telefonda şeridin sağında tek simge: kişi, tema ve çıkış onun menüsündedir. */}
          <span className="md:hidden"><KontrastDugmesi className="size-11" hesap={{ ad, rol: ROL_AD[rol] ?? rol }} /></span>
        </div>
      </div>
      {!serbest && (modul.sekme.length > 1 || yeniKayit) ? (
        <div className="flex items-center gap-3 border-b border-border bg-card px-3 py-2 md:sticky md:top-0 md:z-30 md:px-6 lg:px-9">
          <nav aria-label={`${modul.ad} ekranları`} className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {modul.sekme.map((s, sira) => {
              const secili = sekmeAcik(s);
              return (
                <Link key={s.href} href={s.href} aria-current={secili ? "page" : undefined}
                  className={cn("flex h-9 shrink-0 items-center gap-2 rounded-md bg-accent px-3 font-mono text-xs font-medium uppercase text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-navy",
                    secili && "bg-foreground text-background hover:bg-foreground")}>
                  {modul.sekme.length > 1 ? <span aria-hidden className="text-xs opacity-70">{String(sira + 1).padStart(2, "0")}</span> : null}{s.ad}
                  {s.sayac && sayac[s.sayac] ? <span className="sayi grid h-[18px] min-w-[18px] place-items-center rounded-full bg-late px-1 text-xs font-medium text-white">{sayac[s.sayac]}</span> : null}
                </Link>
              );
            })}
          </nav>
          {/* İnsan Kaynakları, Saha Dosyaları ve Makineler kendi ana düğmesini buraya koyar (components/ik-dugme.tsx). */}
          {modul.ad === IK || modul.ad === "Raporlar" || dugmeli(yol) ? <span id="modul-dugme" className="flex shrink-0 items-center gap-2 empty:hidden" /> : null}
          {/* Yeni Kayıt yalnız Satış modülünde, sipariş açabilen rollerde; yeni kayıt sayfasının kendisinde görünmez. */}
          {yeniKayit ? <Link href="/yeni" aria-hidden={yol === "/yeni" ? true : undefined} tabIndex={yol === "/yeni" ? -1 : undefined} className={cn("dugme flex shrink-0 items-center gap-1.5 bg-primary px-3.5 text-primary-foreground hover:bg-primary/90", yol === "/yeni" && "invisible")}>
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

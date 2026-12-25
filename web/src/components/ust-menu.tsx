"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, FolderArchive, TriangleAlert, Calculator, CalendarCheck, ClipboardCheck, Clock, Cog, HardHat, ShieldAlert, Boxes, CalendarClock, CalendarDays, CalendarRange, ChartColumn, ChartLine, Gauge, PackageOpen, PackageSearch, CircleCheck, Factory, Home, Layers, List, LogOut, MapPin, MessageSquare, Package, Plus, Receipt, Search, Tag, Truck, Users, Wrench, type LucideIcon, Presentation, UserCog } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { Palet, paletAc } from "@/components/palet";
import { AltCubuk } from "@/components/alt-cubuk";
import { KontrastDugmesi } from "@/components/kontrast";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { acilisEkrani, ekranGorur } from "@/lib/rol-menu";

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

// Satıra sığmayınca kullanılan kısa adlar.
const KISA: Record<string, string> = { "Depo ve Ürünler": "Depo", [IK]: "İK", Sevkiyat: "Sevk" };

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
  const [dar, setDar] = useState(false);
  useEffect(() => {
    kutu.current?.querySelectorAll("nav").forEach((n) => {
      const a = n.querySelector<HTMLElement>(":scope > [aria-current]");
      if (a) n.scrollLeft += a.getBoundingClientRect().left - n.getBoundingClientRect().left - 12;
    });
  }, [yol, dar]);
  // Bütün modülleri gören rolde adlar satıra sığmaz: sığmadığında uzun adlar kısalır (erişilebilir ad tam kalır).
  const tamEn = useRef(0);
  useEffect(() => {
    const n = kutu.current?.querySelector<HTMLElement>('nav[aria-label="Modüller"]');
    if (!n) return;
    let canli = true;
    // Tam adların genişliği yalnız adlar tamken ölçülür; rol değişince (önizleme) ölçü sıfırlanır ki eski rolün genişliği kalmasın.
    tamEn.current = 0;
    const olc = () => { if (!canli) return; if (!n.dataset.dar) tamEn.current = n.scrollWidth; setDar((d) => tamEn.current > n.clientWidth + (d ? -80 : 1)); };  // dar durumda arama kutusu küçüldüğü için pay bırakılır, gidip gelmesin
    const g = new ResizeObserver(olc); g.observe(n);
    const k = requestAnimationFrame(() => requestAnimationFrame(olc));
    return () => { canli = false; cancelAnimationFrame(k); g.disconnect(); };
  }, [rol]);
  const icinde = (h: string) => yol === h || yol.startsWith(h + "/");
  const sekmeAcik = (s: Sekme) => (s.tam ? yol === s.href : icinde(s.href)) || !!s.ek?.some(icinde);
  const modul = MODUL.find((m) => m.sekme.some(sekmeAcik)) ?? MODUL[0];
  // Mesajlar hiçbir modüle ait değildir: açıkken üst satırda modül seçili görünmez.
  const serbest = icinde("/mesaj") || icinde("/arac") || icinde("/bildir");
  const bas = ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
  // Yeni Kayıt yalnız Satış modülünde ve satışçının Ana Ekranında görünür.
  const yeniKayit = (modul.ad === "Satış" && (rol === "yonetici" || rol === "satis")) || (modul.ad === "Ana Ekran" && rol === "satis");

  // Tek seviye: üst satırda bütün modüller yan yana, modülün birden çok ekranı varsa altında ince bir sekme satırı.
  return (
    <>
    <header ref={kutu} className="sticky top-0 z-40 bg-background/85 print:hidden px-3 pt-2.5 pb-2 backdrop-blur lg:px-9 lg:pt-3">
      <div className="mx-auto max-w-[1328px] rounded-lg bg-yuz shadow-kabarik">
        <div className="flex flex-wrap items-center gap-x-3 px-3.5 lg:px-4 xl:h-14 xl:flex-nowrap">
          <Link href={acilisEkrani(rol)} aria-label="AtOlye ana ekran" className="flex h-12 items-center pr-1 text-foreground max-xl:flex-1 max-md:hidden"><Logo className="h-[19px] w-auto" /></Link>
          <nav aria-label="Modüller" data-dar={dar ? "1" : undefined} className="-mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1 py-1 [scrollbar-width:none] max-xl:order-3 max-xl:basis-full max-xl:pb-2 max-md:order-none max-md:basis-0 max-md:py-1.5">
            {MODUL.map((m) => {
              const secili = m === modul && !serbest;
              return (
                <Link key={m.ad} href={m.kok} aria-current={secili ? "true" : undefined} aria-label={dar && KISA[m.ad] ? m.ad : undefined} title={dar && KISA[m.ad] ? m.ad : undefined}
                  className={cn("flex h-[34px] shrink-0 items-center gap-1.5 rounded-[9px] border border-border bg-card", dar ? "px-2" : "px-2.5", "text-sm font-medium whitespace-nowrap text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy",
                    secili && "border-navy bg-navy text-white hover:bg-navy")}><span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: m.renk }} />{dar ? KISA[m.ad] ?? m.ad : m.ad}{modulSayi[m.ad] ? <span className={cn("sayi text-xs font-medium", secili ? "text-white/80" : "text-muted-foreground")}>{modulSayi[m.ad]}</span> : null}</Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            {/* Arama komut paletini açar (Ctrl K). Betik çalışmıyorsa bağlantı arama sayfasına gider. */}
            <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K" title="Ara (Ctrl K)" className={cn("flex h-[34px] items-center gap-2 rounded-[9px] border border-input bg-card pr-1.5 pl-2.5 text-sm text-muted-foreground hover:border-foreground hover:text-foreground max-md:hidden", !dar && "min-[1700px]:w-60")}>
              <Search className="size-[17px] shrink-0 text-foreground" aria-hidden /><span className="flex-1 truncate max-xl:sr-only"><span className={cn(!dar && "min-[1700px]:hidden")}>Ara</span>{dar ? null : <span className="max-[1699px]:hidden">SIP, bayi ya da il ara</span>}</span><kbd className={cn("rounded-[5px] bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground max-xl:hidden", dar && "hidden")}>Ctrl K</kbd>
            </Link>
            <Link href="/bildir" aria-label="Sorun bildir" title="Bildir: arıza, olay, kalite sorunu" aria-current={icinde("/bildir") ? "page" : undefined}
              className={cn("grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-late-soft hover:text-late max-md:hidden", icinde("/bildir") && "bg-late-soft text-late")}><TriangleAlert className="size-[18px]" aria-hidden /></Link>
            <Link href="/mesaj" aria-label={sayac.mesaj ? `Mesajlar, ${sayac.mesaj} okunmamış` : "Mesajlar"} title="Mesajlar" aria-current={icinde("/mesaj") ? "page" : undefined}
              className={cn("relative grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground max-md:hidden", icinde("/mesaj") && "bg-navy-soft text-foreground")}>
              <MessageSquare className="size-[18px]" aria-hidden />
              {(sayac.mesaj ?? 0) + (sayac.bildirim ?? 0) > 0 ? <span aria-hidden className="sayi absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-late px-1 text-xs leading-none font-semibold text-white">{Math.max(sayac.mesaj ?? 0, sayac.bildirim ?? 0)}</span> : null}
            </Link>
            <Link href="/arac" aria-label="Dosya araçları" title="Dosya Araçları: PDF ve ZIP" aria-current={icinde("/arac") ? "page" : undefined}
              className={cn("grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground max-md:hidden", icinde("/arac") && "bg-navy-soft text-foreground")}><FolderArchive className="size-[18px]" aria-hidden /></Link>
            <KontrastDugmesi />
            <form action={cikisYap} className="flex items-center gap-1">
              <span className="grid size-9 max-sm:hidden place-items-center rounded-full bg-navy-soft text-xs font-semibold text-foreground" title={ad}>{bas}</span>
              <button type="submit" aria-label="Çıkış yap" title="Çıkış Yap" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground"><LogOut className="size-[18px]" aria-hidden /></button>
            </form>
          </div>
        </div>
        {!serbest && (modul.sekme.length > 1 || yeniKayit) ? (
          <div className="flex items-center gap-3 border-t border-border px-3.5 lg:px-4">
            <nav aria-label={`${modul.ad} ekranları`} className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
              {modul.sekme.map((s, sira) => {
                const secili = sekmeAcik(s);
                return (
                  <Link key={s.href} href={s.href} aria-current={secili ? "page" : undefined}
                    className={cn("relative flex h-11 shrink-0 items-center gap-2 px-2 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy",
                      secili && "font-semibold text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-foreground")}>
                    {modul.sekme.length > 1 ? <span aria-hidden className="font-mono text-xs text-muted-foreground">{String(sira + 1).padStart(2, "0")}</span> : null}{s.ad}
                    {s.sayac && sayac[s.sayac] ? <span className="sayi grid h-[18px] min-w-[18px] place-items-center rounded-full bg-late px-1 text-xs font-semibold text-white">{sayac[s.sayac]}</span> : null}
                  </Link>
                );
              })}
            </nav>
            {/* İnsan Kaynakları, Saha Dosyaları ve Makineler kendi ana düğmesini buraya koyar (components/ik-dugme.tsx). */}
            {modul.ad === IK || modul.ad === "Raporlar" || dugmeli(yol) ? <span id="modul-dugme" className="flex shrink-0 items-center gap-2 empty:hidden" /> : null}
            {/* Ekranda tek turuncu düğme: Yeni Kayıt. Yalnız Satış modülünde, sipariş açabilen rollerde; yeni kayıt sayfasının kendisinde görünmez. */}
            {yeniKayit ? <Link href="/yeni" aria-hidden={yol === "/yeni" ? true : undefined} tabIndex={yol === "/yeni" ? -1 : undefined} className={cn("flex h-[34px] shrink-0 items-center gap-1.5 rounded-[9px] bg-primary px-3 text-sm font-semibold text-white hover:bg-primary/90", yol === "/yeni" && "invisible")}>
              <Plus className="size-4" aria-hidden /><span className="max-sm:sr-only">Yeni Kayıt</span>
            </Link> : null}
          </div>
        ) : null}
      </div>
      <Palet ekranlar={EKRANLAR} />
    </header>
    <AltCubuk acilis={acilisEkrani(rol)} okunmamis={Math.max(sayac.mesaj ?? 0, sayac.bildirim ?? 0)} />
    </>
  );
}

"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, Calculator, CalendarCheck, Clock, HardHat, IdCard, Landmark, ShieldAlert, Boxes, CalendarClock, CalendarDays, CalendarRange, ChartColumn, ChartLine, Gauge, PackageOpen, QrCode, CircleCheck, Factory, Home, Layers, List, LogOut, MapPin, Package, Plus, Receipt, Search, Tag, Truck, Users, Wrench, type LucideIcon, Presentation, UserCog } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { Palet, paletAc } from "@/components/palet";
import { KontrastDugmesi } from "@/components/kontrast";
import { cn } from "@/lib/utils";
import { acilisEkrani, ekranGorur } from "@/lib/rol-menu";

/** birim: bir modülün altında ayrı birimler varsa (İnsan Kaynakları | SEÇ-G) sekmeler birime göre ayrılır. */
type Sekme = { href: string; ad: string; ikon: LucideIcon; ek?: string[]; tam?: boolean; birim?: string };
const IK = "İnsan Kaynakları", SECG = "SEÇ-G";
// Modüller işin akış sırasındadır. Üst satır bütün modülleri, alt satır içinde bulunulan modülün ekranlarını gösterir.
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
    { href: "/uretim/plan", ad: "Plan", ikon: CalendarRange },
    { href: "/uretim/masa", ad: "Haftalık Masa", ikon: Presentation },
    { href: "/uretim/rapor", ad: "Rapor", ikon: ChartColumn },
    { href: "/oku", ad: "QR Oku", ikon: QrCode },
  ] },
  { ad: "Sevkiyat", kok: "/sevk", sekme: [{ href: "/sevk/plan", ad: "Plan", ikon: CalendarRange }, { href: "/sevk", ad: "Sevkiyat", ikon: Truck, tam: true, ek: ["/sevk/yukle", "/sevk/liste"] }] },
  { ad: "Montaj", kok: "/montaj", sekme: [{ href: "/montaj", ad: "Montaj", ikon: Wrench }] },
  { ad: "Takvim", kok: "/takvim", sekme: [{ href: "/takvim", ad: "Takvim", ikon: CalendarDays }] },
  { ad: "Ürünler", kok: "/urun", sekme: [{ href: "/urun", ad: "Ürünler", ikon: Layers }] },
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
  { ad: IK, kok: "/ik", sekme: [
    { href: "/ik", ad: "Bugün", ikon: Home, tam: true, birim: IK },
    { href: "/ik/personel", ad: "Personel", ikon: Users, birim: IK },
    { href: "/ik/izin", ad: "İzin Takvimi", ikon: CalendarDays, birim: IK },
    { href: "/ik/mesai", ad: "Mesai Girişi", ikon: Clock, birim: IK },
    { href: "/ik/resmi", ad: "Resmi İşlemler", ikon: Landmark, birim: IK },
    { href: "/ik/maliyet", ad: "İşçilik Maliyeti", ikon: Calculator, birim: IK },
    { href: "/secg", ad: "Pasaport ve Belgeler", ikon: IdCard, tam: true, birim: SECG },
    { href: "/secg/saha", ad: "Sahaya Çıkış", ikon: HardHat, birim: SECG },
    { href: "/secg/olay", ad: "Olaylar", ikon: ShieldAlert, birim: SECG },
    { href: "/secg/plan", ad: "Yıllık Plan", ikon: CalendarCheck, birim: SECG },
    { href: "/secg/dokuman", ad: "Dokümanlar", ikon: BookOpenCheck, birim: SECG },
  ] },
  // Yalnız yönetici: diğer rollerin listelerinde /ayarlar yok.
  { ad: "Ayarlar", kok: "/ayarlar", sekme: [{ href: "/ayarlar", ad: "Kullanıcılar", ikon: UserCog }] },
];

// Rolün göremediği sekmeler ve sekmesi kalmayan modüller menüden çıkar.
function rolMenusu(rol: string, yetki?: string[] | null) {
  return TUM_MODUL.map((m) => ({ ...m, sekme: m.sekme.filter((s) => ekranGorur(rol, s.href, yetki)) }))
    .filter((m) => m.sekme.length > 0)
    .map((m) => ({ ...m, kok: m.sekme[0].href }));
}

export function UstMenu({ ad, rol, yetki }: { ad: string; rol: string; yetki?: string[] | null }) {
  const MODUL = rolMenusu(rol, yetki);
  // Komut paletindeki ekran listesi: modül › ekran.
  const EKRANLAR = MODUL.flatMap((m) => m.sekme.map((s) => ({ ad: m.sekme.length > 1 || m.ad !== s.ad ? `${s.birim ?? m.ad} › ${s.ad}` : m.ad, href: s.href })));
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
  const birimler = [...new Set(modul.sekme.map((s) => s.birim).filter((b) => b != null))];
  const birim = modul.sekme.find(sekmeAcik)?.birim;
  const sekmeler = birim ? modul.sekme.filter((s) => s.birim === birim) : modul.sekme;
  const bas = ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
  const yeniKayit = modul.ad === "Satış" && (rol === "yonetici" || rol === "satis");

  // Tek seviye: üst satırda bütün modüller yan yana, modülün birden çok ekranı varsa altında ince bir sekme satırı.
  return (
    <header ref={kutu} data-modul={modul.ad === IK ? "ik" : undefined} className="sticky top-0 z-40 bg-background/85 print:hidden px-3 pt-2.5 pb-2 backdrop-blur lg:px-9 lg:pt-3">
      <div className="mx-auto max-w-[1180px] rounded-2xl bg-yuz shadow-kabarik">
        <div className="flex flex-wrap items-center gap-x-3 px-3.5 lg:px-4 xl:h-14 xl:flex-nowrap">
          <Link href={acilisEkrani(rol)} aria-label="AtOlye ana ekran" className="flex h-12 items-center text-base font-semibold tracking-tight max-xl:flex-1">AtOlye</Link>
          <nav aria-label="Modüller" className="-mx-1 flex min-w-0 flex-1 gap-0.5 overflow-x-auto px-1 py-1 [scrollbar-width:none] max-xl:order-3 max-xl:basis-full max-xl:pb-2">
            {MODUL.map((m) => {
              const secili = m === modul;
              return (
                <Link key={m.ad} href={m.kok} aria-current={secili ? "true" : undefined}
                  className={cn("flex h-9 shrink-0 items-center rounded-[10px] px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none hover:bg-navy-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy",
                    secili && "bg-navy text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)] hover:bg-navy hover:text-white")}>{m.ad}</Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            {/* Arama komut paletini açar (Ctrl K). Betik çalışmıyorsa bağlantı arama sayfasına gider. */}
            <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} aria-label="Ara ya da komut yaz" aria-keyshortcuts="Control+K" title="Ara (Ctrl K)" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground"><Search className="size-[18px]" aria-hidden /></Link>
            <KontrastDugmesi />
            <form action={cikisYap} className="flex items-center gap-1">
              <span className="grid size-9 max-sm:hidden place-items-center rounded-full bg-navy-soft text-xs font-semibold text-foreground" title={ad}>{bas}</span>
              <button type="submit" aria-label="Çıkış yap" title="Çıkış Yap" className="grid size-9 place-items-center rounded-full text-muted-foreground hover:bg-navy-soft hover:text-foreground"><LogOut className="size-[18px]" aria-hidden /></button>
            </form>
          </div>
        </div>
        {modul.sekme.length > 1 || yeniKayit ? (
          <div className="flex items-center gap-3 border-t border-border px-3.5 lg:px-4">
            <nav aria-label={`${modul.ad} ekranları`} className="-mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1 [scrollbar-width:none]">
              {birimler.length > 1 ? <span className="anahtar mr-2 shrink-0 overflow-visible">{birimler.map((b) => <Link key={b} href={modul.sekme.find((s) => s.birim === b)!.href} aria-current={b === birim ? "true" : undefined} className="anahtar-oge">{b}</Link>)}</span> : null}
              {sekmeler.map((s) => {
                const secili = sekmeAcik(s);
                return (
                  <Link key={s.href} href={s.href} aria-current={secili ? "page" : undefined}
                    className={cn("relative flex h-11 shrink-0 items-center gap-1.5 px-2 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy",
                      secili && "font-medium text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-navy")}>
                    <s.ikon className={cn("size-4", secili ? "text-navy" : "")} aria-hidden />{s.ad}
                  </Link>
                );
              })}
            </nav>
            {/* İnsan Kaynakları ekranları kendi ana düğmesini buraya koyar (components/ik-dugme.tsx). */}
            {birim ? <span id="modul-dugme" className="shrink-0 empty:hidden" /> : null}
            {/* Ekranda tek turuncu düğme: Yeni Kayıt. Yalnız Satış modülünde, sipariş açabilen rollerde; yeni kayıt sayfasının kendisinde görünmez. */}
            {yeniKayit ? <Link href="/yeni" aria-hidden={yol === "/yeni" ? true : undefined} tabIndex={yol === "/yeni" ? -1 : undefined} className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] bg-primary px-3 text-sm font-medium text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)] hover:bg-primary/90", yol === "/yeni" && "invisible")}>
              <Plus className="size-4" aria-hidden /><span className="max-sm:sr-only">Yeni Kayıt</span>
            </Link> : null}
          </div>
        ) : null}
      </div>
      <Palet ekranlar={EKRANLAR} />
    </header>
  );
}

// Yoğun tablo ekranları telefonda açılmaz: orada okunmaz ve yanlış dokunuşa açıktır.
// Telefonda yerine kısa bir not ve telefona uygun ekranların bağlantıları görünür.
import Link from "next/link";
import { Monitor } from "lucide-react";

/** `telefon` verilirse telefonda not yerine o görünür: ekranın telefona göre kurulmuş hali. */
export function YalnizMasaustu({ ad, yerine, telefon, children }: { ad: string; yerine: { href: string; ad: string }[]; telefon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      {telefon ? <div className="md:hidden">{telefon}</div> :
      <section aria-label={`${ad} bilgisayarda kullanılır`} className="rounded-2xl bg-yuz px-5 py-8 text-center shadow-kabarik-kucuk md:hidden">
        <span aria-hidden className="mx-auto grid size-11 place-items-center rounded-2xl bg-navy-soft text-navy"><Monitor className="size-5" /></span>
        <h1 className="mt-3 t-sayfa">{ad}</h1>
        <p className="mx-auto mt-1 max-w-xs t-yan">Bu ekran bilgisayarda ya da tablette kullanılır. Telefonda şunlar var:</p>
        <ul className="mx-auto mt-4 grid max-w-xs gap-2">
          {yerine.map((y) => <li key={y.href}><Link href={y.href} className="flex h-11 items-center justify-center rounded-md bg-navy px-5 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2">{y.ad}</Link></li>)}
        </ul>
      </section>}
      <div className="max-md:hidden">{children}</div>
    </>
  );
}

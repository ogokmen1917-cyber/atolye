"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Factory, Home, Layers, LogOut, Truck, Wallet, Wrench } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

// Menü işin akış sırasındadır: iş Satış'ta başlar, Üretim, Sevkiyat ve Montaj'dan geçer.
const MENU = [
  { href: "/ana", ad: "Ana Sayfa", ikon: Home },
  { href: "/satis", ad: "Satış", ikon: Wallet },
  { href: "/uretim", ad: "Üretim", ikon: Factory },
  { href: "/sevk", ad: "Sevkiyat", ikon: Truck },
  { href: "/montaj", ad: "Montaj", ikon: Wrench },
  { href: "/urun", ad: "Ürün Kartları", ikon: Layers },
  { href: "/depo", ad: "Depo", ikon: Boxes },
];
const SATIS = ["/satis", "/yeni", "/siparis", "/survey", "/hakedis", "/musteri"];

export function UstMenu({ ad }: { ad: string }) {
  const yol = usePathname();
  const bas = ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
  const icinde = (h: string) => yol === h || yol.startsWith(h + "/");
  return (
    <header className="sticky top-0 z-40 border-b-2 border-primary bg-ink text-white">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-4 px-4 max-md:pb-2 md:h-16 md:flex-nowrap lg:px-9">
        <Link href="/ana" aria-label="AtOlye ana sayfa" className="flex h-12 items-center max-md:flex-1">
          <Logo className="text-xl" />
        </Link>
        <nav aria-label="Ana menü" className="flex flex-1 gap-1 overflow-x-auto [scrollbar-width:none] max-md:order-3 max-md:basis-full">
          {MENU.map(({ href, ad, ikon: Ikon }) => {
            const acik = href === "/satis" ? SATIS.some(icinde) : icinde(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={acik ? "page" : undefined}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white/75 hover:text-white max-md:px-2.5",
                  acik && "bg-primary/20 text-white",
                )}
              >
                <Ikon className={cn("size-[18px]", acik && "text-primary")} aria-hidden />
                {ad}
              </Link>
            );
          })}
        </nav>
        <form action={cikisYap} className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-sm font-semibold" title={ad}>
            {bas}
          </span>
          <button
            type="submit"
            aria-label="Çıkış yap"
            title="Çıkış Yap"
            className="grid size-9 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
          >
            <LogOut className="size-[18px]" aria-hidden />
          </button>
        </form>
      </div>
    </header>
  );
}

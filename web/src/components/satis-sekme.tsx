"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const SEKME = [
  { href: "/satis", ad: "İş Listesi" },
  { href: "/survey", ad: "Survey" },
  { href: "/hakedis", ad: "Hakediş" },
  { href: "/musteri", ad: "Müşteri ve İstasyonlar" },
  { href: "/fiyat", ad: "Fiyat Listeleri" },
];

/** Satış modülünün alt menüsü. */
export function SatisSekme() {
  const yol = usePathname();
  return (
    <nav aria-label="Satış bölümleri" className="-mt-2 mb-5 flex gap-1 overflow-x-auto border-b [scrollbar-width:none]">
      {SEKME.map((s) => {
        const acik = yol === s.href || yol.startsWith(s.href + "/");
        return (
          <Link key={s.href} href={s.href} aria-current={acik ? "page" : undefined}
            className={cn("-mb-px flex h-11 shrink-0 items-center border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground hover:text-foreground", acik && "border-primary text-foreground")}>
            {s.ad}
          </Link>
        );
      })}
    </nav>
  );
}

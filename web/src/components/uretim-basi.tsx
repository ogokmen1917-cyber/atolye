// Üretim ekranlarının ortak başlığı: üç görünüm arasında geçiş ve Üretim Raporu.
import Link from "next/link";
import { ChartColumn, Factory, List, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

const GORUNUM = [
  { k: "siparis", ad: "Siparişe Göre", href: "/uretim", ikon: List },
  { k: "bolum", ad: "Bölüme Göre", href: "/uretim?g=bolum", ikon: Factory },
  { k: "usta", ad: "Usta Ekranı", href: "/uretim/bolum", ikon: Wrench },
] as const;

export function UretimBasi({ secili, alt, children }: { secili: "siparis" | "bolum" | "usta"; alt?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="t-sayfa">Üretim</h1>
        {alt ? <p className="t-yan">{alt}</p> : null}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-2.5 max-sm:w-full">
        {children}
        <nav aria-label="Görünüm" className="flex gap-0.5 rounded-[22px] bg-yuz p-1 shadow-gomuk max-sm:flex-1">
          {GORUNUM.map((g) => (
            <Link key={g.k} href={g.href} aria-current={secili === g.k ? "page" : undefined}
              className={cn("flex h-9 items-center justify-center gap-1.5 rounded-[18px] px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy max-sm:flex-1 max-sm:px-2", secili === g.k ? "bg-navy text-white" : "text-muted-foreground hover:text-foreground")}>
              <g.ikon className="size-4 max-sm:hidden" aria-hidden />{g.ad}
            </Link>
          ))}
        </nav>
        <Link href="/uretim/rapor" className="flex h-10 items-center gap-2 rounded-[20px] bg-navy-soft px-4 text-sm font-medium text-[#1F2A44] shadow-kabarik-kucuk outline-none hover:bg-navy-soft/80 focus-visible:ring-2 focus-visible:ring-navy">
          <ChartColumn className="size-4" aria-hidden />Üretim Raporu
        </Link>
      </div>
    </header>
  );
}

// Üretim ekranlarının ortak başlığı: üç görünüm arasında geçiş. Siparişe Göre tablosundaki koyu çubukla aynı görünür; Üretim Raporu üst menüdedir.
import Link from "next/link";
import { cn } from "@/lib/utils";

const GORUNUM = [
  { k: "siparis", ad: "Siparişe Göre", href: "/uretim" },
  { k: "bolum", ad: "Bölüme Göre", href: "/uretim?g=bolum" },
  { k: "usta", ad: "Usta Ekranı", href: "/uretim/bolum" },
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
        <nav aria-label="Görünüm" className="anahtar max-sm:w-full">
          {GORUNUM.map((g) => (
            <Link key={g.k} href={g.href} aria-current={secili === g.k ? "page" : undefined}
              className="anahtar-oge justify-center max-sm:flex-1 max-sm:px-2">
              {g.ad}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

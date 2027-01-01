// Telefondaki ana ekran: kişinin işi, hazır olanlar üstte, hazır olmayanlar altta. Özet kutusu, süzgeç ve açıklama yok.
// Yalnız telefonda görünür (md:hidden); masaüstündeki tablo ve pano aynı veriden çizilir.
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type TelSatir = {
  id: number | string; href: string; no: string; ad: string;
  /** İkinci satır: il, ekip, gün gibi kısa bilgi. */
  alt?: string;
  /** Üçüncü satır: işin ne olduğu. */
  detay?: string;
  /** Sağdaki sayı ("9 / 14") ve altındaki kısa etiket ("parça hazır"). */
  sayi?: string; sayiAd?: string; uyari?: string;
  /** Satırın tek işi: Yükle, Ziyaret Yaz gibi. Verilmezse satıra dokununca `href` açılır. */
  eylem?: { href: string; ad: string };
  /** Satırın altında, tam genişlikte duran düğmeler. */
  alti?: React.ReactNode;
};
export type TelGrup = { baslik: string; ton: "hazir" | "degil" | "duz"; satirlar: TelSatir[]; bos?: string };
const TON = { hazir: "bg-done", degil: "bg-warn", duz: "bg-navy" };

export function TelListe({ gruplar }: { gruplar: TelGrup[] }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:hidden">
      {gruplar.map((g) => (
        <section key={g.baslik} aria-label={g.baslik}>
          <p className="mb-1.5 flex items-center gap-2 px-1 text-sm font-semibold"><i aria-hidden className={cn("size-2 rounded-full", TON[g.ton])} />{g.baslik}<span className="sayi font-normal text-muted-foreground">{g.satirlar.length}</span></p>
          <ul className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
            {g.satirlar.map((x) => (
              <li key={x.id} className="relative flex min-h-16 flex-wrap items-center gap-3 border-b border-(--satir-cizgi) px-3.5 py-2 last:border-b-0">
                <Link href={x.href} aria-label={`${x.no} ${x.ad}`} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" />
                <span className="w-0 min-w-0 flex-1">
                  <span className="block truncate font-medium"><span className="sayi font-semibold text-primary">{x.no}</span> · {x.ad}</span>
                  {x.alt ? <span className="block truncate t-yan">{x.alt}</span> : null}
                  {x.detay ? <span className="block truncate t-kucuk">{x.detay}</span> : null}
                  {x.uyari ? <span className="block truncate text-sm font-medium text-late">{x.uyari}</span> : null}
                </span>
                {x.sayi ? <span className="shrink-0 text-right leading-tight"><b className="sayi block text-base font-semibold">{x.sayi}</b>{x.sayiAd ? <span className="t-kucuk">{x.sayiAd}</span> : null}</span> : null}
                {x.eylem ? <Link href={x.eylem.href} className="dugme relative z-10 inline-flex shrink-0 items-center rounded-md bg-navy px-3.5 text-white">{x.eylem.ad}</Link> : <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />}
                {x.alti ? <span className="relative z-10 flex basis-full gap-2 pb-1 [&>*]:flex-1 [&>*]:justify-center">{x.alti}</span> : null}
              </li>
            ))}
            {!g.satirlar.length ? <li className="px-4 py-6 text-center t-yan">{g.bos ?? "Yok."}</li> : null}
          </ul>
        </section>
      ))}
    </div>
  );
}

// İl ve ilçe süzgeci. Sipariş ve istasyon tablolarının üstünde aynı biçimde durur; seçim yapılınca liste kendiliğinden süzülür.
import Link from "next/link";
import { X } from "lucide-react";
import { OtoSec } from "@/components/oto-sec";
import { adres } from "@/lib/liste";
import { baslik } from "@/lib/satis";
import { cn } from "@/lib/utils";

export type IlSorgu = { il?: string; ilce?: string };
type Yer = { il: string | null; ilce?: string | null };
const SEC = "h-10 max-w-44 rounded-[10px] bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy";
const sirala = (L: (string | null | undefined)[]) => [...new Set(L.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, "tr"));

/** Seçili il ve ilçeye uyan satırlar. İl seçilmeden ilçe dikkate alınmaz. */
export function ilSuz<T extends Yer>(L: T[], p: IlSorgu): T[] {
  return p.il ? L.filter((x) => x.il === p.il && (!p.ilce || x.ilce === p.ilce)) : L;
}

/** `sakla`: adreste korunacak öteki süzgeçler (sekme, arama, sıralama). Sayfa numarası bilerek taşınmaz; süzünce ilk sayfaya dönülür. */
export function IlSuzgec<T extends Yer>({ yol, satirlar, p, sakla, className }: { yol: string; satirlar: T[]; p: IlSorgu; sakla?: Record<string, string | undefined>; className?: string }) {
  const iller = sirala(satirlar.map((x) => x.il)), ilceler = p.il ? sirala(satirlar.filter((x) => x.il === p.il).map((x) => x.ilce)) : [];
  if (iller.length < 2 && !p.il) return null;
  return (
    <form action={yol} role="search" aria-label="İl ve ilçeye göre süz" className={cn("flex flex-wrap items-center gap-2", className)}>
      {Object.entries(sakla ?? {}).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      <OtoSec name="il" deger={p.il ?? ""} etiket="İl" sifirla="ilce" className={SEC}>
        <option value="">Tüm İller</option>
        {iller.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
      </OtoSec>
      <OtoSec name="ilce" deger={p.il ? p.ilce ?? "" : ""} etiket="İlçe" className={cn(SEC, !p.il && "text-muted-foreground")}>
        <option value="">{p.il ? "Tüm İlçeler" : "Önce il seç"}</option>
        {ilceler.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
      </OtoSec>
      {p.il ? <Link href={adres(yol, { ...sakla })} className="inline-flex h-10 items-center gap-1 rounded-[10px] px-2.5 text-sm text-muted-foreground hover:bg-tile"><X className="size-4" aria-hidden />Temizle</Link> : null}
      <noscript><button type="submit" className="h-10 rounded-[10px] bg-navy px-4 text-sm font-medium text-white">Süz</button></noscript>
    </form>
  );
}

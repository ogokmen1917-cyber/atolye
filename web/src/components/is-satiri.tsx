import Link from "next/link";
import { BadgeCheck, Banknote, CalendarCheck, ChevronRight, Factory, PackageCheck, Truck, UserPlus, Wrench, type LucideIcon } from "lucide-react";
import { Etiket, Ilerleme, Yuvarlak, type Ton } from "@/components/parca";
import { cn } from "@/lib/utils";
import { TESLIM_AD, baslik, durum, katHex, kisaAd, sendenMi, tarih, type Is } from "@/lib/satis";

const IKON: Record<string, LucideIcon> = { survey: CalendarCheck, onay: BadgeCheck, uretim: Factory, sevk: Truck, montaj: Wrench, kargo: PackageCheck, hakedis: Banknote };

export function IsListesi({ children }: { children: React.ReactNode }) {
  return <ul className="grid gap-1.5">{children}</ul>;
}

/**
 * Bir siparişin liste satırı. Satırın tamamı sipariş sayfasına gider.
 * `etiket` verilmezse işin aşamasından üretilir; `children` verilirse sağdaki ikonun yerine o işlem konur.
 * `termin` verilirse tarih sütununda müşteri termini yerine o tarih gösterilir (Üretim'de iç üretim termini).
 */
export type SatirTermin = { gun: string | null; gecikti: boolean; ipucu: string };
export function IsSatiri({ is: x, etiket, termin, children }: { is: Is; etiket?: { ton: Ton; ad: string }; termin?: SatirTermin; children?: React.ReactNode }) {
  const e = etiket ?? durum(x);
  const senden = sendenMi(x);
  const gun = termin ? termin.gun : x.termin;
  const Ikon = senden ? (IKON[x.asama] ?? ChevronRight) : x.asama === "montaj" && !x.montaj_ekip ? UserPlus : ChevronRight;
  return (
    <li className="relative grid min-h-[54px] grid-cols-[6px_minmax(0,1fr)_auto] items-center gap-x-3.5 overflow-hidden rounded-[14px] bg-row pr-3 text-sm shadow-[0_1px_0_rgb(17_18_20/0.05)] hover:ring-1 hover:ring-border md:grid-cols-[6px_130px_minmax(0,1.6fr)_170px_170px_84px_auto]">
      <i aria-hidden className="self-stretch" style={{ background: katHex(x.kategori) }} />
      <span className="font-semibold text-primary max-md:hidden">{x.no}</span>
      <div className="min-w-0 py-2">
        <Link href={`/siparis/${x.siparis_id}`} className="block truncate font-medium after:absolute after:inset-0">
          <span className="font-semibold text-primary md:hidden">{x.no} · </span>
          {kisaAd(x.bayi)}
        </Link>
        <span className="block truncate text-[12.5px] text-muted-foreground">{[baslik(x.il), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</span>
        <span className="mt-1 inline-flex md:hidden"><Etiket ton={e.ton}>{e.ad}</Etiket></span>
      </div>
      <div className="max-md:hidden"><Ilerleme hazir={x.parca_hazir ?? 0} toplam={x.parca_toplam ?? 0} /></div>
      <div className="max-md:hidden"><Etiket ton={e.ton}>{e.ad}</Etiket></div>
      <div className={cn("whitespace-nowrap max-md:hidden", termin?.gecikti && "font-medium text-late")} title={termin?.ipucu}>
        {tarih(gun) ?? <span className="text-[12.5px] text-muted-foreground">Termin yok</span>}
      </div>
      <div className="relative z-10 flex items-center">{children ?? <Yuvarlak ikon={Ikon} ton={senden ? "turuncu" : "duz"} className="pointer-events-none" />}</div>
    </li>
  );
}

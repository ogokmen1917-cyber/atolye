import Link from "next/link";
import { BadgeCheck, Banknote, CalendarCheck, ChevronRight, Factory, PackageCheck, Phone, Truck, UserPlus, Wrench, type LucideIcon } from "lucide-react";
import { Etiket, Ilerleme, Yuvarlak, type Ton } from "@/components/parca";
import { SipNo } from "@/components/tablo";
import { cn } from "@/lib/utils";
import { TESLIM_AD, baslik, bugunTr, durum, kalanGun, katHex, kisaAd, sendenMi, tarih, type Is } from "@/lib/satis";

export const ASAMA_IKON: Record<string, LucideIcon> = { survey: CalendarCheck, onay: BadgeCheck, uretim: Factory, sevk: Truck, montaj: Wrench, kargo: PackageCheck, hakedis: Banknote };

export function IsListesi({ children }: { children: React.ReactNode }) {
  return <ul className="overflow-hidden rounded-2xl bg-[#FFFFFF] shadow-kabarik">{children}</ul>;
}

/**
 * Bir siparişin liste satırı. Satırın tamamı sipariş sayfasına gider.
 * `etiket` verilmezse işin aşamasından üretilir; `children` verilirse sağdaki ikonun yerine o işlem konur.
 * `termin` verilirse tarih sütununda müşteri termini yerine o tarih gösterilir (Üretim'de iç üretim termini).
 * `yer` üretimdeki işin hangi bölümde olduğunu yazar.
 */
export type SatirTermin = { gun: string | null; gecikti: boolean; ipucu: string };
/** İşin şu an nerede olduğu, durum etiketinin söylemediği kadarıyla: üretimde bölüm, montajda ekip ve randevu, kargoda takip no. */
export function nerede(x: Is, yer?: string): string | null {
  if (x.asama === "uretim") return yer ?? null;
  if (x.asama === "montaj" && x.montaj_ekip) return [baslik(x.montaj_ekip), tarih(x.montaj_randevu)].filter(Boolean).join(" · ");
  if (x.asama === "kargo" && x.kargo_no) return x.kargo_no;
  return null;
}
export function IsSatiri({ is: x, etiket, termin, yer, children }: { is: Is; etiket?: { ton: Ton; ad: string }; termin?: SatirTermin; yer?: string; children?: React.ReactNode }) {
  const e = etiket ?? durum(x);
  const senden = sendenMi(x);
  const gun = termin ? termin.gun : x.termin;
  const kalan = x.asama === "hakedis" ? null : kalanGun(gun, bugunTr());
  const gecikti = termin ? termin.gecikti : kalan !== null && kalan < 0;
  const yerde = nerede(x, yer);
  const Ikon = senden ? (ASAMA_IKON[x.asama] ?? ChevronRight) : x.asama === "montaj" && !x.montaj_ekip ? UserPlus : ChevronRight;
  return (
    <li className="relative grid min-h-[52px] grid-cols-[6px_minmax(0,1fr)_auto] items-center gap-x-3.5 border-b border-background pr-4 last:border-b-0 hover:bg-yuz md:grid-cols-[6px_112px_minmax(0,1.5fr)_170px_190px_104px_auto] xl:grid-cols-[6px_112px_minmax(0,1.5fr)_170px_190px_104px_minmax(0,1fr)_auto]">
      <i aria-hidden className="self-stretch" style={{ background: katHex(x.kategori) }} />
      <span className="sayi leading-tight font-semibold text-primary max-md:hidden"><SipNo no={x.no} /></span>
      <div className="min-w-0 py-1.5">
        <Link href={`/siparis/${x.siparis_id}`} className="block truncate font-medium after:absolute after:inset-0">
          <span className="sayi font-semibold text-primary md:hidden">{x.no} · </span>
          {kisaAd(x.bayi)}
        </Link>
        <span className="block truncate t-yan">{[baslik(x.il), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</span>
        <span className="mt-1 inline-flex md:hidden"><Etiket ton={e.ton}>{e.ad}</Etiket></span>
      </div>
      <div className="min-w-0 max-md:hidden">
        <Ilerleme hazir={x.parca_hazir ?? 0} toplam={x.parca_toplam ?? 0} />
        {yerde ? <span className="block truncate t-yan" title={yerde}>{yerde}</span> : null}
      </div>
      <div className="max-md:hidden"><Etiket ton={e.ton}>{e.ad}</Etiket></div>
      <div className="whitespace-nowrap max-md:hidden" title={termin?.ipucu}>
        {gun ? (
          <>
            <span className={cn("sayi block text-sm font-medium", gecikti && "text-late")}>{tarih(gun)}</span>
            {kalan !== null ? <span className={cn("block t-yan", kalan < 0 ? "text-late" : kalan <= 3 && "text-[#B93A0C]")}>{kalan < 0 ? `${-kalan} gün gecikti` : kalan === 0 ? "bugün" : `${kalan} gün`}</span> : null}
          </>
        ) : <span className="t-yan">Termin yok</span>}
      </div>
      <div className="flex min-w-0 items-center gap-2 text-sm max-xl:hidden">
        {x.telefon ? <a href={`tel:${x.telefon.replace(/[^\d+]/g, "")}`} aria-label={`${x.yetkili ? baslik(x.yetkili) : kisaAd(x.bayi)} ara: ${x.telefon}`} title={x.telefon} className="relative z-10 grid size-8 shrink-0 place-items-center rounded-[10px] bg-navy-soft text-navy outline-none focus-visible:ring-2 focus-visible:ring-navy"><Phone className="size-4" aria-hidden /></a> : <span aria-hidden className="size-8 shrink-0" />}
        {x.yetkili ? <span className="truncate">{baslik(x.yetkili)}</span> : <span className="truncate text-late">Yetkili girilmedi</span>}
      </div>
      <div className="relative z-10 flex items-center">{children ?? <Yuvarlak ikon={Ikon} ton={senden ? "turuncu" : "duz"} className="pointer-events-none" />}</div>
    </li>
  );
}

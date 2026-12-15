// Tablo altyapısı. Sipariş listesi, hakediş, survey ve fiyat listesi aynı parçalardan kurulur:
// aynı başlık satırı, aynı hizalama, aynı sayı yazımı. Giriş yapılan tablo için giris-tablo.tsx.
import Link from "next/link";
import { cn } from "@/lib/utils";

export type Tip = "metin" | "sip" | "sayi" | "para";
export type Sutun<T> = {
  k: string;
  ad: string;
  /** Başlık hücresinde `ad` yerine gösterilecek içerik (sıralama bağlantısı gibi). */
  bas?: React.ReactNode;
  /** Sütun genişliği, grid ölçüsüyle: "120px", "minmax(0,1fr)". */
  en: string;
  /** sayi ve para sağa yaslanır ve eş aralıklı yazılır; sip turuncu sipariş numarasıdır. */
  tip?: Tip;
  hucre: (x: T) => React.ReactNode;
  /** Toplam satırındaki değer. Hiçbir sütunda yoksa toplam satırı çizilmez. */
  ayak?: React.ReactNode;
};

/** Ortak sınıflar; giriş tablosu da bunları kullanır. Kenar boşluğu ızgaranın kendisindedir; satırlar eksi kenarla
 * kenara kadar uzar. Boşluk doğrudan alt ızgara satırına verilirse ilk ve son sütun o kadar daralır. */
export const STIL = {
  kap: "overflow-x-auto rounded-2xl bg-[#FFFFFF] text-sm shadow-kabarik-kucuk",
  bas: "col-span-full grid grid-cols-subgrid items-center gap-x-3 border-b border-background -mx-5 px-5 py-1.5 t-kucuk font-medium",
  grup: "col-span-full -mx-5 border-b border-background bg-[#F7F6F2] px-5 py-1 t-kucuk font-medium",
  satir: "relative col-span-full grid grid-cols-subgrid items-center gap-x-3 border-b border-background -mx-5 px-5 py-1 last:border-b-0 min-h-10",
  ayak: "col-span-full grid grid-cols-subgrid items-center gap-x-3 border-t-2 border-background -mx-5 px-5 py-2 font-medium",
  bos: "col-span-full px-5 py-10 text-center t-yan",
};
export const hucreSinif = (tip: Tip | undefined) =>
  cn("min-w-0", (tip === "sayi" || tip === "para") && "sayi text-right whitespace-nowrap", tip === "sip" && "sayi font-semibold leading-tight text-primary");
/** Sipariş numarası ya da ürün kodu. Yalnız bölü işaretinden alt satıra geçer; numara ortasından kırılmaz. Birleşik numara ("SIP-15426/SIP-15582") dar sütunda bölü işaretinden alt satıra geçer; komşu sütunun üstüne binmez. */
export function SipNo({ no }: { no: string }) {
  const P = no.split("/");
  return <span title={no}>{P.map((x, i) => <span key={i} className="whitespace-nowrap">{x}{i < P.length - 1 ? <>/<wbr /></> : null}</span>)}</span>;
}
export const izgara = (S: { en: string }[]) => ({ gridTemplateColumns: S.map((s) => s.en).join(" ") });

/**
 * Salt okunur tablo. `href` verilirse satırın tamamı o sayfaya gider; hücredeki düğmeler `relative z-10` ile üstte kalır.
 * `grup` verilirse art arda aynı gruptaki satırların üstüne grup adı ve sayısı yazılır.
 */
export function Tablo<T>({ ad, sutunlar, satirlar, anahtar, href, grup, grupSayi, bos, enAz = 720 }: {
  ad: string; sutunlar: Sutun<T>[]; satirlar: T[]; anahtar: (x: T) => string | number;
  href?: (x: T) => { yol: string; ad: string } | undefined; grup?: (x: T) => string;
  /** Grup başlığındaki sayı; verilmezse tablodaki satır sayısı yazılır. Listenin yalnız başı gösterilirken toplamı yazmak için. */
  grupSayi?: (grup: string) => React.ReactNode; bos: React.ReactNode; enAz?: number;
}) {
  const sayim = new Map<string, number>();
  if (grup) for (const x of satirlar) sayim.set(grup(x), (sayim.get(grup(x)) ?? 0) + 1);
  const ayakVar = sutunlar.some((s) => s.ayak != null);
  return (
    <div role="table" aria-label={ad} className={STIL.kap}>
      <div className="grid px-5" style={{ ...izgara(sutunlar), minWidth: enAz }}>
        <div role="row" className={STIL.bas}>
          {sutunlar.map((s) => <span key={s.k} role="columnheader" className={cn((s.tip === "sayi" || s.tip === "para") && "text-right")}>{s.bas ?? s.ad}</span>)}
        </div>
        {satirlar.map((x, i) => {
          const g = grup?.(x);
          const baslik = g != null && (i === 0 || grup!(satirlar[i - 1]) !== g);
          const git = href?.(x);
          return (
            <div key={anahtar(x)} className="contents">
              {baslik ? <div role="row" className={STIL.grup}><span role="cell">{g} · {grupSayi ? grupSayi(g!) : <span className="sayi">{sayim.get(g!)}</span>}</span></div> : null}
              <div role="row" className={cn(STIL.satir, git && "hover:bg-yuz")}>
                {git ? <Link href={git.yol} aria-label={git.ad} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" /> : null}
                {sutunlar.map((s) => { const v = s.hucre(x); return <span key={s.k} role="cell" className={hucreSinif(s.tip)}>{s.tip === "sip" && typeof v === "string" ? <SipNo no={v} /> : v}</span>; })}
              </div>
            </div>
          );
        })}
        {!satirlar.length ? <div role="row" className={STIL.bos}><span role="cell">{bos}</span></div> : null}
        {ayakVar && satirlar.length ? (
          <div role="row" className={STIL.ayak}>
            {sutunlar.map((s) => <span key={s.k} role="cell" className={hucreSinif(s.tip === "sip" ? "metin" : s.tip)}>{s.ayak}</span>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

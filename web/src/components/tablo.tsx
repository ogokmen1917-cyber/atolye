// Tablo altyapısı. Sipariş listesi, hakediş, survey ve fiyat listesi aynı parçalardan kurulur:
// aynı başlık satırı, aynı hizalama, aynı sayı yazımı. Giriş yapılan tablo için giris-tablo.tsx.
import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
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
  /** Sıralama değeri. Verilirse başlığa tıklanınca tablo bu sütuna göre A'dan Z'ye, bir daha tıklanınca Z'den A'ya sıralanır. */
  sirala?: (x: T) => string | number | null | undefined;
  /** Toplam satırındaki değer. Hiçbir sütunda yoksa toplam satırı çizilmez. */
  ayak?: React.ReactNode;
};

/** Ortak sınıflar; giriş tablosu da bunları kullanır. Kenar boşluğu ızgaranın kendisindedir; satırlar eksi kenarla
 * kenara kadar uzar. Boşluk doğrudan alt ızgara satırına verilirse ilk ve son sütun o kadar daralır. */
export const STIL = {
  kap: "overflow-x-auto rounded-2xl bg-card text-sm shadow-kabarik-kucuk",
  bas: "col-span-full grid grid-cols-subgrid items-center gap-x-3 border-b border-border -mx-5 px-5 py-2 t-kucuk font-medium",
  grup: "col-span-full -mx-5 max-md:-mx-4 max-md:px-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-t-2 border-t-foreground border-b border-b-border bg-warn-soft px-5 py-2 text-foreground",
  grupAlt: "relative col-span-full -mx-5 max-md:-mx-4 max-md:px-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-(--satir-cizgi) bg-background px-5 py-2 t-etiket",
  satir: "relative col-span-full grid grid-cols-subgrid items-center gap-x-3 border-b border-(--satir-cizgi) -mx-5 px-5 py-1.5 last:border-b-0 min-h-11",
  /** Telefonda satır karta döner: başlık satırı gizlenir, her hücre kendi sütun adını üstünde taşır, geniş sütun tam satır olur. */
  telSatir: "max-md:flex max-md:flex-wrap max-md:items-start max-md:gap-x-5 max-md:gap-y-1.5 max-md:py-3",
  telHucre: "max-md:empty:hidden max-md:text-left max-md:before:block max-md:before:text-xs max-md:before:font-normal max-md:before:text-muted-foreground max-md:before:content-[attr(data-ad)]",
  ayak: "col-span-full grid grid-cols-subgrid items-center gap-x-3 border-t border-border bg-tile -mx-5 px-5 py-2.5 font-semibold",
  bos: "col-span-full px-5 py-10 text-center t-yan",
};
export const hucreSinif = (tip: Tip | undefined) =>
  cn("min-w-0 [overflow-wrap:anywhere]", (tip === "sayi" || tip === "para") && "sayi text-right whitespace-nowrap", tip === "sip" && "sayi overflow-hidden font-semibold leading-tight text-primary");
/** Sipariş numarası ya da ürün kodu. Yalnız bölü işaretinden alt satıra geçer; numara ortasından kırılmaz. Birleşik numara ("SIP-15426/SIP-15582") dar sütunda bölü işaretinden alt satıra geçer; komşu sütunun üstüne binmez. */
export function SipNo({ no }: { no: string }) {
  const P = no.split("/");
  return <span title={no}>{P.map((x, i) => <span key={i} className="whitespace-nowrap">{x}{i < P.length - 1 ? <>/<wbr /></> : null}</span>)}</span>;
}
/** Adres çubuğundaki `sira` değerine göre sıralar: "il" A'dan Z'ye, "-il" Z'den A'ya. Boş değerler her iki yönde sonda kalır. */
export function sirali<T>(L: T[], S: Sutun<T>[], sira?: string): T[] {
  const ters = !!sira?.startsWith("-"), f = S.find((s) => s.k === (ters ? sira!.slice(1) : sira))?.sirala;
  if (!f) return L;
  const bos = (v: unknown) => v == null || v === "";
  return [...L].sort((a, b) => {
    const x = f(a), y = f(b);
    if (bos(x) || bos(y)) return bos(x) === bos(y) ? 0 : bos(x) ? 1 : -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr", { numeric: true, sensitivity: "base" });
    return ters ? -c : c;
  });
}
export const izgara = (S: { en: string }[]) => ({ gridTemplateColumns: S.map((s) => s.en).join(" ") });

/**
 * Salt okunur tablo. `href` verilirse satırın tamamı o sayfaya gider; hücredeki düğmeler `relative z-10` ile üstte kalır.
 * `grup` verilirse art arda aynı gruptaki satırların üstüne grup adı ve sayısı yazılır.
 */
export function Tablo<T>({ ad, sutunlar, satirlar, anahtar, href, grup, grupSayi, grupRenk, grupSag, grupAlt, bos, enAz = 720, sira, siraGit }: {
  ad: string; sutunlar: Sutun<T>[]; satirlar: T[]; anahtar: (x: T) => string | number;
  href?: (x: T) => { yol: string; ad: string } | undefined; grup?: (x: T) => string;
  /** Grup başlığındaki sayı; verilmezse tablodaki satır sayısı yazılır. Listenin yalnız başı gösterilirken toplamı yazmak için. */
  grupSayi?: (grup: string) => React.ReactNode;
  /** Grup bandında adın solundaki küçük kare rengi, sağdaki düğme alanı ve grubun son satırının altındaki satır. */
  grupRenk?: (grup: string) => string; grupSag?: (grup: string) => React.ReactNode; grupAlt?: (grup: string) => React.ReactNode; bos: React.ReactNode; enAz?: number;
  /** Geçerli sıralama ("il" ya da "-il") ve yeni sıralamanın adresi. İkisi de verilirse `sirala` tanımlı sütunların başlığı tıklanır olur. */
  sira?: string; siraGit?: (s: string | undefined) => string;
}) {
  const sayim = new Map<string, number>();
  if (grup) for (const x of satirlar) sayim.set(grup(x), (sayim.get(grup(x)) ?? 0) + 1);
  const ayakVar = sutunlar.some((s) => s.ayak != null);
  return (
    <div role="table" aria-label={ad} className={STIL.kap}>
      <div className="grid px-5 max-md:min-w-0! max-md:grid-cols-1! max-md:px-4" style={{ ...izgara(sutunlar), minWidth: enAz }}>
        <div role="row" className={cn(STIL.bas, "max-md:hidden")}>
          {sutunlar.map((s) => {
            const sag = s.tip === "sayi" || s.tip === "para", yon = sira === s.k ? "artan" : sira === "-" + s.k ? "azalan" : null;
            const Ok = yon === "artan" ? ArrowUp : yon === "azalan" ? ArrowDown : ChevronsUpDown;
            return (
              <span key={s.k} role="columnheader" aria-sort={yon === "artan" ? "ascending" : yon === "azalan" ? "descending" : undefined} className={cn(sag && "text-right")}>
                {s.sirala && siraGit && !s.bas ? (
                  <Link href={siraGit(yon === "artan" ? "-" + s.k : yon === "azalan" ? undefined : s.k)} scroll={false} title={yon === "artan" ? "Z'den A'ya sırala" : yon === "azalan" ? "Sıralamayı kaldır" : "A'dan Z'ye sırala"}
                    className={cn("-my-1 inline-flex min-h-8 items-center gap-1 rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy", sag && "flex-row-reverse")}>
                    {s.ad}<Ok className={cn("size-3.5 shrink-0", !yon && "opacity-50")} aria-hidden />
                  </Link>
                ) : s.bas ?? s.ad}
              </span>
            );
          })}
        </div>
        {satirlar.map((x, i) => {
          const g = grup?.(x);
          const baslik = g != null && (i === 0 || grup!(satirlar[i - 1]) !== g);
          const git = href?.(x);
          return (
            <div key={anahtar(x)} className="contents">
              {baslik ? (
                <div role="row" className={cn(STIL.grup, i === 0 && "border-t-0")}>
                  <span role="cell" className="contents">
                    {grupRenk ? <i aria-hidden className="size-3 shrink-0 ring-1 ring-border" style={{ background: grupRenk(g!) }} /> : null}
                    <b className="text-sm font-semibold tracking-[0.045em] uppercase">{g}</b>
                    <span className="flex flex-wrap items-center gap-2 text-xs font-medium">{grupSayi ? grupSayi(g!) : <span className="rozet sayi bg-card px-1.5 py-0.5">{sayim.get(g!)}</span>}</span>
                    {grupSag ? <span className="relative z-10 ml-auto flex flex-wrap items-center gap-2.5">{grupSag(g!)}</span> : null}
                  </span>
                </div>
              ) : null}
              <div role="row" className={cn(STIL.satir, STIL.telSatir, "max-md:-mx-4 max-md:px-4", git && "hover:bg-tile")}>
                {git ? <Link href={git.yol} aria-label={git.ad} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" /> : null}
                {sutunlar.map((s, si) => { const v = s.hucre(x); return <span key={s.k} role="cell" data-ad={s.tip === "sip" || si === 0 ? undefined : s.ad || undefined} className={cn(hucreSinif(s.tip), STIL.telHucre, s.en.includes("fr") && "max-md:basis-full", (s.tip === "sip" || si === 0) && "max-md:text-base max-md:font-semibold")}>{s.tip === "sip" && typeof v === "string" ? <SipNo no={v} /> : v}</span>; })}
              </div>
              {g != null && grupAlt && (i === satirlar.length - 1 || grup!(satirlar[i + 1]) !== g) ? (() => { const alt = grupAlt(g); return alt ? <div role="row" className={STIL.grupAlt}><span role="cell" className="contents">{alt}</span></div> : null; })() : null}
            </div>
          );
        })}
        {!satirlar.length ? <div role="row" className={STIL.bos}><span role="cell">{bos}</span></div> : null}
        {ayakVar && satirlar.length ? (
          <div role="row" className={cn(STIL.ayak, STIL.telSatir, "max-md:-mx-4 max-md:px-4")}>
            {sutunlar.map((s, si) => <span key={s.k} role="cell" data-ad={si === 0 ? undefined : s.ad || undefined} className={cn(hucreSinif(s.tip === "sip" ? "metin" : s.tip), STIL.telHucre)}>{s.ayak}</span>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

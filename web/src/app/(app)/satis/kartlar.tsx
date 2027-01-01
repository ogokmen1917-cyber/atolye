// Açık Siparişler'in üstündeki kategori kartları ve satırdaki aşama çizgisi.
import Link from "next/link";
import { KatIkon } from "@/components/parca";
import { ASAMALAR, ASAMA_AD, ASAMA_RENK } from "@/lib/satis";
import { cn } from "@/lib/utils";

type Kart = { ad: string; renk: string; href: string; secili: boolean; sayi: number; gecikti: number; asama: { ad: string; renk: string; n: number }[] };

/** "12 gecikti" hapı. */
export const Gecikti = ({ n }: { n: number }) => <span className="rozet bg-late-soft text-late"><i aria-hidden className="size-[7px] rounded-full bg-current" /><span><span className="sayi">{n}</span> gecikti</span></span>;

/** Her kategori kendi renginde bir kart: iş sayısı, geciken, işlerin aşamalara dağılımı. Karta basınca liste o kategoriye süzülür. */
export function KategoriKartlari({ kartlar: tum, hepsi }: { kartlar: Kart[]; hepsi: { href: string; secili: boolean; sayi: number; gecikti: number } }) {
  // Beşten az işi olan kategoriler kendi kartını almaz; Hepsi kartının altında bağlantı olarak durur.
  const sirali = [...tum].sort((a, b) => b.sayi - a.sayi);
  const kartlar = sirali.filter((k, i) => k.sayi >= 5 || i === 0), kucuk = sirali.filter((k) => !kartlar.includes(k));
  return (
    <nav aria-label="Kategori" className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(var(--n),minmax(0,1fr))_minmax(200px,0.8fr)]" style={{ "--n": kartlar.length } as React.CSSProperties}>
      {kartlar.map((k) => {
        const dolu = k.asama.filter((a) => a.n);
        return (
          <Link key={k.ad} href={k.href} aria-current={k.secili ? "true" : undefined}
            className={cn("relative flex flex-col gap-2 overflow-hidden rounded-2xl bg-card py-3.5 pr-4 pl-5 shadow-kabarik-kucuk outline-none hover:shadow-kabarik focus-visible:ring-2 focus-visible:ring-navy", k.secili && "ring-[1.5px] ring-navy")}>
            <i aria-hidden className="absolute inset-y-0 left-0 w-[5px]" style={{ background: k.renk }} />
            <span className="flex items-center gap-2.5 t-bolum"><KatIkon kat={k.ad === "Diğer" ? null : k.ad} />{k.ad}</span>
            <span className="flex items-center justify-between gap-2">
              <b className="buyuk-sayi">{k.sayi}</b>
              {k.gecikti ? <Gecikti n={k.gecikti} /> : null}
            </span>
            <span aria-hidden className="flex h-[9px] gap-0.5 overflow-hidden rounded-sm bg-tile">
              {dolu.map((a) => <i key={a.ad} className="block h-full" style={{ flexGrow: a.n, background: a.renk }} />)}
            </span>
            <span className="flex flex-wrap gap-x-3.5 gap-y-1 t-kucuk">
              {dolu.map((a) => <span key={a.ad} className="whitespace-nowrap"><i aria-hidden className="mr-1.5 inline-block size-[9px] rounded-[2px]" style={{ background: a.renk }} />{a.ad} <b className="sayi text-foreground">{a.n}</b></span>)}
            </span>
          </Link>
        );
      })}
      <div className={cn("relative flex flex-col justify-center gap-1 rounded-2xl bg-card px-4 py-4 shadow-kabarik-kucuk hover:shadow-kabarik", hepsi.secili && "ring-[1.5px] ring-navy")}>
        <Link href={hepsi.href} aria-current={hepsi.secili ? "true" : undefined} className="flex flex-col gap-1 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-navy">
          <span className="text-sm text-muted-foreground">Hepsi</span>
          <b className="buyuk-sayi">{hepsi.sayi}</b>
          <span className="text-sm text-muted-foreground">{hepsi.gecikti ? <Gecikti n={hepsi.gecikti} /> : "Geciken yok"}</span>
        </Link>
        {kucuk.length ? (
          <span className="mt-1.5 flex flex-wrap gap-1.5 border-t border-border pt-2">
            {kucuk.map((k) => <Link key={k.ad} href={k.href} aria-current={k.secili ? "true" : undefined} className={cn("flex h-7 items-center gap-1.5 rounded-lg px-2 text-sm outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy", k.secili ? "bg-navy text-white" : "bg-tile")}><i aria-hidden className="size-2 rounded-full" style={{ background: k.renk }} />{k.ad} <span className="sayi">{k.sayi}</span></Link>)}
          </span>
        ) : null}
      </div>
    </nav>
  );
}

/** Yedi aşamalık çizgi: geçilen aşamalar gri, şu anki kendi renginde, kalanlar açık gri; yanında aşamanın adı. */
export function AsamaCizgi({ asama, gecikti }: { asama: string; gecikti: boolean }) {
  const i = ASAMALAR.findIndex(([k]) => k === asama);
  const ad = asama === "onay" ? "Onay" : ASAMA_AD[asama] ?? asama;
  return (
    <span className="flex items-center gap-2.5" title={`${ad}${i >= 0 ? ` · ${i + 1}/7` : ""}${gecikti ? " · gecikti" : ""}`}>
      <span aria-hidden className="flex items-center gap-[3px]">
        {ASAMALAR.map(([k], j) => <i key={k} className={cn("block h-1.5 w-3 rounded-[2px]", j < i ? "bg-cubuk-orta" : j > i && "bg-cubuk")} style={j === i ? { background: ASAMA_RENK[k] } : undefined} />)}
      </span>
      <span className="truncate font-medium">{ad}</span>
    </span>
  );
}

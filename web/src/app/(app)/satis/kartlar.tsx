// Açık Siparişler'in üstündeki kategori kartları ve satırdaki aşama çizgisi.
import Link from "next/link";
import { KatIkon } from "@/components/parca";
import { ASAMALAR, ASAMA_AD } from "@/lib/satis";
import { cn } from "@/lib/utils";

type Kart = { ad: string; renk: string; href: string; secili: boolean; sayi: number; gecikti: number; asama: { ad: string; renk: string; n: number }[] };

/** Her kategori kendi renginde bir kart: iş sayısı, geciken, işlerin aşamalara dağılımı. Karta basınca liste o kategoriye süzülür. */
export function KategoriKartlari({ kartlar: tum, hepsi }: { kartlar: Kart[]; hepsi: { href: string; secili: boolean; sayi: number; gecikti: number } }) {
  // Beşten az işi olan kategoriler kendi kartını almaz; Hepsi kartının altında bağlantı olarak durur.
  const sirali = [...tum].sort((a, b) => b.sayi - a.sayi);
  const kartlar = sirali.filter((k, i) => k.sayi >= 5 || i === 0), kucuk = sirali.filter((k) => !kartlar.includes(k));
  return (
    <nav aria-label="Kategori" className="mb-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(var(--n),minmax(0,1fr))_minmax(200px,0.8fr)]" style={{ "--n": kartlar.length } as React.CSSProperties}>
      {kartlar.map((k) => {
        const dolu = k.asama.filter((a) => a.n);
        return (
          <Link key={k.ad} href={k.href} aria-current={k.secili ? "true" : undefined}
            className={cn("relative flex flex-col gap-2 overflow-hidden rounded-2xl bg-card px-4 pt-4 pb-3.5 shadow-kabarik-kucuk outline-none hover:shadow-kabarik focus-visible:ring-2 focus-visible:ring-navy", k.secili && "ring-2 ring-navy")}>
            <i aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: k.renk }} />
            <span className="flex items-center gap-2.5 font-medium"><KatIkon kat={k.ad === "Diğer" ? null : k.ad} />{k.ad}</span>
            <span className="flex items-baseline gap-2">
              <b className="sayi text-[28px] leading-none font-medium">{k.sayi}</b>
              {k.gecikti ? <span className="sayi text-sm text-late">{k.gecikti} gecikti</span> : null}
            </span>
            <span aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-tile">
              {dolu.map((a) => <i key={a.ad} className="block h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: a.n, background: a.renk }} />)}
            </span>
            <span className="t-kucuk text-muted-foreground">
              {dolu.map((a, i) => <span key={a.ad}>{i ? " · " : ""}<span className="whitespace-nowrap"><i aria-hidden className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: a.renk }} />{a.ad} <span className="sayi">{a.n}</span></span></span>)}
            </span>
          </Link>
        );
      })}
      <div className={cn("relative flex flex-col justify-center gap-1 rounded-2xl bg-card px-4 py-4 shadow-kabarik-kucuk hover:shadow-kabarik", hepsi.secili && "ring-2 ring-navy")}>
        <Link href={hepsi.href} aria-current={hepsi.secili ? "true" : undefined} className="flex flex-col gap-1 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-navy">
          <span className="text-sm text-muted-foreground">Hepsi</span>
          <b className="sayi text-[28px] leading-none font-medium">{hepsi.sayi}</b>
          <span className="sayi text-sm text-muted-foreground">{hepsi.gecikti ? <span className="text-late">{hepsi.gecikti} gecikti</span> : "Geciken yok"}</span>
        </Link>
        {kucuk.length ? (
          <span className="mt-1.5 flex flex-wrap gap-1.5 border-t border-[#ECE9E3] pt-2">
            {kucuk.map((k) => <Link key={k.ad} href={k.href} aria-current={k.secili ? "true" : undefined} className={cn("flex h-7 items-center gap-1.5 rounded-[14px] px-2 text-sm outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy", k.secili ? "bg-navy text-white" : "bg-[#F7F6F2]")}><i aria-hidden className="size-2 rounded-full" style={{ background: k.renk }} />{k.ad} <span className="sayi">{k.sayi}</span></Link>)}
          </span>
        ) : null}
      </div>
    </nav>
  );
}

/** Yedi aşamalık çizgi: biten aşamalar yeşil, şu anki antrasit (gecikmişse kırmızı), kalanlar gri. Yanında aşamanın adı. */
export function AsamaCizgi({ asama, gecikti }: { asama: string; gecikti: boolean }) {
  const i = ASAMALAR.findIndex(([k]) => k === asama);
  const ad = ASAMA_AD[asama] ?? asama;
  return (
    <span className="flex items-center gap-2.5" title={`${ad}${gecikti ? " · gecikti" : ""}`}>
      <span aria-hidden className="flex gap-[3px]">
        {ASAMALAR.map(([k], j) => <i key={k} className={cn("block h-1.5 w-3.5 rounded-full", j < i ? "bg-done/70" : j === i ? (gecikti ? "bg-late" : "bg-navy") : "bg-[#E5E2DB]")} />)}
      </span>
      <span className="truncate text-sm text-muted-foreground">{asama === "onay" ? "Onay" : ad}</span>
    </span>
  );
}

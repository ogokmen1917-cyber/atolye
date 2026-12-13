// Raporlar: sekiz rapor aynı çerçevede açılır. Üstte dönem ve süzgeçler, özet kutuları, en çok iki grafik, altta döküm.
// Döküm satırına tıklanınca alta inilir (sipariş listesi, sipariş sayfası, iş kartı). Excel dökümün tamamını alır.
import { Suspense } from "react";
import { YalnizMasaustu } from "@/components/masaustu";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Fuel, MapPin, TriangleAlert, User } from "lucide-react";
import { Acilir, AcilirSecenek, Sayfalama, SiraBasligi, SuzgecEtiketi } from "@/components/parca";
import { Grafikler, Ozetler, hucreCiz } from "@/components/rapor";
import { ExcelDugme, GorunumKaydet, YazdirDugme } from "@/components/rapor-arac";
import { Tablo, type Sutun } from "@/components/tablo";
import { adres } from "@/lib/liste";
import { ANLIK, DONEMLER, TURLER, siralaSat, turOku, type Sat, type Suzgec } from "@/lib/rapor";
import { raporKur, taban } from "@/lib/rapor-veri";
import { baslik } from "@/lib/satis";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Raporlar · AtOlye 2.0" };
type Sorgu = Promise<Suzgec>;
const SAYFA = 20;
const HIZLI = ["ay", "3ay", "yil", "gecenyil"];

async function Icerik({ params, sp }: { params: Promise<{ tur: string }>; sp: Sorgu }) {
  const tur = turOku((await params).tur);
  if (!tur) notFound();
  const f = await sp;
  const sb = await sunucuSb();
  const T = await taban(sb, f);
  const R = await raporKur(sb, tur, T);
  const yol = `/rapor/${tur}`;
  const git = (d: Partial<Suzgec>) => adres(yol, { donem: f.donem, bas: f.bas, bit: f.bit, kat: f.kat, il: f.il, sor: f.sor, grup: f.grup, asama: f.asama, gec: f.gec, kapali: f.kapali, kaynak: f.kaynak, sira: f.sira, yon: f.yon, ...d, sayfa: d.sayfa });
  const donemli = !ANLIK.includes(tur) && f.gec !== "1";
  const { L, k: sk, azalan } = siralaSat(R.satirlar, R.sutunlar, f.sira, f.yon, R.sira);
  const sayfa = Math.max(1, +(f.sayfa ?? 1) || 1);
  const ilkMetin = R.sutunlar.find((s) => !s.tip || s.tip === "metin")?.k;
  const sutunlar: Sutun<Sat>[] = [
    ...R.sutunlar.map((s): Sutun<Sat> => ({
      k: s.k, ad: s.ad, en: s.en, tip: s.tip === "sayi" || s.tip === "para" || s.tip === "sip" ? s.tip : s.tip === "isi" ? "sayi" : "metin",
      bas: s.sabit ? undefined : <SiraBasligi href={git({ sira: s.k, yon: sk === s.k && !azalan ? "azalan" : "artan" })} yon={sk === s.k ? (azalan ? "azalan" : "artan") : null}>{s.ad}</SiraBasligi>,
      hucre: (x) => hucreCiz(s, x, s.k === ilkMetin),
      ayak: R.toplam ? hucreCiz(s, { id: "toplam", h: R.toplam }, s.k === ilkMetin, true) : undefined,
    })),
    { k: "ok", ad: "", en: "16px", hucre: (x) => (x.href ? <ChevronRight className="size-4 text-muted-foreground" aria-hidden /> : null) },
  ];
  const kaynak = turOku(f.kaynak ?? "") ?? "satis";
  const secenek = (anahtar: "kat" | "il" | "sor", L: string[], hepsi: string, ad: (v: string) => string = (v) => v) => (
    <div className="grid max-h-72 gap-0.5 overflow-y-auto">
      <AcilirSecenek href={git({ [anahtar]: undefined })} secili={!f[anahtar]}>{hepsi}</AcilirSecenek>
      {L.map((v) => <AcilirSecenek key={v} href={git({ [anahtar]: v })} secili={f[anahtar] === v}>{ad(v)}</AcilirSecenek>)}
    </div>
  );

  return (
    <>
      {tur === "liste" ? <Link href={adres(`/rapor/${kaynak}`, { donem: f.donem, bas: f.bas, bit: f.bit })} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> {TURLER.find(([k]) => k === kaynak)?.[1]} Raporu</Link> : null}
      <header className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0"><h1 className="t-sayfa">{R.baslik}</h1><p className="t-yan">{R.alt}</p></div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {tur !== "liste" ? <GorunumKaydet oneri={`${R.baslik}${donemli ? ` · ${T.D.ad}` : ""}`} /> : null}
          <ExcelDugme ad={R.baslik} sutunlar={R.sutunlar} satirlar={L} toplam={R.toplam} />
          <YazdirDugme />
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        {donemli ? (
          <>
            <nav aria-label="Dönem" className="flex max-w-full overflow-x-auto rounded-[18px] bg-yuz p-0.5 shadow-gomuk [scrollbar-width:none]">
              {DONEMLER.filter(([k]) => HIZLI.includes(k)).map(([k, ad]) => <Link key={k} href={git({ donem: k, bas: undefined, bit: undefined })} aria-current={T.D.k === k ? "true" : undefined} className={cn("flex h-8 shrink-0 items-center rounded-2xl px-3 text-sm font-medium whitespace-nowrap", T.D.k === k ? "bg-navy text-white" : "text-muted-foreground hover:text-foreground")}>{ad}</Link>)}
            </nav>
            <Acilir ikon={CalendarDays} etiket="Tarih" deger={HIZLI.includes(T.D.k) ? undefined : T.D.ad} genis>
              <div role="group" aria-label="Diğer dönemler" className="flex flex-wrap gap-1.5">
                {DONEMLER.filter(([k]) => !HIZLI.includes(k)).map(([k, ad]) => <Link key={k} href={git({ donem: k, bas: undefined, bit: undefined })} aria-current={T.D.k === k ? "true" : undefined} className={cn("flex h-8 items-center rounded-2xl bg-yuz px-3 text-sm text-muted-foreground shadow-gomuk", T.D.k === k && "bg-navy text-white shadow-none")}>{ad}</Link>)}
              </div>
              <form action={yol} className="grid gap-2">
                {(["kat", "il", "sor", "grup", "asama", "kaynak"] as const).map((k) => (f[k] ? <input key={k} type="hidden" name={k} value={f[k]} /> : null))}
                <p className="t-etiket">Tarih Aralığı</p>
                <div className="flex items-center gap-2">
                  <input type="date" name="bas" required defaultValue={T.D.k === "tum" ? "" : T.D.bas} aria-label="Başlangıç tarihi" className="sayi h-9 min-w-0 flex-1 rounded-[18px] bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
                  <input type="date" name="bit" required defaultValue={T.D.k === "tum" ? "" : T.D.bit} aria-label="Bitiş tarihi" className="sayi h-9 min-w-0 flex-1 rounded-[18px] bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
                </div>
                <button type="submit" className="h-9 rounded-[18px] bg-navy px-4 text-sm font-medium text-white">Uygula</button>
              </form>
            </Acilir>
          </>
        ) : null}
        <Acilir ikon={Fuel} etiket="Müşteri" deger={f.kat ?? "Tümü"}>{secenek("kat", T.kategoriler, "Tüm Müşteriler")}</Acilir>
        <Acilir ikon={MapPin} etiket="İl" deger={f.il ? baslik(f.il) : "Tümü"}>{secenek("il", T.iller, "Tüm İller", baslik)}</Acilir>
        {T.kisiler.length ? <Acilir ikon={User} etiket="Temsilci" deger={f.sor ? (f.sor === "-" ? "Atanmamış" : baslik(f.sor)) : "Tümü"}>{secenek("sor", [...T.kisiler, "-"], "Herkes", (v) => (v === "-" ? "Atanmamış" : baslik(v)))}</Acilir> : null}
        {f.asama ? <SuzgecEtiketi href={git({ asama: undefined })}>Aşama: {baslik(f.asama)}</SuzgecEtiketi> : null}
        {f.gec === "1" ? <SuzgecEtiketi href={git({ gec: undefined })}>Termini Geçen</SuzgecEtiketi> : null}
      </div>

      <Ozetler ozet={R.ozet} />
      <Grafikler grafik={R.grafik} />
      {R.uyari ? <p role="note" className="mb-3 flex items-start gap-2 rounded-xl bg-[#FFF4D6] px-3.5 py-2.5 text-sm text-[#8A5A00]"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{R.uyari}</p> : null}

      <section aria-label={R.tabloAd} className="rounded-2xl bg-card shadow-kabarik-kucuk">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5">
          <h2 className="text-sm font-semibold">{R.tabloAd}</h2>
          <span className="t-kucuk"><span className="sayi">{L.length}</span> satır{R.tabloAlt ? ` · ${R.tabloAlt}` : ""}</span>
          {R.gruplar ? (
            <nav aria-label="Döküm grubu" className="ml-auto flex max-w-full overflow-x-auto rounded-[18px] bg-yuz p-0.5 shadow-gomuk [scrollbar-width:none] print:hidden">
              {R.gruplar.map(([k, ad]) => <Link key={k} href={git({ grup: k, sira: undefined, yon: undefined })} aria-current={R.grup === k ? "true" : undefined} className={cn("flex h-8 shrink-0 items-center rounded-2xl px-3 text-sm font-medium whitespace-nowrap", R.grup === k ? "bg-navy text-white" : "text-muted-foreground hover:text-foreground")}>{ad}</Link>)}
            </nav>
          ) : null}
        </div>
        <div className="overflow-hidden rounded-b-2xl [&>[role=table]]:rounded-none [&>[role=table]]:shadow-none [&_[role=columnheader]_svg.opacity-40]:hidden">
          <Tablo ad={R.tabloAd} sutunlar={sutunlar} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={R.sutunlar.length > 8 ? 1060 : 900}
            href={(x) => (x.href ? { yol: x.href, ad: x.hrefAd ?? "Ayrıntı" } : undefined)} bos={R.bos} />
        </div>
      </section>
      <div className="print:hidden"><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></div>
    </>
  );
}

export default function RaporSayfasi({ params, searchParams }: { params: Promise<{ tur: string }>; searchParams: Sorgu }) {
  return <YalnizMasaustu ad="Raporlar" yerine={[{ href: "/ana", ad: "Ana Ekran" }, { href: "/satis", ad: "Açık Siparişler" }]}><Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} sp={searchParams} /></Suspense></YalnizMasaustu>;
}

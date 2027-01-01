// İş Kartı: siparişin üretim sayfası. Kalemler, rota, çizimler ve sevk durumu. Fiyat, fatura ve hakediş burada yoktur.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, FileText, Printer, QrCode } from "lucide-react";
import { KatIkon } from "@/components/parca";
import { UretimKalemleri, type BolumAd } from "@/components/uretim-kalem";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katRenk, tarih, type Is } from "@/lib/satis";
import { KOVA } from "@/lib/supabase/config";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { DOSYA_TIP, dosyaAdi, uretimKalemleri } from "@/lib/uretim";
import { cn } from "@/lib/utils";

export const metadata = { title: "İş Kartı · AtOlye 2.0" };
type Dosya = { id: number; tip: string; yol: string; surum: number | null; at: string };
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  if (!Number.isInteger(id)) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [I, S, T, B, D] = await Promise.all([
    sb.from("satis_liste").select(IS_SUTUN).eq("siparis_id", id).maybeSingle(),
    sb.from("siparis").select("onay_at,cizimci:kisi!siparis_cizimci_id_fkey(ad)").eq("id", id).maybeSingle(),
    sb.from("siparis_ic_termin").select("ic_termin").eq("siparis_id", id).maybeSingle(),
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("dosya").select("id,tip,yol,surum,at").eq("siparis_id", id).neq("tip", "montaj_foto").order("at", { ascending: false }),
  ]);
  const x = I.data as Is | null;
  if (!x) notFound();
  const kalemler = await uretimKalemleri(sb, id);
  const dosyalar = (D.data ?? []) as Dosya[];
  const imzaR = dosyalar.length ? await sb.storage.from(KOVA).createSignedUrls(dosyalar.map((d) => d.yol), 3600) : { data: [] as { path: string | null; signedUrl: string }[] };
  const imza = new Map((imzaR.data ?? []).filter((z) => z.path && z.signedUrl).map((z) => [z.path as string, z.signedUrl]));
  const bolum: BolumAd = new Map(((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => [b.id, b]));
  const s = S.data as { onay_at: string | null; cizimci: { ad: string } | null } | null;
  const ic = (T.data as { ic_termin: string } | null)?.ic_termin ?? null, g = kalanGun(ic, bugunTr());
  const hazir = x.parca_hazir ?? 0, top = x.parca_toplam ?? 0, sevk = x.parca_sevk ?? 0;
  const BILGI: [string, React.ReactNode, string?][] = [
    ["İç Termin", ic ? <>{tarih(ic, true)}{g !== null ? <span className="ml-2 font-sans text-sm font-normal">{g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün kaldı`}</span> : null}</> : "yok", g !== null && g < 0 ? "text-late" : undefined],
    ["Müşteri Termini", x.termin ? tarih(x.termin, true) : "yok"],
    ["Müşteri Onayı", s?.onay_at ? tarih(s.onay_at.slice(0, 10), true) : "yok"],
    ["Parça", <span key="p" className="lg:whitespace-nowrap">{hazir} / {top} <span className="text-sm font-normal text-muted-foreground">hazır</span> · {sevk} <span className="text-sm font-normal text-muted-foreground">sevk</span></span>],
    ["Teslim", <span key="t" className="font-sans">{TESLIM[x.teslim ?? ""] ?? "belli değil"}</span>],
    ["Çizimci", <span key="c" className="font-sans">{baslik(s?.cizimci?.ad ?? null) || "atanmadı"}</span>],
  ];

  return (
    <>
      <Link href={`/uretim?ac=${id}#s${id}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Üretim</Link>
      <section className="mt-2 overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
        <header className={cn("flex flex-wrap items-center gap-4 px-5 py-4 md:px-7", katRenk(x.kategori))}>
          <KatIkon kat={x.kategori} />
          <div className="min-w-0">
            <p className="text-sm text-foreground/70">İş Kartı · {x.kategori ?? "Diğer"}</p>
            <h1 className="t-sayfa">{baslik(x.bayi)}</h1>
            <p className="text-sm"><span className="sayi font-semibold">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</p>
          </div>
          <span className="ml-auto flex flex-wrap items-center gap-2 print:hidden">
            <Link href={`/uretim/is/${id}/etiket`} className="dugme flex items-center gap-2 rounded-md bg-card px-3.5 shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy"><QrCode className="size-4 text-navy" aria-hidden />QR Etiketleri</Link>
            <span className="flex items-center gap-2 rounded-2xl bg-card/70 px-3 py-2 text-sm max-md:hidden"><Printer className="size-4" aria-hidden />Yazdırmak için Ctrl P</span>
          </span>
        </header>
        <dl className="grid grid-cols-2 border-t border-(--satir-cizgi) md:grid-cols-3 xl:grid-cols-6">
          {BILGI.map(([ad, v, renk]) => <div key={ad} className="border-(--satir-cizgi) px-5 py-3 xl:border-r xl:last:border-r-0"><dt className="t-kucuk">{ad}</dt><dd className={cn("sayi mt-0.5 font-medium", renk)}>{v}</dd></div>)}
        </dl>
      </section>

      <section aria-label="Kalemler" className="mt-4 overflow-hidden rounded-2xl bg-card shadow-kabarik">
        <h2 className="flex items-baseline gap-3 px-5 py-3 t-bolum">Kalemler <span className="t-yan"><span className="sayi">{kalemler.length}</span> kalem · <span className="sayi">{kalemler.filter((k) => k.su < 0).length}</span> hazır</span></h2>
        <UretimKalemleri kalemler={kalemler} bolum={bolum} no={x.no} yonetir={ben?.rol === "uretim_mudur" || ben?.rol === "yonetici"} />
      </section>

      <section id="dosyalar" aria-label="Çizimler ve Dosyalar" className="mt-4 scroll-mt-28 rounded-2xl bg-yuz shadow-kabarik print:hidden">
        <h2 className="px-5 py-3 t-bolum">Çizimler ve Dosyalar</h2>
        {dosyalar.length ? (
          <ul className="grid grid-cols-1 gap-2 border-t border-(--satir-cizgi) p-4 sm:grid-cols-2 xl:grid-cols-3">
            {dosyalar.map((d) => (
              <li key={d.id}>
                <a href={imza.get(d.yol) ?? undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!imza.get(d.yol)} className="flex items-center gap-3 rounded-2xl bg-card px-3 py-2.5 shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy aria-disabled:pointer-events-none aria-disabled:opacity-60">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy-soft text-navy"><FileText className="size-[18px]" /></span>
                  <span className="min-w-0 leading-tight"><b className="block truncate text-sm font-medium">{dosyaAdi(d.yol)}</b><span className="t-kucuk">{DOSYA_TIP[d.tip] ?? baslik(d.tip.replaceAll("_", " "))}{d.surum ? ` · sürüm ${d.surum}` : ""} · <span className="sayi">{tarih(d.at.slice(0, 10)) ?? ""}</span></span></span>
                </a>
              </li>
            ))}
          </ul>
        ) : <p className="border-t border-(--satir-cizgi) px-5 py-6 t-yan">Bu siparişe çizim ya da dosya eklenmemiş. Dosyaları Satış, sipariş sayfasından ekler.</p>}
      </section>
    </>
  );
}

export default function IsKarti({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} /></Suspense>;
}

// QR Etiketleri: siparişin her parçası için yazdırılacak etiket. A4'e üç sütun basılır; etiket parçaya yapıştırılır.
// QR'da parçanın adresi yazar; AtOlye'deki QR Oku ya da telefonun kendi kamerası aynı sayfayı açar.
import { Suspense } from "react";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import QRCode from "qrcode";
import { YazdirDugme } from "@/components/rapor-arac";
import { baslik, kisaAd } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "QR Etiketleri · AtOlye 2.0" };
type P = { id: number; no: number; qr: string; durum: string; kalem_id: number };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  if (!Number.isInteger(id)) notFound();
  const sb = await sunucuSb();
  const [I, K, h] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il").eq("siparis_id", id).maybeSingle(),
    sb.from("kalem_durum").select("kalem_id,kod,ad").eq("siparis_id", id).order("kalem_id"),
    headers(),
  ]);
  const x = I.data as { no: string; bayi: string | null; il: string | null } | null;
  if (!x) notFound();
  const kalem = new Map(((K.data ?? []) as { kalem_id: number; kod: string; ad: string }[]).map((k) => [k.kalem_id, k]));
  const PL = kalem.size ? (await hepsi<P>((s) => s.from("parca").select("id,no,qr,durum,kalem_id").is("iptal_at", null).in("kalem_id", [...kalem.keys()]).order("kalem_id").order("no"), sb)).filter((p) => p.durum !== "iptal" && p.qr) : [];
  const kok = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const adet = new Map<number, number>();
  for (const p of PL) adet.set(p.kalem_id, (adet.get(p.kalem_id) ?? 0) + 1);
  // QR çizimi sunucuda üretilir; içindeki tek veri parçanın adresidir.
  const kodlar = await Promise.all(PL.map((p) => QRCode.toString(`${kok}/oku/${p.qr}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" })));

  return (
    <>
      <Link href={`/uretim/is/${id}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> İş Kartı</Link>
      <header className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div><h1 className="t-sayfa">QR Etiketleri</h1><p className="t-yan"><span className="sayi font-semibold text-primary">{x.no}</span> · {kisaAd(x.bayi)} · <span className="sayi">{PL.length}</span> etiket</p></div>
        <YazdirDugme />
      </header>
      {PL.length ? (
        <ul aria-label="Etiketler" className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-0">
          {PL.map((p, i) => {
            const k = kalem.get(p.kalem_id);
            return (
              <li key={p.id} className="flex break-inside-avoid items-center gap-3 rounded-2xl bg-white p-3 shadow-kabarik-kucuk print:h-[38mm] print:rounded-none print:border print:border-dashed print:border-[#999] print:shadow-none">
                <span role="img" aria-label={`${k?.kod ?? ""} parça ${p.no} QR kodu`} className="block size-[92px] shrink-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: kodlar[i] }} />
                <span className="min-w-0 leading-tight text-black">
                  <b className="sayi block text-base font-semibold">{x.no}</b>
                  <span className="block truncate text-xs">{kisaAd(x.bayi)}{x.il ? ` · ${baslik(x.il)}` : ""}</span>
                  <span className="sayi mt-1 block text-sm font-medium">{k?.kod}</span>
                  <span className="line-clamp-2 block text-xs">{baslik(k?.ad ?? "")}</span>
                  <span className="sayi mt-1 block text-xs">Parça {p.no} / {adet.get(p.kalem_id)} · <b className="font-semibold">P{p.id}</b></span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : <p className="rounded-2xl bg-yuz px-5 py-8 text-center t-yan shadow-gomuk">Bu siparişte üretim parçası yok.</p>}
    </>
  );
}

export default function Etiketler({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} /></Suspense>;
}

// Makine QR etiketleri: makinenin üstüne yapıştırılır, telefon okutunca kartı açılır.
import Link from "next/link";
import { headers } from "next/headers";
import { ChevronLeft } from "lucide-react";
import QRCode from "qrcode";
import { Yazdir } from "@/components/eys-dugme";
import { Bekleme } from "@/components/ik";
import { kapi } from "@/lib/ik-kapi";
import { makineVeri } from "@/lib/makine-veri";

export const metadata = { title: "Makine Etiketleri · AtOlye 2.0" };
type Sorgu = Promise<{ s?: string }>;
async function Icerik({ sp }: { sp: Sorgu }) {
  const [p, { sb }, h] = await Promise.all([sp, kapi("/makine"), headers()]);
  const V = await makineVeri(sb), L = V.M.filter((m) => !p.s || m.id === +p.s), kok = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const kod = await Promise.all(L.map((m) => QRCode.toString(`${kok}/makine/${m.id}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" })));
  return <><header className="mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden"><div><Link href="/makine" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Makineler</Link><h1 className="t-sayfa">Makine Etiketleri</h1><p className="t-yan">{L.length} etiket. Telefonla okutunca günlük kontrol ve arıza bildirimi açılır.</p></div><Yazdir /></header>
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 print:grid-cols-2 print:gap-0">{L.map((m, i) => <li key={m.id} className="flex break-inside-avoid items-center gap-4 rounded-2xl bg-white p-4 text-black shadow-kabarik-kucuk print:rounded-none print:border print:border-dashed print:border-[#999] print:shadow-none"><span role="img" aria-label={`${m.ad} QR kodu`} className="block size-[120px] shrink-0 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: kod[i] }} /><span className="min-w-0"><b className="block text-lg font-semibold leading-tight">{m.ad}</b><span className="block text-sm">{[V.bolumAd.get(m.bolum_id ?? -1) ?? m.konum, m.marka].filter(Boolean).join(", ")}</span><span className="mt-2 block text-xs">Yetkili değilsen çalıştırma. Arızada okut, bildir.</span></span></li>)}</ul></>;
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

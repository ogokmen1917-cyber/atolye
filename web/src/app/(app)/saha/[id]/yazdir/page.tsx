// Islak imza için basılacak kâğıtlar. İmza gereken belgeler ve iş emniyet analizi art arda, her biri ayrı A4.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Yazdir } from "@/components/eys-dugme";
import { Bekleme } from "@/components/ik";
import { Kagit } from "@/components/saha-kagit";
import { kapi } from "@/lib/ik-kapi";
import { sahaVeri } from "@/lib/saha-veri";

export const metadata = { title: "İmza İçin Yazdır · AtOlye 2.0" };
async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await kapi("/saha");
  const v = await sahaVeri(sb, +id);
  if (!v?.d) notFound();
  const L = v.belgeler.filter((b) => b.tur !== "ek"), onayli = !!v.d.onay_at;
  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden"><div><Link href={`/saha/${id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Saha Dosyası</Link><h1 className="t-sayfa">{v.yer}, {L.length} Kâğıt</h1><p className="t-yan">{v.marka ? `${v.marka} kendi basılı formunu isterse onu imzalat; fotoğrafı aynı yere yüklenir.` : "Müşteri kendi formunu isterse onu imzalat; fotoğrafı aynı yere yüklenir."}</p></div><Yazdir /></header>
      {!onayli ? <p role="status" className="mb-4 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">İK müdürü henüz onaylamadı. Bu çıktı taslaktır, sahada kullanılmaz.</p> : null}
      <div className="grid grid-cols-1 gap-6 print:block">{L.map((b) => <Kagit key={b.kod} b={b} v={v} />)}</div>
    </>
  );
}
export default function Sayfa({ params }: { params: Promise<{ id: string }> }) { return <Bekleme><Icerik params={params} /></Bekleme>; }

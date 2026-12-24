// Montaj ziyareti yazma ekranı. Telefonda sahada doldurulur: her kalem için Takıldı, Hasarlı, Gelmedi.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { baslik, bugunTr } from "@/lib/satis";
import { sunucuSb } from "@/lib/supabase/server";
import { ZiyaretForm, type ZKalem } from "./form";

export const metadata = { title: "Montaj Ziyareti · AtOlye 2.0" };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sb = await sunucuSb();
  const [S, K, D] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il,durum,teslim").eq("siparis_id", id).maybeSingle(),
    sb.from("kalem_durum").select("kalem_id,kod,ad,tur,birim,miktar").eq("siparis_id", id).order("kalem_id"),
    sb.from("montaj_kalem_durum").select("kalem_id,takilan,hasarli,gelmeyen").eq("siparis_id", id),
  ]);
  const x = S.data as { siparis_id: number; no: string; bayi: string | null; il: string | null; durum: string; teslim: string | null } | null;
  if (!x) notFound();
  const durum = new Map(((D.data ?? []) as { kalem_id: number; takilan: number; hasarli: number; gelmeyen: number }[]).map((d) => [d.kalem_id, d]));
  const kalemler: ZKalem[] = ((K.data ?? []) as { kalem_id: number; kod: string | null; ad: string | null; tur: string; birim: string | null; miktar: number }[])
    .filter((k) => k.tur !== "hizmet").map((k) => ({ id: k.kalem_id, kod: k.kod ?? "", ad: baslik(k.ad ?? ""), miktar: +k.miktar, takilan: +(durum.get(k.kalem_id)?.takilan ?? 0) }));
  return (
    <>
      <Link href={`/siparis/${id}`} className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Siparişe Dön</Link>
      <h1 className="t-sayfa">Montaj Ziyareti</h1>
      <p className="mt-1 mb-4 text-sm"><span className="sayi font-medium text-primary">{x.no}</span> · {baslik(x.bayi ?? "")}{x.il ? ` · ${baslik(x.il)}` : ""}</p>
      {x.durum !== "onayli" ? <p className="rounded-2xl bg-card p-4 text-sm shadow-kabarik-kucuk">Bu sipariş açık değil; ziyaret yazılamaz.</p>
        : !kalemler.length ? <p className="rounded-2xl bg-card p-4 text-sm shadow-kabarik-kucuk">Bu siparişte takılacak kalem yok.</p>
        : <ZiyaretForm sid={id} bugun={bugunTr()} kalemler={kalemler} />}
    </>
  );
}

export default function Sayfa({ params }: { params: Promise<{ id: string }> }) {
  return <div className="mx-auto max-w-3xl"><Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-card" aria-busy="true" />}><Icerik params={params} /></Suspense></div>;
}

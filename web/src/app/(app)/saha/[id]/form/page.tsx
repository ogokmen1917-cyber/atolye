// Saha formu: müşteri temsilcisi montajdan önce doldurur. Belgeler cevaplara göre sağda kendiliğinden oluşur.
import { notFound, redirect } from "next/navigation";
import { Bekleme } from "@/components/ik";
import { kapi } from "@/lib/ik-kapi";
import { sahaVeri } from "@/lib/saha-veri";
import { SahaForm } from "./form";

export const metadata = { title: "Saha Formu · AtOlye 2.0" };
async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb, ben, ik } = await kapi("/saha");
  const v = await sahaVeri(sb, +id);
  if (!v) notFound();
  if ((v.d && v.d.durum !== "taslak") || !(["yonetici", "satis"].includes(ben.rol) || ben.yetki?.includes("secg") || ik)) redirect(`/saha/${id}`);
  return <SahaForm key={v.sid} sid={v.sid} no={v.no} yer={v.yer} marka={v.marka} is={v.is} randevu={v.randevu} bitis={v.bitis} ekip={v.ekip} kisiler={v.kisiler} ekler={v.ekler.map((e) => e.tip)} ilk={v.c} yeni={!v.d} hatirlandi={v.hatirlandi} geri={v.d?.geri_sebep ?? null} />;
}
export default function Sayfa({ params }: { params: Promise<{ id: string }> }) { return <Bekleme><Icerik params={params} /></Bekleme>; }

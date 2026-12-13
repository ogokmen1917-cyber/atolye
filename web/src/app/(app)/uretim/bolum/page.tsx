// Usta Ekranı girişi: usta kendi bölümüne, diğerleri en çok işi bekleyen bölüme gider.
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

async function Yonlendir() {
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [Y, K, B] = await Promise.all([
    sb.from("bolum_yetkili").select("bolum_id,kisi_id"),
    sb.from("bolum_kuyruk").select("bolum_id,sirada"),
    sb.from("bolum").select("id").order("id").limit(1),
  ]);
  const benim = ((Y.data ?? []) as { bolum_id: number; kisi_id: number }[]).filter((y) => y.kisi_id === ben?.id).map((y) => y.bolum_id);
  const kuyruk = ((K.data ?? []) as { bolum_id: number; sirada: number }[]).filter((k) => !benim.length || benim.includes(k.bolum_id)).sort((a, b) => Number(b.sirada) - Number(a.sirada));
  redirect(`/uretim/bolum/${kuyruk[0]?.bolum_id ?? benim[0] ?? (B.data?.[0] as { id: number } | undefined)?.id ?? 0}`);
  return null;
}

export default function UstaEkrani() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Yonlendir /></Suspense>;
}

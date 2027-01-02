import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, UserPlus } from "lucide-react";
import { Yuvarlak } from "@/components/parca";
import { AnaEkran } from "./ana-ekran";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Ana Sayfa · AtOlye 2.0" };
async function Icerik() {
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  if (ben.rol === "uretim_mudur" || ben.rol === "usta") redirect("/uretim");
  const gorunumu = <AnaEkran ad={ben.ad} sb={sb} />;
  if (ben.rol !== "yonetici") return gorunumu;
  // Hesap İste ile gelen ve e-postası doğrulanmış istekler.
  const { data: B } = await sb.rpc("hesap_bekleyen");
  const n = ((B ?? []) as { kaynak: string; dogrulandi: boolean }[]).filter((b) => b.kaynak === "istek" && b.dogrulandi).length;
  return (
    <>
      {n ? <Link href="/ayarlar" className="mb-3 flex items-center gap-3 rounded-2xl bg-warn-soft px-4 py-3 text-sm text-foreground ring-1 ring-warn/25 hover:ring-warn/50">
        <Yuvarlak ikon={UserPlus} ton="turuncu" /><span className="flex-1"><b className="font-semibold">{n} hesap onay bekliyor.</b> <span className="text-muted-foreground">Rolünü seçip onaylayınca giriş yapabilirler.</span></span><ChevronRight aria-hidden className="size-5 text-muted-foreground" />
      </Link> : null}
      {gorunumu}
    </>
  );
}

export default function AnaSayfa() {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <Icerik />
    </Suspense>
  );
}

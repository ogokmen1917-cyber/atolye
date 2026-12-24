import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { OnizlemeSeridi } from "@/components/onizleme";
import { ROL_AD } from "@/lib/hesap";
import { Canli } from "@/components/canli";
import { UstMenu } from "@/components/ust-menu";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

// Oturum çerezden okunur; okunurken iskelet görünür, sayfa bloklanmaz.
async function Oturumlu({ children }: { children: React.ReactNode }) {
  const ben = await benKimim();
  if (!ben) redirect("/giris/cikis");
  // Yönetici "Bu rolle bak" dediyse menü o rolün gözünden görünür (veri yetkisi değişmez).
  const onizle = ben.rol === "yonetici" ? (await cookies()).get("onizle_rol")?.value : undefined;
  const rol = onizle && ROL_AD[onizle] ? onizle : ben.rol;
  // Menüdeki kırmızı sayılar. Okunamazsa menü sayısız açılır.
  const sb = await sunucuSb();
  const [{ data: sayac }, { data: isler }] = await Promise.all([sb.rpc("eys_sayac"), sb.from("satis_liste").select("asama,durum")]);
  // Modül adının yanındaki sayı: o modülde bekleyen açık iş. Liste okunamıyorsa menü sayısız açılır.
  const acik = ((isler ?? []) as { asama: string; durum: string }[]).filter((x) => x.durum !== "kapandi" && x.durum !== "iptal");
  const say = (a: string) => acik.filter((x) => x.asama === a).length;
  const modulSayi: Record<string, number> = { "Satış": acik.length, "Üretim": say("uretim"), "Sevkiyat": say("sevk"), "Montaj": say("montaj") };
  return (
    <>
      {rol !== ben.rol ? <OnizlemeSeridi rol={ROL_AD[rol]} /> : null}
      <UstMenu ad={ben.ad} rol={rol} yetki={rol !== ben.rol ? [] : ben.yetki} sayac={(sayac ?? {}) as Record<string, number>} modulSayi={modulSayi} />
      <Canli />
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-4 max-md:pb-24 lg:px-9">{children}</main>
    </>
  );
}

function Iskelet() {
  return (
    <>
      <div className="px-3 pt-3 pb-2 lg:px-9 lg:pt-5"><div className="mx-auto h-14 max-w-[1328px] animate-pulse rounded-2xl bg-yuz md:h-[60px]" /></div>
      <div className="mx-auto w-full max-w-[1400px] px-4 py-5 lg:px-9" aria-busy="true">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-border" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-yuz" />
      </div>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="pt-1.5 text-center t-kucuk max-md:hidden print:hidden">Test sürümü · 1.x ile aynı veritabanı ve dosya deposu</p>
      <Suspense fallback={<Iskelet />}>
        <Oturumlu>{children}</Oturumlu>
      </Suspense>
    </>
  );
}

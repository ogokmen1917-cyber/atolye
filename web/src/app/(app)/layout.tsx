import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Canli } from "@/components/canli";
import { UstMenu } from "@/components/ust-menu";
import { benKimim } from "@/lib/supabase/server";

// Oturum çerezden okunur; okunurken iskelet görünür, sayfa bloklanmaz.
async function Oturumlu({ children }: { children: React.ReactNode }) {
  const ben = await benKimim();
  if (!ben) redirect("/giris");
  return (
    <>
      <UstMenu ad={ben.ad} rol={ben.rol} yetki={ben.yetki} />
      <Canli />
      <main className="mx-auto w-full max-w-[1252px] flex-1 px-4 py-4 lg:px-9">{children}</main>
    </>
  );
}

function Iskelet() {
  return (
    <>
      <div className="px-3 pt-3 pb-2 lg:px-9 lg:pt-5"><div className="mx-auto h-14 max-w-[1180px] animate-pulse rounded-2xl bg-yuz md:h-[60px]" /></div>
      <div className="mx-auto w-full max-w-[1252px] px-4 py-5 lg:px-9" aria-busy="true">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-border" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-yuz" />
      </div>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="pt-1.5 text-center t-kucuk">Test sürümü · 1.x ile aynı veritabanı ve dosya deposu</p>
      <Suspense fallback={<Iskelet />}>
        <Oturumlu>{children}</Oturumlu>
      </Suspense>
    </>
  );
}

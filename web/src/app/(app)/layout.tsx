import { Suspense } from "react";
import { redirect } from "next/navigation";
import { UstMenu } from "@/components/ust-menu";
import { benKimim } from "@/lib/supabase/server";

// Oturum çerezden okunur; okunurken iskelet görünür, sayfa bloklanmaz.
async function Oturumlu({ children }: { children: React.ReactNode }) {
  const ben = await benKimim();
  if (!ben) redirect("/giris");
  return (
    <>
      <UstMenu ad={ben.ad} />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-7 lg:px-9">{children}</main>
    </>
  );
}

function Iskelet() {
  return (
    <>
      <div className="px-3 pt-3 pb-2 lg:px-9 lg:pt-5"><div className="mx-auto h-14 max-w-[1368px] animate-pulse rounded-[28px] bg-yuz md:h-[84px]" /></div>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-7 lg:px-9" aria-busy="true">
        <div className="h-9 w-40 animate-pulse rounded-lg bg-border" />
        <div className="mt-6 h-64 animate-pulse rounded-2xl border bg-card" />
      </div>
    </>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <p className="pt-1.5 text-center t-kucuk">Test sürümü · 1.x ile bağlantısı yok</p>
      <Suspense fallback={<Iskelet />}>
        <Oturumlu>{children}</Oturumlu>
      </Suspense>
    </>
  );
}

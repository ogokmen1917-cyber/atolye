import { Suspense } from "react";
import { SiparisListesi, type Sorgu } from "../satis/liste";

export const metadata = { title: "Kapalı Siparişler · AtOlye 2.0" };

export default function Kapali({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <SiparisListesi sp={searchParams} kapali />
    </Suspense>
  );
}

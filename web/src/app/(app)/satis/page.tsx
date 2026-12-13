import { Suspense } from "react";
import { SiparisListesi, type Sorgu } from "./liste";

export const metadata = { title: "Açık Siparişler · AtOlye 2.0" };

export default function Satis({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <SiparisListesi sp={searchParams} />
    </Suspense>
  );
}

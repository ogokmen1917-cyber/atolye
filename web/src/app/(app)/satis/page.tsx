import { Suspense } from "react";
import { AcikSiparisler } from "./acik";
import type { Sorgu } from "./liste";

export const metadata = { title: "Satış · AtOlye 2.0" };

export default function Satis({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <AcikSiparisler sp={searchParams} />
    </Suspense>
  );
}

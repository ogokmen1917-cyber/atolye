import { Suspense } from "react";
import { IsListesi, IsSatiri } from "@/components/is-satiri";
import { Arama, BosDurum, Grup } from "@/components/parca";
import { IS_SUTUN, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Ara · AtOlye 2.0" };
type Sorgu = Promise<{ q?: string }>;
const SINIR = 20;
const duz = (t: string | null) => (t ?? "").toLocaleLowerCase("tr").replace(/[\s./-]+/g, "");

async function Sonuc({ sp }: { sp: Sorgu }) {
  const q = ((await sp).q ?? "").trim();
  if (!q) return <><Arama buyuk className="mb-5" /><BosDurum baslik="Ne arıyorsun?">Sipariş no, istasyon adı ya da il yaz.</BosDurum></>;
  const sb = await sunucuSb();
  const tum = await hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).order("siparis_id", { ascending: false }), sb);
  const a = duz(q);
  // Sipariş numarası eşleşenler önce gelir.
  const noUyan = tum.filter((x) => duz(x.no).includes(a));
  const digerUyan = tum.filter((x) => !duz(x.no).includes(a) && duz([x.bayi, x.il, x.yetkili].join(" ")).includes(a));
  const L = [...noUyan, ...digerUyan];
  return (
    <>
      <Arama buyuk ilk={q} className="mb-5" />
      {L.length ? (
        <Grup renk="#D9D5CA" ad="Siparişler" sayi={`${L.length} sonuç${L.length > SINIR ? `, ilk ${SINIR} gösteriliyor` : ""}`}>
          <IsListesi>{L.slice(0, SINIR).map((x) => <IsSatiri key={x.siparis_id} is={x} />)}</IsListesi>
        </Grup>
      ) : <BosDurum baslik={`"${q}" için kayıt bulunamadı`}>Numaranın bir kısmını ya da istasyon adından bir kelimeyi dene.</BosDurum>}
    </>
  );
}

export default function Ara({ searchParams }: { searchParams: Sorgu }) {
  return (
    <>
      <h1 className="mb-4 text-[32px] leading-tight font-semibold tracking-tight md:text-[40px]">Ara</h1>
      <Suspense fallback={<div aria-busy="true" className="h-40 animate-pulse rounded-2xl border bg-card" />}>
        <Sonuc sp={searchParams} />
      </Suspense>
    </>
  );
}

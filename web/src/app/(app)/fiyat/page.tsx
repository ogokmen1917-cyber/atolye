import { Suspense } from "react";
import { YalnizMasaustu } from "@/components/masaustu";
import Link from "next/link";
import { KatIkon, SayfaBasi } from "@/components/parca";
import { PARA, kutu, sayidan } from "@/lib/para";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { FiyatForm, type Urun } from "./fiyat-form";

export const metadata = { title: "Fiyat Listeleri · AtOlye 2.0" };
type Arama = Promise<{ k?: string }>;
type Liste = { id: number; musteri_id: number; katalog: string; gecerli_bas: string; durum: string };
type Satir = { liste_id: number; urun_id: number; birim_fiyat: number | string };
type KatUrun = Urun & { katalog: string | null };
/** Yılıyla birlikte tam tarih: fiyat listesinde yıl her zaman görünür. */
const gun = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

async function Icerik({ sp }: { sp: Arama }) {
  const p = await sp;
  const sb = await sunucuSb();
  const [L, M, U, yetki] = await Promise.all([
    hepsi<Liste>((s) => s.from("fiyat_liste").select("id,musteri_id,katalog,gecerli_bas,durum").eq("durum", "yururlukte").order("id"), sb),
    sb.from("musteri").select("id,ad,ust_musteri_id").eq("aktif", true).order("ad"),
    hepsi<KatUrun>((s) => s.from("urun").select("id,kod,ad,birim,katalog").eq("aktif", true).order("kod"), sb),
    sb.rpc("yetkili", { p_yetki: "fiyat" }),
  ]);
  const musteriler = (M.data ?? []) as { id: number; ad: string; ust_musteri_id: number | null }[];
  const kataloglar = [...new Set(U.map((u) => u.katalog ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const katalog = kataloglar.includes(p.k ?? "") ? p.k! : kataloglar[0];
  if (!katalog) return <p className="rounded-2xl bg-yuz px-6 py-16 text-center shadow-kabarik t-yan">Ürün kartı yok. Fiyat girmek için önce ürünler tanımlanmalı.</p>;
  const liste = (k: string) => L.find((l) => l.katalog === k) ?? null;
  // Kataloğun müşterisi: yürürlükteki listesinden; listesi yoksa adında kataloğun ilk sözcüğü geçen ana müşteri (OPET Market → OPET).
  const musteriOf = (k: string) => {
    // I/ı ve İ/i ayrımı eşleşmeyi bozmasın: "SIEMENS" ile "Siemens" aynı sayılır.
    const duz = (t: string) => t.toLowerCase().replace(/\u0307/g, "").replaceAll("ı", "i");
    const ilk = duz(k.split(" ")[0]);
    return liste(k)?.musteri_id ?? musteriler.find((m) => !m.ust_musteri_id && duz(m.ad).split(/\s+/).includes(ilk))?.id ?? null;
  };
  const secili = liste(katalog);
  const S = secili ? await hepsi<Satir>((s) => s.from("fiyat_satir").select("liste_id,urun_id,birim_fiyat").eq("liste_id", secili.id).order("urun_id"), sb) : [];
  const SAYI = L.length ? await hepsi<{ liste_id: number; urun_id: number }>((s) => s.from("fiyat_satir").select("liste_id,urun_id").in("liste_id", L.map((l) => l.id)).order("urun_id"), sb) : [];
  const fiyatli = (k: string) => { const l = liste(k); return l ? SAYI.filter((x) => x.liste_id === l.id).length : 0; };
  const urunler = U.filter((u) => (u.katalog ?? "Diğer") === katalog).map(({ id, kod, ad, birim }) => ({ id, kod, ad, birim }));
  const ilk = Object.fromEntries(S.map((s) => [s.urun_id, kutu(sayidan(s.birim_fiyat, PARA), PARA)]));

  return (
    <>
      <nav aria-label="Katalog" className="mb-4 flex gap-2 -mx-px -mt-px overflow-x-auto px-px pt-px pb-1 [scrollbar-width:none]">
        {kataloglar.map((k) => {
          const n = U.filter((u) => (u.katalog ?? "Diğer") === k).length, f = fiyatli(k), on = k === katalog;
          return (
            <Link key={k} href={`/fiyat?k=${encodeURIComponent(k)}`} aria-current={on ? "true" : undefined}
              className={cn("flex h-14 shrink-0 items-center gap-3 rounded-lg py-2 pr-5 pl-3 outline-none focus-visible:ring-2 focus-visible:ring-navy", on ? "bg-card shadow-kabarik ring-[1.5px] ring-navy" : "bg-yuz shadow-kabarik-kucuk hover:bg-card")}>
              <KatIkon kat={k} />
              <span className="leading-tight"><b className="block font-semibold whitespace-nowrap">{k}</b><span className={cn("t-kucuk", !f && "text-late")}>{f ? <><span className="sayi">{f} / {n}</span> fiyatlı</> : "Fiyat girilmedi"}</span></span>
            </Link>
          );
        })}
        <p className="ml-auto self-center text-right t-yan max-lg:hidden">{secili ? <>Son değişiklik <span className="sayi">{gun(secili.gecerli_bas)}</span></> : "Bu katalogda henüz fiyat yok"}</p>
      </nav>
      <FiyatForm key={`${katalog}:${secili?.id ?? 0}:${Object.values(ilk).join("")}`} musteri={musteriOf(katalog)} katalog={katalog} urunler={urunler} ilk={ilk} duzenler={yetki.data === true} />
    </>
  );
}

export default function Fiyat({ searchParams }: { searchParams: Arama }) {
  return (
    <YalnizMasaustu ad="Fiyat Listeleri" yerine={[{ href: "/ana", ad: "Ana Ekran" }, { href: "/satis", ad: "Açık Siparişler" }]}>
      <SayfaBasi baslik="Fiyat Listeleri" alt="Tutarlar KDV hariç, TL. Eski fiyatlar tarihiyle saklanır; açılmış hakedişler değişmez" />
      <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
        <Icerik sp={searchParams} />
      </Suspense>
    </YalnizMasaustu>
  );
}

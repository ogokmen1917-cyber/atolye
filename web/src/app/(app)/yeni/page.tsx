import { Suspense } from "react";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { YeniForm, type Istasyon, type Musteri, type Urun } from "./yeni-form";

export const metadata = { title: "Yeni Kayıt · AtOlye 2.0" };

const baslik = (t: string | null) =>
  (t ?? "").toLocaleLowerCase("tr").replace(/(^|[\s.(/-])\S/g, (c) => c.toLocaleUpperCase("tr"));
const BIRIM: Record<string, string> = { adet: "Adet", m: "Metre", m2: "m²", takim: "Takım", kg: "Kg" };

async function Form() {
  const sb = await sunucuSb();
  const [ben, M, B, U, son, C] = await Promise.all([
    benKimim(),
    hepsi<{ id: number; ad: string; ust_musteri_id: number | null; vergi_dairesi: string | null; vergi_no: string | null; fatura_adresi: string | null }>((s) => s.from("musteri").select("id,ad,ust_musteri_id,vergi_dairesi,vergi_no,fatura_adresi").eq("aktif", true).order("ad"), sb),
    hepsi<{ id: number; ad: string; musteri_id: number | null; uhk_kodu: string | null; il: string | null; ilce: string | null; adres: string | null; yetkili: string | null; telefon: string | null }>((s) => s.from("bayi").select("id,ad,musteri_id,uhk_kodu,il,ilce,adres,yetkili,telefon").order("ad"), sb),
    hepsi<{ id: number; kod: string; ad: string; katalog: string | null; birim: string | null; tur: string | null }>((s) => s.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).order("id"), sb),
    hepsi<{ no: string | null }>((s) => s.from("siparis").select("no").order("id"), sb),
    hepsi<{ id: number; ad: string }>((s) => s.from("kisi").select("id,ad").eq("rol", "cizim").eq("aktif", true).order("ad"), sb),
  ]);
  // Yalnız "SIP-15582" biçimindeki numaralar sayılır; birleşik numarada ("SIP-15426/SIP-15582") her parça ayrı okunur.
  const mx = Math.max(0, ...son.flatMap((x) => String(x.no ?? "").split("/").map((p) => +(/^\s*SIP-(\d{1,7})\s*$/i.exec(p)?.[1] ?? 0))));
  const musteriler: Musteri[] = M.map((m) => ({ id: m.id, ad: baslik(m.ad), ust: m.ust_musteri_id, vd: m.vergi_dairesi ?? "", vn: m.vergi_no ?? "", fa: m.fatura_adresi ?? "" }));
  // İl ve ilçe veritabanındaki haliyle gelir: kayıtta geri yazıldığı için biçimi değiştirilmez.
  const istasyonlar: Istasyon[] = B.filter((b) => b.musteri_id).map((b) => ({ id: b.id, ad: baslik(b.ad), musteri: b.musteri_id!, uhk: b.uhk_kodu ?? "", il: b.il ?? "", ilce: b.ilce ?? "", adres: b.adres ?? "", yetkili: b.yetkili ?? "", telefon: b.telefon ?? "" }));
  const urunler: Urun[] = U.filter((u) => u.katalog).map((u) => ({ id: u.id, kod: u.kod, ad: baslik(u.ad), katalog: u.katalog!, tur: u.tur ?? "uretim", birim: BIRIM[u.birim ?? ""] ?? baslik(u.birim) }));
  return <YeniForm temsilci={baslik(ben?.ad ?? "")} onerilenNo={"SIP-" + (mx + 1)} bugun={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })} musteriler={musteriler} istasyonlar={istasyonlar} urunler={urunler} cizimciler={C.map((c) => ({ id: c.id, ad: baslik(c.ad) }))} />;
}

export default function Yeni() {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <Form />
    </Suspense>
  );
}

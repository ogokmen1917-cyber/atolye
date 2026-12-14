"use server";
// Komut paletinin verisi: sipariş dizini, ürün kartları, iller ve müşteriler. Palet açılınca bir kez okunur, arama tarayıcıda yapılır.
import { bugunTr, kisaAd, ASAMA_AD } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export type PaletSiparis = { id: number; no: string; ad: string; il: string; asama: string };
export type PaletUrun = { id: number; kod: string; ad: string; katalog: string };
export type PaletVeri = { siparis: PaletSiparis[]; urun: PaletUrun[]; iller: string[]; kategoriler: string[]; bugun: string; uretimci: boolean };

export async function paletVeri(): Promise<PaletVeri | null> {
  const ben = await benKimim();
  if (!ben) return null;
  const sb = await sunucuSb();
  const [L, U] = await Promise.all([hepsi<{ siparis_id: number; no: string; bayi: string | null; il: string | null; kategori: string | null; asama: string }>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,kategori,asama").order("siparis_id", { ascending: false }), sb),
    hepsi<{ id: number; kod: string; ad: string; katalog: string | null }>((s) => s.from("urun").select("id,kod,ad,katalog").eq("aktif", true).order("kod"), sb)]);
  return {
    siparis: L.map((x) => ({ id: x.siparis_id, no: x.no, ad: kisaAd(x.bayi), il: x.il ?? "", asama: ASAMA_AD[x.asama] ?? x.asama })),
    urun: U.map((u) => ({ id: u.id, kod: u.kod, ad: u.ad, katalog: u.katalog ?? "" })),
    iller: [...new Set(L.map((x) => x.il).filter((v): v is string => !!v))], kategoriler: [...new Set(L.map((x) => x.kategori).filter((v): v is string => !!v))],
    bugun: bugunTr(), uretimci: ben.rol === "usta" || ben.rol === "uretim_mudur",
  };
}

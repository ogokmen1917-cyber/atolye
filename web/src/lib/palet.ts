"use server";
// Komut paletinin verisi: sipariş dizini, iller ve müşteriler. Palet açılınca bir kez okunur, arama tarayıcıda yapılır.
import { bugunTr, kisaAd, ASAMA_AD } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export type PaletSiparis = { id: number; no: string; ad: string; il: string; asama: string };
export type PaletVeri = { siparis: PaletSiparis[]; iller: string[]; kategoriler: string[]; bugun: string; uretimci: boolean };

export async function paletVeri(): Promise<PaletVeri | null> {
  const ben = await benKimim();
  if (!ben) return null;
  const sb = await sunucuSb();
  const L = await hepsi<{ siparis_id: number; no: string; bayi: string | null; il: string | null; kategori: string | null; asama: string }>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,kategori,asama").order("siparis_id", { ascending: false }), sb);
  return {
    siparis: L.map((x) => ({ id: x.siparis_id, no: x.no, ad: kisaAd(x.bayi), il: x.il ?? "", asama: ASAMA_AD[x.asama] ?? x.asama })),
    iller: [...new Set(L.map((x) => x.il).filter((v): v is string => !!v))], kategoriler: [...new Set(L.map((x) => x.kategori).filter((v): v is string => !!v))],
    bugun: bugunTr(), uretimci: ben.rol === "usta" || ben.rol === "uretim_mudur",
  };
}

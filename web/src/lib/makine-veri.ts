// Makine ekranlarının ortak okuması.
import { baslik } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
export type Makine = { id: number; ad: string; tur: string; bolum_id: number | null; marka: string | null; model: string | null; seri_no: string | null; demirbas_kodu: string | null; konum: string | null; durum: "calisiyor" | "bakimda" | "arizali" };
/** Envanterde aynı adla birden çok makine var; onlar demirbaş kodu, yoksa markayla ayrılır. */
export function makineAdlari<T extends { ad: string; demirbas_kodu: string | null; marka: string | null; model: string | null }>(L: T[]): T[] {
  const n = (s: string) => s.trim().toLocaleUpperCase("tr"), say = new Map<string, number>();
  for (const m of L) say.set(n(m.ad), (say.get(n(m.ad)) ?? 0) + 1);
  return L.map((m) => { const a = m.ad.trim().replace(/\s*(makinesi|mak\.)/i, ""), ad = a === a.toLocaleUpperCase("tr") ? baslik(a) : a; return { ...m, ad: (say.get(n(m.ad)) ?? 0) > 1 ? [ad, m.demirbas_kodu ?? [m.marka, m.model].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : ad }; });
}
export type Plan = { id: number; makine_id: number; ad: string; tekrar: string; kim: string; sonraki: string | null; saat: number | null };
export type Ariza = { id: number; makine_id: number; durdu: boolean; neden: string; aciklama: string | null; bildiren_id: number; acildi_at: string; parca: string | null; parca_gun: string | null; kapandi_at: string | null; cozum: string | null; durus_saat: number | null };
export type MDosya = { id: number; makine_id: number; tip: string; ad: string; yol: string; bitis: string | null };
export type Yetkili = { makine_id: number; personel_id: number; ad: string; seviye: number; onayli: boolean };
export async function makineVeri(sb: Sb) {
  const [M, P, A, D, Y, B] = await Promise.all([
    sb.from("makine").select("id,ad,tur,bolum_id,marka,model,seri_no,demirbas_kodu,konum,durum").neq("durum", "kullanim_disi").order("bolum_id").order("id"),
    hepsi<Plan>((s) => s.from("makine_plan").select("id,makine_id,ad,tekrar,kim,sonraki,saat").order("sonraki").order("id"), sb),
    hepsi<Ariza>((s) => s.from("makine_ariza").select("id,makine_id,durdu,neden,aciklama,bildiren_id,acildi_at,parca,parca_gun,kapandi_at,cozum,durus_saat").order("id", { ascending: false }), sb),
    hepsi<MDosya>((s) => s.from("makine_dosya").select("id,makine_id,tip,ad,yol,bitis").order("id", { ascending: false }), sb),
    sb.rpc("makine_yetkililer"), sb.from("bolum").select("id,ad").order("id"),
  ]);
  const bolum = ((B.data ?? []) as { id: number; ad: string }[]).map((b) => ({ id: b.id, ad: baslik(b.ad) })), bolumAd = new Map(bolum.map((b) => [b.id, b.ad]));
  return { M: makineAdlari((M.data ?? []) as Makine[]), P, A, D, Y: (Y.data ?? []) as Yetkili[], bolum, bolumAd };
}

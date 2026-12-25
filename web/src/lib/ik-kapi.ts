// İnsan Kaynakları ve SEÇ-G ekranlarının girişi. Yetkisi olmayan kendi açılış ekranına döner; veriyi ayrıca veritabanı kuralları korur.
import { redirect } from "next/navigation";
import { acilisEkrani, ekranGorur } from "@/lib/rol-menu";
import { baslik } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export async function kapi(yol: string) {
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  if (!ekranGorur(ben.rol, yol, ben.yetki)) redirect(acilisEkrani(ben.rol));
  return { ben, sb, ik: ben.rol === "yonetici" || ben.rol === "ik", secg: ben.rol === "yonetici" || ben.rol === "ik" || !!ben.yetki?.includes("secg"), yonetici: ben.rol === "yonetici" };
}
type Sb = Awaited<ReturnType<typeof sunucuSb>>;
/** Bölüm ve ekip adları; kişi kartında ve süzgeçte "fabrika:2", "saha:5" biçiminde anahtarlanır. */
export async function yerler(sb: Sb) {
  const [B, E] = await Promise.all([sb.from("bolum").select("id,ad").order("id"), sb.from("ekip").select("id,ad").order("id")]);
  const bolum = ((B.data ?? []) as { id: number; ad: string }[]).map((x) => ({ id: x.id, ad: baslik(x.ad) }));
  const ekip = ((E.data ?? []) as { id: number; ad: string }[]).map((x) => ({ id: x.id, ad: baslik(x.ad) }));
  const ad = new Map([...bolum.map((x) => ["fabrika:" + x.id, x.ad] as const), ...ekip.map((x) => ["saha:" + x.id, x.ad] as const), ["ofis:", "Ofis"] as const, ["fabrika:", "Fabrika · Bölüm Seçilmedi"] as const, ["saha:", "Montaj · Ekip Seçilmedi"] as const]);
  return { bolum, ekip, secenek: [...ad] as [string, string][], ad: (p: { yer: string; bolum_id: number | null; ekip_id: number | null }) => ad.get(yerAnahtar(p)) ?? "Bölüm Yok" };
}
export const yerAnahtar = (p: { yer: string; bolum_id: number | null; ekip_id: number | null }) => p.yer + ":" + (p.yer === "fabrika" ? (p.bolum_id ?? "") : p.yer === "saha" ? (p.ekip_id ?? "") : "");

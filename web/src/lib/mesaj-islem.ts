"use server";
// Mesajlar ve bildirimler. Her işlem kullanıcının kendi oturumuyla çalışır; kimin hangi kanalı gördüğünü veritabanı denetler.
import { revalidatePath } from "next/cache";
import { cevirici, rpcKur, type Sonuc } from "@/lib/islem-ortak";
import { sunucuSb } from "@/lib/supabase/server";

const cevir = cevirici({
  "Mesaj boş olamaz": "Mesaj boş olamaz.",
  "Mesaj en çok 2000 karakter olabilir": "Mesaj en çok 2000 karakter olabilir.",
  "Kişi bulunamadı": "Kişi bulunamadı ya da hesabı kapalı.",
});
const rpc = rpcKur(cevir);

export async function mesajGonder(kanal: number, metin: string, islem: string): Promise<Sonuc> {
  if (!metin.trim()) return { hata: "Mesaj boş olamaz." };
  return rpc("mesaj_gonder", { p_kanal: kanal, p_metin: metin }, islem, "Gönderildi");
}

/** Kanal açıldığında çağrılır: okunmamış sayısı ve o kanalın bildirimleri kapanır. */
export async function mesajOkundu(kanal: number): Promise<void> {
  const { error } = await (await sunucuSb()).rpc("mesaj_okundu", { p_kanal: kanal });
  if (!error) revalidatePath("/", "layout");
}

/** id verilmezse bütün bildirimler okundu olur. */
export async function bildirimOkundu(id?: number): Promise<Sonuc> {
  const { error } = await (await sunucuSb()).rpc("bildirim_okundu", { p_id: id ?? null });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: id ? "Okundu" : "Hepsi okundu" };
}

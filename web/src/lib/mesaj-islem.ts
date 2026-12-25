"use server";
// Mesajlar ve bildirimler. Her işlem kullanıcının kendi oturumuyla çalışır; kimin hangi kanalı gördüğünü veritabanı denetler.
import { revalidatePath } from "next/cache";
import { cevirici, rpcKur, type Sonuc } from "@/lib/islem-ortak";
import { sunucuSb } from "@/lib/supabase/server";

const cevir = cevirici({
  "Mesaj boş olamaz": "Mesaj boş olamaz.",
  "Mesaj en çok 2000 karakter olabilir": "Mesaj en çok 2000 karakter olabilir.",
  "Kişi bulunamadı": "Kişi bulunamadı ya da hesabı kapalı.",
  "Abonelik geçersiz": "Bu cihazın bildirim kaydı okunamadı; bildirimi kapatıp yeniden aç.",
  "Bu hesapta bildirime açık cihaz yok": "Önce bu cihazda bildirimi aç.",
  "Biraz bekle": "Az önce deneme gönderildi; bir dakika sonra yeniden dene.",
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

/** Bu cihazı telefona bildirim için kendi hesabına kaydeder. `abone`, tarayıcının verdiği kayıt (PushSubscription.toJSON()). */
export async function pushAboneYaz(abone: { endpoint?: string; keys?: Record<string, string> }, cihaz: string): Promise<Sonuc> {
  if (!abone?.endpoint || !abone.keys?.p256dh || !abone.keys?.auth) return { hata: "Bu cihazın bildirim kaydı okunamadı." };
  const { error } = await (await sunucuSb()).rpc("push_abone_yaz", { p_endpoint: abone.endpoint, p_sub: { endpoint: abone.endpoint, keys: { p256dh: abone.keys.p256dh, auth: abone.keys.auth } }, p_ua: cihaz.slice(0, 300) });
  return error ? { hata: cevir(error) } : { mesaj: "Bu cihazda bildirim açıldı" };
}

export async function pushAboneSil(endpoint: string): Promise<Sonuc> {
  const { error } = await (await sunucuSb()).rpc("push_abone_sil", { p_endpoint: endpoint });
  return error ? { hata: cevir(error) } : { mesaj: "Bu cihazda bildirim kapatıldı" };
}

/** Kendine deneme bildirimi yollar. */
export async function pushDene(): Promise<Sonuc> {
  const { error } = await (await sunucuSb()).rpc("push_dene");
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Deneme gönderildi; birkaç saniye içinde gelir" };
}

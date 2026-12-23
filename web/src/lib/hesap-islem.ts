"use server";
// Hesap isteği, onay, ret, rol ve pasife alma. Yetki kontrolünü veritabanı fonksiyonları yapar (yalnız yönetici).
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sunucuSb, benKimim } from "@/lib/supabase/server";
import { acilisEkrani } from "@/lib/rol-menu";
import { ROL_AD } from "@/lib/hesap";

export type Sonuc = { hata?: string; mesaj?: string };
export type IstekDurum = { hata?: string; tamam?: boolean };

const HATA: Record<string, string> = {
  "Yetki yok": "Bu işlem için yönetici olman gerekiyor.",
  "Rol seç": "Önce rol seç.",
  "Ad gerekli": "Kişinin adını yaz.",
  "Hesap bulunamadı": "Hesap bulunamadı; sayfayı yenile.",
  "Bu hesap zaten bir kişiye bağlı": "Bu hesap zaten bağlanmış; sayfayı yenile.",
  "Bu kişinin zaten bir hesabı var": "Seçtiğin kişinin zaten bir hesabı var. Başka kişi seç ya da Yeni kişi de.",
  "Kendi rolünü ya da durumunu değiştiremezsin": "Kendi rolünü ya da durumunu değiştiremezsin.",
  "Son yönetici düşürülemez": "Son yönetici düşürülemez; önce başka birini yönetici yap.",
  "Bu hesap bir kişiye bağlı; reddetmek yerine pasife al": "Bu hesap bağlanmış; reddetmek yerine pasife al.",
};
const cevir = (e: { message?: string }) => HATA[e.message ?? ""] ?? (e.message?.startsWith("E-posta doğrulanmadı") ? "Kişi henüz e-postasındaki doğrulama bağlantısına basmadı." : `İşlem yapılamadı: ${e.message}`);
const uuid = (v?: string) => (/^[0-9a-f-]{36}$/i.test(v ?? "") ? v! : crypto.randomUUID());

async function rpc(fn: string, args: Record<string, unknown>, islem: string | undefined, mesaj: string): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { error } = await sb.rpc(fn, { ...args, p_islem: uuid(islem) });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj };
}

export async function hesapOnayla(a: { auth: string; kisi: number | null; ad: string; rol: string; yetki: string[]; islem?: string }): Promise<Sonuc> {
  if (!a.rol) return { hata: "Önce rol seç." };
  return rpc("hesap_onayla", { p_auth: a.auth, p_kisi_id: a.kisi, p_ad: a.ad, p_rol: a.rol, p_yetki: a.yetki }, a.islem, "Hesap onaylandı, artık giriş yapabilir");
}
export async function hesapReddet(auth: string, islem?: string): Promise<Sonuc> {
  return rpc("hesap_reddet", { p_auth: auth }, islem, "İstek reddedildi");
}
export async function kullaniciGuncelle(a: { kisi: number; rol: string; yetki: string[]; aktif: boolean; islem?: string }): Promise<Sonuc> {
  return rpc("kullanici_guncelle", { p_kisi_id: a.kisi, p_rol: a.rol, p_yetki: a.yetki, p_aktif: a.aktif }, a.islem, a.aktif ? "Kaydedildi" : "Pasife alındı; artık giriş yapamaz");
}

/** Giriş ekranındaki Hesap İste. Hesap var mı yok mu söylemez; her durumda aynı mesaj çıkar. */
export async function hesapIste(_: IstekDurum, form: FormData): Promise<IstekDurum> {
  const ad = String(form.get("ad") ?? "").trim().replace(/\s+/g, " ");
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const neden = String(form.get("neden") ?? "").trim().slice(0, 200);
  if (ad.length < 3 || !ad.includes(" ")) return { hata: "Adını ve soyadını yaz." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { hata: "Geçerli bir e-posta yaz." };
  if (password.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  const h = await headers();
  const kok = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const sb = await sunucuSb();
  const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: `${kok}/giris/dogrula`, data: { atolye2_istek: true, ad: ad.slice(0, 80), neden } } });
  if (error?.status === 429) return { hata: "Çok sık denendi. Birkaç dakika sonra tekrar dene." };
  if (error && /password/i.test(error.message)) return { hata: "Bu şifre kabul edilmedi. Daha güçlü bir şifre dene." };
  if (error) return { hata: "İstek gönderilemedi. Biraz sonra tekrar dene." };
  await sb.auth.signOut();
  return { tamam: true };
}

/** "Bu rolle bak": yalnız menüyü o rolün gözünden gösterir; veri yetkisi yöneticinin kalır. */
export async function rolleBak(rol: string | null) {
  const ben = await benKimim();
  if (ben?.rol !== "yonetici") return;
  const c = await cookies();
  if (rol && !ROL_AD[rol]) return;
  if (rol) c.set("onizle_rol", rol, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 3600 });
  else c.delete("onizle_rol");
  redirect(rol ? acilisEkrani(rol) : "/ayarlar");
}

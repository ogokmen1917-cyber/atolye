"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sunucuSb } from "@/lib/supabase/server";
import { acilisEkrani } from "@/lib/rol-menu";

export type SifreDurum = { hata?: string; tamam?: boolean };

/** Sıfırlama bağlantısını e-postaya yollar. Hesap var mı yok mu söylemez; her durumda aynı mesaj çıkar. */
export async function sifirlamaIste(_: SifreDurum, form: FormData): Promise<SifreDurum> {
  const email = String(form.get("email") ?? "").trim();
  if (!email) return { hata: "E-posta gerekli." };
  const h = await headers();
  const kok = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const sb = await sunucuSb();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${kok}/giris/kod` });
  // Çok sık istek gibi geçici hatalar dışında sonucu gizleriz.
  if (error && error.status === 429) return { hata: "Çok sık istendi. Birkaç dakika sonra tekrar dene." };
  return { tamam: true };
}

/** Sıfırlama bağlantısıyla açılan oturumda yeni şifreyi kaydeder. */
export async function yeniSifreKaydet(_: SifreDurum, form: FormData): Promise<SifreDurum> {
  const sifre = String(form.get("sifre") ?? "");
  const tekrar = String(form.get("tekrar") ?? "");
  if (sifre.length < 8) return { hata: "Şifre en az 8 karakter olmalı." };
  if (sifre !== tekrar) return { hata: "İki şifre aynı değil." };
  const sb = await sunucuSb();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return { hata: "Bağlantının süresi dolmuş. Şifremi unuttum ekranından yeni bağlantı iste." };
  const { error } = await sb.auth.updateUser({ password: sifre });
  if (error) return { hata: "Şifre kaydedilemedi. Daha önce kullanmadığın, daha güçlü bir şifre dene." };
  const { data: kisi } = await sb.from("kisi").select("rol").eq("auth_id", u.user.id).maybeSingle();
  redirect(acilisEkrani((kisi?.rol as string) ?? ""));
}

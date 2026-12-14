"use server";
import { redirect } from "next/navigation";
import { sunucuSb } from "@/lib/supabase/server";
import { acilisEkrani } from "@/lib/rol-menu";

export type GirisDurum = { hata?: string };

export async function girisYap(_: GirisDurum, form: FormData): Promise<GirisDurum> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { hata: "E-posta ve şifre gerekli." };
  const sb = await sunucuSb();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) return { hata: "Giriş yapılamadı. E-posta ya da şifre hatalı." };
  const { data: kisi } = await sb.from("kisi").select("id,rol").eq("auth_id", data.user.id).maybeSingle();
  if (!kisi) {
    await sb.auth.signOut();
    return { hata: "Bu hesap AtOlye 2.0 için tanımlı değil." };
  }
  // Her rol kendi işinin ekranında açılır (usta QR Oku, montaj Montaj...).
  redirect(acilisEkrani(kisi.rol as string));
}

export async function cikisYap() {
  const sb = await sunucuSb();
  await sb.auth.signOut();
  redirect("/giris");
}

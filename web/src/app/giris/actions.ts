"use server";
import { redirect } from "next/navigation";
import { sunucuSb } from "@/lib/supabase/server";
import { acilisEkrani } from "@/lib/rol-menu";

export type GirisDurum = { hata?: string; bekliyor?: boolean };

export async function girisYap(_: GirisDurum, form: FormData): Promise<GirisDurum> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { hata: "E-posta ve şifre gerekli." };
  const sb = await sunucuSb();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") return { hata: "E-postan doğrulanmadı. Gelen kutundaki (ya da spam klasöründeki) doğrulama bağlantısına bas." };
  if (error || !data.user) return { hata: "Giriş yapılamadı. E-posta ya da şifre hatalı." };
  const { data: kisi } = await sb.from("kisi").select("id,rol").eq("auth_id", data.user.id).eq("aktif", true).maybeSingle();
  if (!kisi) {
    const { data: durum } = await sb.rpc("hesap_durumum");
    await sb.auth.signOut();
    if (durum === "pasif") return { hata: "Hesabın kapatılmış. Yöneticiyle konuş." };
    if (durum === "ret") return { hata: "Hesap isteğin onaylanmadı. Yöneticiyle konuş." };
    return { hata: "Hesabın yönetici onayı bekliyor. Onaylanınca bu e-posta ve şifreyle girebilirsin.", bekliyor: true };
  }
  // Her rol kendi işinin ekranında açılır (usta QR Oku, montaj Montaj...).
  redirect(acilisEkrani(kisi.rol as string));
}

export async function cikisYap() {
  const sb = await sunucuSb();
  await sb.auth.signOut();
  redirect("/giris");
}

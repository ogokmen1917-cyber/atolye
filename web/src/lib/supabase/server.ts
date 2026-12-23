import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { CEREZ, SCHEMA, SUPABASE_KEY, SUPABASE_URL } from "./config";

/** Sunucu tarafı istemci: her sorgu, çerezdeki kullanıcının kendi oturumuyla (RLS altında) çalışır. */
export async function sunucuSb() {
  await connection(); // her istekte çalışır, önbelleğe alınmaz
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    db: { schema: SCHEMA },
    cookieOptions: CEREZ,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Sunucu bileşeninden çağrıldıysa çerez yazılamaz; oturumu proxy yeniler.
        }
      },
    },
  });
}

export type Kisi = { id: number; ad: string; rol: string; yetki: string[] | null };

/** Giriş yapan kişinin AtOlye kaydı; yoksa null. */
export async function benKimim(): Promise<Kisi | null> {
  const sb = await sunucuSb();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return null;
  const { data } = await sb.from("kisi").select("id,ad,rol,yetki").eq("auth_id", u.user.id).eq("aktif", true).maybeSingle();
  return (data as Kisi) ?? null;
}

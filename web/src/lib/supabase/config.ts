// Herkese açık (publishable) anahtar: tarayıcıda görünmesi normaldir, erişimi RLS belirler.
// Gizli (service) anahtar bu projede hiçbir yerde kullanılmaz.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://pbdukdxexkjeiasftmuo.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_A9WD6qkllAHjgV_Wz2MWKw_R1XDf8Lf";
export const SCHEMA = "v2";

// Oturum çerezi tarayıcıdaki betiklere kapalıdır (httpOnly); oturumu yalnız sunucu okur ve yeniler.
export const CEREZ = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
export const KOVA = "dosyalar";

// Oturum imzasını doğrulayan herkese açık anahtar (/auth/v1/.well-known/jwks.json). Elde durunca her sayfa açılışında
// kimlik için veritabanı sunucusuna gidilmez. Supabase'de anahtar değişirse yenisi oradan kendiliğinden okunur.
const IMZA = {
  keys: [{ alg: "ES256", crv: "P-256", ext: true, key_ops: ["verify"], kid: "854790c7-8656-4144-b8c9-85ca42298a5a", kty: "EC" as const, use: "sig", x: "g6Fg9aUIppwL_7uHnbRP63BG053c8QhjMKSWBj6HDnE", y: "1qPTylxm5aft7SqyT5QveC4e0Qq55ftu__oOWUlOMYE" }],
};

type Oturum = { auth: {
  getClaims: (jwt?: string, o?: { jwks?: typeof IMZA }) => Promise<{ data: { claims: { sub?: string } } | null; error: unknown }>;
  getUser: () => Promise<{ data: { user: { id: string } | null } }>;
} };

/** Giriş yapanın hesap kimliği; oturum yoksa null. İmza yerelde doğrulanır, süresi dolan oturum yenilenir; yerelde doğrulanamazsa sunucuya sorulur. */
export async function oturumKimligi(sb: Oturum): Promise<string | null> {
  try {
    const { data, error } = await sb.auth.getClaims(undefined, { jwks: IMZA });
    if (!error) return data?.claims.sub ?? null;
  } catch { /* okunamayan imza: aşağıda sunucuya sorulur */ }
  const { data } = await sb.auth.getUser();
  return data.user?.id ?? null;
}

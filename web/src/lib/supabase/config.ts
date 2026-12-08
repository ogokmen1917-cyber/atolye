// Herkese açık (publishable) anahtar: tarayıcıda görünmesi normaldir, erişimi RLS belirler.
// Gizli (service) anahtar bu projede hiçbir yerde kullanılmaz.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://pbdukdxexkjeiasftmuo.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_A9WD6qkllAHjgV_Wz2MWKw_R1XDf8Lf";
export const SCHEMA = "v2";

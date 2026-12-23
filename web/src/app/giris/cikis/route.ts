import { NextResponse, type NextRequest } from "next/server";
import { sunucuSb } from "@/lib/supabase/server";

// Oturumu olup 2.0'da aktif kişisi olmayan hesap (onay bekleyen, pasif, yalnız 1.0) buraya düşer:
// oturum kapatılır, giriş ekranı durumu söyler. Böylece /giris ile uygulama arasında döngü olmaz.
export async function GET(request: NextRequest) {
  const sb = await sunucuSb();
  const { data: durum } = await sb.rpc("hesap_durumum");
  await sb.auth.signOut();
  const url = request.nextUrl.clone();
  url.pathname = "/giris";
  url.search = "";
  if (typeof durum === "string" && durum !== "bagli" && durum !== "yok") url.searchParams.set("hesap", durum);
  return NextResponse.redirect(url);
}

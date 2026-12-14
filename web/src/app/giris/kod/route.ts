import { NextResponse, type NextRequest } from "next/server";
import { sunucuSb } from "@/lib/supabase/server";

// E-postadaki sıfırlama bağlantısı buraya döner: koddan oturum açılır, yeni şifre ekranına geçilir.
export async function GET(request: NextRequest) {
  const kod = request.nextUrl.searchParams.get("code");
  const url = request.nextUrl.clone();
  url.search = "";
  if (kod) {
    const sb = await sunucuSb();
    const { error } = await sb.auth.exchangeCodeForSession(kod);
    if (!error) {
      url.pathname = "/giris/yeni-sifre";
      return NextResponse.redirect(url);
    }
  }
  url.pathname = "/giris/sifre/gecersiz";
  return NextResponse.redirect(url);
}

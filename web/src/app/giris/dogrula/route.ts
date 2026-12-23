import { NextResponse, type NextRequest } from "next/server";
import { sunucuSb } from "@/lib/supabase/server";

// Hesap İste'den sonra e-postadaki doğrulama bağlantısı buraya döner. E-posta doğrulanır, oturum kapatılır;
// kişi yönetici onayından sonra kendi şifresiyle girer.
export async function GET(request: NextRequest) {
  const kod = request.nextUrl.searchParams.get("code");
  const url = request.nextUrl.clone();
  url.search = "";
  url.pathname = "/giris";
  if (kod) {
    const sb = await sunucuSb();
    const { error } = await sb.auth.exchangeCodeForSession(kod);
    await sb.auth.signOut();
    url.searchParams.set("dogrulama", error ? "gecersiz" : "tamam");
  } else url.searchParams.set("dogrulama", "gecersiz");
  return NextResponse.redirect(url);
}

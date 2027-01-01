import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { CEREZ, oturumKimligi, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

// Her istekte oturumu yeniler; girişsiz kullanıcıyı /giris sayfasına yollar.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const sb = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookieOptions: CEREZ,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const girisli = !!(await oturumKimligi(sb));
  const giris = request.nextUrl.pathname.startsWith("/giris");
  if (!girisli && !giris) {
    const url = request.nextUrl.clone();
    url.pathname = "/giris";
    url.search = "";
    return NextResponse.redirect(url);
  }
  // Sıfırlama bağlantısı oturum açtıktan sonra da yeni şifre ekranında kalmalı.
  const sifreYolu = /^\/giris\/(kod|yeni-sifre|dogrula|cikis)(\/|$)/.test(request.nextUrl.pathname);
  if (girisli && giris && !sifreYolu) {
    const url = request.nextUrl.clone();
    url.pathname = "/ana";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)"],
};

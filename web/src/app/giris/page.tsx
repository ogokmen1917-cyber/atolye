import { Suspense } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { GirisForm } from "./form";
import { IstekForm } from "./istek-form";

export const metadata = { title: "Giriş · AtOlye 2.0" };

const MESAJ: Record<string, [string, string]> = {
  tamam: ["E-postan doğrulandı", "İsteğin yöneticiye gitti. Onaylanınca bu e-posta ve şifreyle girebilirsin."],
  gecersiz: ["Bağlantının süresi dolmuş", "Doğrulama bağlantısı geçersiz ya da kullanılmış. Hesap İste'yi yeniden doldur."],
};
const HESAP: Record<string, [string, string]> = {
  bekliyor: ["Onay bekleniyor", "Hesabın henüz 2.0'a bağlanmadı. Yönetici onaylayınca aynı e-posta ve şifreyle girebilirsin."],
  pasif: ["Hesabın kapalı", "Bu hesap 2.0'da pasife alınmış. Yöneticiyle konuş."],
  ret: ["İstek onaylanmadı", "Hesap isteğin onaylanmadı. Yöneticiyle konuş."],
};

async function Icerik({ searchParams }: { searchParams: Promise<{ sekme?: string; dogrulama?: string; hesap?: string }> }) {
  const p = await searchParams;
  const iste = p.sekme === "iste";
  const m = p.dogrulama ? MESAJ[p.dogrulama] : p.hesap ? HESAP[p.hesap] : undefined;
  return (
    <>
        {m ? <div role="status" className={cn("mb-4 rounded-lg px-3 py-2 text-sm", p.dogrulama === "tamam" ? "bg-done-soft text-done" : "bg-warn-soft text-warn")}><b className="font-semibold">{m[0]}.</b> {m[1]}</div> : null}
        <nav aria-label="Giriş ya da hesap iste" className="anahtar mb-5 flex w-full">
          <Link href="/giris" aria-current={!iste ? "true" : undefined} className="anahtar-oge flex-1 justify-center">Giriş</Link>
          <Link href="/giris?sekme=iste" aria-current={iste ? "true" : undefined} className="anahtar-oge flex-1 justify-center">Hesap İste</Link>
        </nav>
        {iste ? <IstekForm /> : <GirisForm />}
    </>
  );
}

export default function Giris({ searchParams }: { searchParams: Promise<{ sekme?: string; dogrulama?: string; hesap?: string }> }) {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7">
        <Logo tur="tam" className="mx-auto mb-3 h-[92px] w-auto text-foreground" />
        <p className="mb-5 text-center text-sm text-muted-foreground">İş takip sistemi</p>
        <Suspense fallback={<div className="h-72 animate-pulse rounded-xl bg-tile" />}><Icerik searchParams={searchParams} /></Suspense>
      </div>
    </main>
  );
}

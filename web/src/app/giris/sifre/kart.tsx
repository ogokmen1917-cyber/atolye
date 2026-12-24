import Link from "next/link";
import { Logo } from "@/components/logo";
import { SifirlamaForm } from "./form";

/** Şifremi unuttum kartı; geçersiz bağlantı sayfası da uyarıyla aynı kartı kullanır. */
export function SifirlamaKarti({ uyari }: { uyari?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7">
        <Logo tur="tam" className="mx-auto mb-3 h-[92px] w-auto text-foreground" />
        <p className="mt-1 mb-6 text-sm text-muted-foreground">İş e-postanı yaz, şifre sıfırlama bağlantısı gelsin.</p>
        {uyari ? <p role="alert" className="mb-4 rounded-lg bg-late-soft px-3 py-2 text-sm text-late">{uyari}</p> : null}
        <SifirlamaForm />
        <p className="mt-5 text-center">
          <Link href="/giris" className="text-sm font-semibold text-navy underline-offset-4 hover:underline">Girişe dön</Link>
        </p>
      </div>
    </main>
  );
}

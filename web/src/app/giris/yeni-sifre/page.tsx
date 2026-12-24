import { Logo } from "@/components/logo";
import { YeniSifreForm } from "./form";

export const metadata = { title: "Yeni Şifre · AtOlye 2.0" };

export default function YeniSifre() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7">
        <Logo tur="tam" className="mx-auto mb-3 h-[92px] w-auto text-foreground" />
        <p className="mt-1 mb-6 text-sm text-muted-foreground">Yeni şifreni belirle. En az 8 karakter.</p>
        <YeniSifreForm />
      </div>
    </main>
  );
}

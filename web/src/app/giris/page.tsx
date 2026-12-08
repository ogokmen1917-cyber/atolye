import { Logo } from "@/components/logo";
import { GirisForm } from "./form";

export const metadata = { title: "Giriş · AtOlye 2.0" };

export default function Giris() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7">
        <Logo className="text-2xl text-foreground" />
        <p className="mt-1 mb-6 text-sm text-muted-foreground">İş hesabınla giriş yap</p>
        <GirisForm />
      </div>
    </main>
  );
}

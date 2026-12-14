"use client";
import { useActionState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GIRIS_ETIKET, GIRIS_KUTU, SifreKutusu } from "@/components/sifre-kutusu";
import { girisYap, type GirisDurum } from "./actions";

export function GirisForm() {
  const [durum, action, bekliyor] = useActionState<GirisDurum, FormData>(girisYap, {});
  return (
    <form action={action} className="grid gap-4">
      {durum.hata ? (
        <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 text-sm text-late">
          {durum.hata}
        </p>
      ) : null}
      <div className="grid gap-2">
        <Label htmlFor="email" className={GIRIS_ETIKET}>E-posta</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className={GIRIS_KUTU} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password" className={GIRIS_ETIKET}>Şifre</Label>
        <SifreKutusu id="password" name="password" autoComplete="current-password" required />
      </div>
      <Button type="submit" disabled={bekliyor} className="h-12 rounded-[10px] text-base">
        {bekliyor ? "Giriş Yapılıyor…" : "Giriş Yap"}
      </Button>
      <div className="text-center">
        <Link href="/giris/sifre" className="text-sm font-semibold text-navy underline-offset-4 hover:underline">Şifremi unuttum</Link>
        <p className="mt-0.5 t-kucuk">E-postana sıfırlama bağlantısı gelir</p>
      </div>
    </form>
  );
}

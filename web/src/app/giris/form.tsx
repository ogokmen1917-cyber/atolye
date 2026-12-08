"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
        <Label htmlFor="email">E-posta</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className="h-12 text-base" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">Şifre</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required className="h-12 text-base" />
      </div>
      <Button type="submit" disabled={bekliyor} className="h-12 text-base">
        {bekliyor ? "Giriş Yapılıyor…" : "Giriş Yap"}
      </Button>
    </form>
  );
}

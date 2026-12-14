"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GIRIS_ETIKET, GIRIS_KUTU } from "@/components/sifre-kutusu";
import { sifirlamaIste, type SifreDurum } from "../sifre-actions";

export function SifirlamaForm() {
  const [durum, action, bekliyor] = useActionState<SifreDurum, FormData>(sifirlamaIste, {});
  if (durum.tamam) {
    return (
      <p role="status" className="rounded-lg bg-done-soft px-3 py-3 text-sm text-done">
        Bu e-posta kayıtlıysa sıfırlama bağlantısı gönderildi. Bağlantıyı bu cihazda, aynı tarayıcıda aç.
      </p>
    );
  }
  return (
    <form action={action} className="grid gap-4">
      {durum.hata ? <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 text-sm text-late">{durum.hata}</p> : null}
      <div className="grid gap-2">
        <Label htmlFor="email" className={GIRIS_ETIKET}>E-posta</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required className={GIRIS_KUTU} />
      </div>
      <Button type="submit" disabled={bekliyor} className="h-12 rounded-[10px] text-base">
        {bekliyor ? "Gönderiliyor…" : "Bağlantı Gönder"}
      </Button>
    </form>
  );
}

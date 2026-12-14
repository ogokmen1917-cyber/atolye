"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { GIRIS_ETIKET, SifreKutusu } from "@/components/sifre-kutusu";
import { yeniSifreKaydet, type SifreDurum } from "../sifre-actions";

export function YeniSifreForm() {
  const [durum, action, bekliyor] = useActionState<SifreDurum, FormData>(yeniSifreKaydet, {});
  return (
    <form action={action} className="grid gap-4">
      {durum.hata ? <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 text-sm text-late">{durum.hata}</p> : null}
      <div className="grid gap-2">
        <Label htmlFor="sifre" className={GIRIS_ETIKET}>Yeni şifre</Label>
        <SifreKutusu id="sifre" name="sifre" autoComplete="new-password" minLength={8} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="tekrar" className={GIRIS_ETIKET}>Yeni şifre (tekrar)</Label>
        <SifreKutusu id="tekrar" name="tekrar" autoComplete="new-password" minLength={8} required />
      </div>
      <Button type="submit" disabled={bekliyor} className="h-12 rounded-[10px] text-base">
        {bekliyor ? "Kaydediliyor…" : "Şifreyi Kaydet"}
      </Button>
    </form>
  );
}

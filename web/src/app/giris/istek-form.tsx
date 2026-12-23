"use client";
import { useActionState, useState } from "react";
import { Hourglass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GIRIS_ETIKET, GIRIS_KUTU, SifreKutusu } from "@/components/sifre-kutusu";
import { hesapIste, type IstekDurum } from "@/lib/hesap-islem";

export function IstekForm() {
  const [durum, action, bekliyor] = useActionState<IstekDurum, FormData>(hesapIste, {});
  // Kutular denetimli: hata dönünce React formu sıfırlar, yazılanlar kaybolmasın.
  const [v, setV] = useState({ ad: "", email: "", password: "", neden: "" });
  const k = (a: keyof typeof v) => ({ name: a, value: v[a], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [a]: e.target.value }) });
  if (durum.tamam) return (
    <div role="status" className="grid justify-items-center gap-2 py-2 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-warn-soft text-warn"><Hourglass className="size-5" aria-hidden /></span>
      <h2 className="text-lg font-semibold">E-postanı Kontrol Et</h2>
      <p className="text-sm text-muted-foreground">Gönderdiğimiz bağlantıya bas; e-postan doğrulanınca istek yöneticiye düşer. Onaylanınca bu e-posta ve şifreyle girersin.</p>
      <p className="t-kucuk">Gelmediyse spam klasörüne bak. 1.0&apos;da hesabın varsa e-posta gelmez: o hesapla girmeyi dene, yönetici 2.0&apos;a bağlayabilir.</p>
    </div>
  );
  return (
    <form action={action} className="grid gap-4">
      {durum.hata ? <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 text-sm text-late">{durum.hata}</p> : null}
      <div className="grid gap-2"><Label htmlFor="ad" className={GIRIS_ETIKET}>Ad Soyad</Label><Input id="ad" {...k("ad")} autoComplete="name" required minLength={3} maxLength={80} className={GIRIS_KUTU} /></div>
      <div className="grid gap-2"><Label htmlFor="email" className={GIRIS_ETIKET}>E-posta</Label><Input id="email" {...k("email")} type="email" autoComplete="email" required className={GIRIS_KUTU} /></div>
      <div className="grid gap-2"><Label htmlFor="password" className={GIRIS_ETIKET}>Şifre</Label><SifreKutusu id="password" {...k("password")} autoComplete="new-password" required minLength={8} /><p className="t-kucuk">En az 8 karakter</p></div>
      <div className="grid gap-2"><Label htmlFor="neden" className={GIRIS_ETIKET}>Ne için istiyorsun? (isteğe bağlı)</Label><Input id="neden" {...k("neden")} maxLength={200} placeholder="Örn. İK personel ve izin takibi" className={GIRIS_KUTU} /></div>
      <Button type="submit" disabled={bekliyor} className="h-12 rounded-[10px] text-base">{bekliyor ? "Gönderiliyor…" : "Hesap İste"}</Button>
    </form>
  );
}

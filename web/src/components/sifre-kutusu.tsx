"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";

/** Şifre kutusu: içindeki göz düğmesi yazılanı gösterir ya da gizler. Kutu 44 px, kenarı belirgindir. */
export function SifreKutusu(props: Omit<React.ComponentProps<"input">, "type">) {
  const [gorunur, setGorunur] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={gorunur ? "text" : "password"} className="h-11 border-2 border-[#55606E] bg-card pr-12 text-base shadow-none" />
      <button type="button" onClick={() => setGorunur(!gorunur)} aria-pressed={gorunur}
        aria-label={gorunur ? "Şifreyi gizle" : "Şifreyi göster"} title={gorunur ? "Şifreyi gizle" : "Şifreyi göster"}
        className="absolute top-0 right-0 grid size-11 place-items-center rounded-r-xl text-[#1F2933] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy">
        {gorunur ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
      </button>
    </div>
  );
}

/** Giriş ekranlarındaki düz kutunun sınıfı: 44 px yükseklik, 2 px koyu kenar. */
export const GIRIS_KUTU = "h-11 border-2 border-[#55606E] bg-card text-base shadow-none";
/** Giriş ekranlarındaki etiket: kalın ve koyu. */
export const GIRIS_ETIKET = "text-sm font-semibold text-foreground";

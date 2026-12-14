"use client";
import { useSyncExternalStore } from "react";
import { Contrast } from "lucide-react";
import { cn } from "@/lib/utils";
import { TEMA_ANAHTAR } from "@/lib/tema";


// <html> sınıfı değişince düğme kendini günceller (başka sekmede değişirse de).
function izle(degisti: () => void) {
  const g = new MutationObserver(degisti);
  g.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const depo = (e: StorageEvent) => {
    if (e.key === TEMA_ANAHTAR) document.documentElement.classList.toggle("kontrast", e.newValue === "kontrast");
  };
  window.addEventListener("storage", depo);
  return () => { g.disconnect(); window.removeEventListener("storage", depo); };
}

/** Üst menüdeki yüksek kontrast düğmesi. Seçim bu cihazda saklanır; varsayılan tema değişmez. */
export function KontrastDugmesi({ className }: { className?: string }) {
  const acik = useSyncExternalStore(izle, () => document.documentElement.classList.contains("kontrast"), () => false);
  const degistir = () => {
    const yeni = !acik;
    document.documentElement.classList.toggle("kontrast", yeni);
    try {
      if (yeni) localStorage.setItem(TEMA_ANAHTAR, "kontrast");
      else localStorage.removeItem(TEMA_ANAHTAR);
    } catch {
      // Tarayıcı saklamaya izin vermezse seçim yalnız bu sayfada kalır.
    }
  };
  return (
    <button type="button" onClick={degistir} aria-pressed={acik} aria-label="Yüksek kontrast" title={acik ? "Yüksek kontrastı kapat" : "Yüksek kontrast"}
      className={cn("grid size-9 place-items-center rounded-full text-muted-foreground outline-none hover:bg-navy-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy", acik && "bg-navy text-white hover:bg-navy hover:text-white", className)}>
      <Contrast className="size-[18px]" aria-hidden />
    </button>
  );
}

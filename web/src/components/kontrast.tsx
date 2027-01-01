"use client";
// Menüdeki tema seçici (bilgisayarda sol alttan yukarı açılır, telefonda hesap menüsünün içindedir): Açık (varsayılan) ve Koyu. Seçim bu cihazda saklanır.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, CircleUserRound, LogOut, Moon, Palette, Sun } from "lucide-react";
import { cikisYap } from "@/app/giris/actions";
import { cn } from "@/lib/utils";
import { TEMA_ANAHTAR, TEMA_SINIF, VARSAYILAN_TEMA, type Tema } from "@/lib/tema";

const SECENEK: [Tema, string, string, typeof Sun][] = [
  ["beyaz", "Açık", "Açık gri zemin, beyaz kutular", Sun],
  ["koyu", "Koyu", "Kömür zemin, gece ve atölye için", Moon],
];
const gecerli = (t: string | null): Tema => (TEMA_SINIF as readonly string[]).includes(t ?? "") ? (t as Tema) : VARSAYILAN_TEMA;
const oku = (): Tema => TEMA_SINIF.find((t) => document.documentElement.classList.contains(t)) ?? VARSAYILAN_TEMA;
function uygula(t: Tema) {
  const c = document.documentElement.classList;
  for (const k of TEMA_SINIF) c.toggle(k, t === k);
}
// <html> sınıfı değişince düğme kendini günceller (başka sekmede değişirse de).
function izle(degisti: () => void) {
  const g = new MutationObserver(degisti);
  g.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const depo = (e: StorageEvent) => { if (e.key === TEMA_ANAHTAR) uygula(gecerli(e.newValue)); };
  window.addEventListener("storage", depo);
  return () => { g.disconnect(); window.removeEventListener("storage", depo); };
}

/** hesap verilirse (telefon) düğme hesap simgesi olur; menüsünde kişi, tema ve çıkış bir arada durur. */
export function KontrastDugmesi({ className, hesap }: { className?: string; hesap?: { ad: string; rol: string } }) {
  const tema = useSyncExternalStore(izle, oku, () => VARSAYILAN_TEMA);
  const [acik, setAcik] = useState(false);
  const kutu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    const dis = (e: PointerEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false); };
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") setAcik(false); };
    document.addEventListener("pointerdown", dis); document.addEventListener("keydown", tus);
    return () => { document.removeEventListener("pointerdown", dis); document.removeEventListener("keydown", tus); };
  }, [acik]);
  const sec = (t: Tema) => {
    uygula(t); setAcik(false);
    try { if (t === VARSAYILAN_TEMA) localStorage.removeItem(TEMA_ANAHTAR); else localStorage.setItem(TEMA_ANAHTAR, t); } catch { /* saklanamazsa yalnız bu sayfada kalır */ }
  };
  return (
    <div ref={kutu} className="relative">
      <button type="button" onClick={() => setAcik((a) => !a)} aria-haspopup="menu" aria-expanded={acik} aria-label={hesap ? "Hesap ve tema" : "Tema"} title={hesap ? "Hesap ve Tema" : "Tema"}
        className={cn("grid size-9 place-items-center rounded-full text-muted-foreground outline-none hover:bg-navy-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy", acik && "bg-navy-soft text-foreground", className)}>
        {hesap ? <CircleUserRound className="size-6" strokeWidth={1.75} aria-hidden /> : <Palette className="size-[18px]" aria-hidden />}
      </button>
      {acik ? (
        <div role="menu" aria-label={hesap ? "Hesap ve tema" : "Tema"} className={cn("z-50 w-64 rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-kabarik", hesap ? "absolute top-11 right-0" : "fixed bottom-14 left-2.5")}>
          {hesap ? <p className="mb-1.5 border-b border-border px-3 pt-1.5 pb-2.5"><b className="block truncate text-sm">{hesap.ad}</b><span className="block t-kucuk">{hesap.rol}</span></p> : null}
          {SECENEK.map(([k, ad, alt, Ikon]) => (
            <button key={k} type="button" role="menuitemradio" aria-checked={tema === k} onClick={() => sec(k)}
              className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy", tema === k && "bg-navy-soft")}>
              <Ikon className="size-4 shrink-0 text-navy" aria-hidden />
              <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{ad}</span><span className="block t-kucuk">{alt}</span></span>
              {tema === k ? <Check className="size-4 shrink-0" aria-hidden /> : null}
            </button>
          ))}
          {hesap ? <form action={cikisYap} className="mt-1.5 border-t border-border pt-1.5"><button type="submit" role="menuitem" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy"><LogOut className="size-4 shrink-0" aria-hidden />Çıkış Yap</button></form> : null}
        </div>
      ) : null}
    </div>
  );
}

"use client";
// Canlı güncelleme: başka biri bir işlem yaptığında açık ekran kendiliğinden yenilenir. Sekme görünürken 15 saniyede
// bir nabız sorulur; yalnız değişiklik varsa sayfa verisi yeniden okunur. Yazı yazılırken ya da pencere açıkken beklenir.
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const ARALIK = 15000;
const mesgul = () => {
  const a = document.activeElement;
  return !!document.querySelector("[role=dialog],dialog[open]") || (a instanceof HTMLElement && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT" || a.isContentEditable));
};

export function Canli() {
  const router = useRouter();
  const son = useRef<number | null>(null);
  useEffect(() => {
    let bitti = false;
    const bak = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/nabiz", { cache: "no-store" });
        if (!r.ok) return;
        const { n } = (await r.json()) as { n: number | null };
        if (bitti || n == null) return;
        // Meşgulken son değer güncellenmez; iş bitince ilk nabızda yenilenir.
        if (son.current !== null && n !== son.current) { if (mesgul()) return; router.refresh(); }
        son.current = n;
      } catch { /* bağlantı koptuysa bir sonraki turda yeniden denenir */ }
    };
    const t = setInterval(bak, ARALIK);
    const gorunur = () => { if (!document.hidden) void bak(); };
    document.addEventListener("visibilitychange", gorunur);
    void bak();
    return () => { bitti = true; clearInterval(t); document.removeEventListener("visibilitychange", gorunur); };
  }, [router]);
  return null;
}

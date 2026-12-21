"use client";
// Takvim klavye kısayolları: ← önceki, → sonraki, T bugün. Yazı alanındayken ya da pencere açıkken çalışmaz.
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function TakvimTus({ onceki, sonraki, bugun }: { onceki: string; sonraki: string; bugun: string }) {
  const router = useRouter();
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("[role=dialog]")) return;
      const yol = e.key === "ArrowLeft" ? onceki : e.key === "ArrowRight" ? sonraki : e.key === "t" || e.key === "T" ? bugun : null;
      if (yol) { e.preventDefault(); router.push(yol); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [router, onceki, sonraki, bugun]);
  return null;
}

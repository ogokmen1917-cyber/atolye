"use client";
import { usePathname } from "next/navigation";
import { TUM_MODUL } from "@/components/ust-menu";

/** Sayfa başlığının üstündeki iz: modülün renkli karesi, modül adı ve içinde bulunulan ekran. */
export function ModulIzi() {
  const yol = usePathname();
  const icinde = (h: string) => yol === h || yol.startsWith(h + "/");
  let modul: (typeof TUM_MODUL)[number] | undefined;
  let ekran: string | undefined;
  for (const m of TUM_MODUL) {
    const s = m.sekme.find((x) => (x.tam ? yol === x.href : icinde(x.href)) || !!x.ek?.some(icinde));
    if (s) { modul = m; ekran = s.ad; break; }
  }
  if (!modul) return null;
  return (
    <p className="mb-1 flex items-center gap-2 text-sm">
      <span aria-hidden className="size-[11px] shrink-0 rounded-[2px]" style={{ background: modul.renk }} />
      <span className="font-semibold">{modul.ad}</span>
      {ekran && ekran !== modul.ad ? <><span aria-hidden className="text-muted-foreground">/</span><span className="text-muted-foreground">{ekran}</span></> : null}
    </p>
  );
}

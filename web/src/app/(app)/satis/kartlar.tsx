// Satırdaki aşama çizgisi.
import { ASAMALAR, ASAMA_AD, ASAMA_RENK } from "@/lib/satis";
import { cn } from "@/lib/utils";

/** Yedi aşamalık çizgi: geçilen aşamalar gri, şu anki kendi renginde, kalanlar açık gri; yanında aşamanın adı. */
export function AsamaCizgi({ asama, gecikti }: { asama: string; gecikti: boolean }) {
  const i = ASAMALAR.findIndex(([k]) => k === asama);
  const ad = asama === "onay" ? "Onay" : ASAMA_AD[asama] ?? asama;
  return (
    <span className="flex items-center gap-2.5" title={`${ad}${i >= 0 ? ` · ${i + 1}/7` : ""}${gecikti ? " · gecikti" : ""}`}>
      <span aria-hidden className="flex items-center gap-[3px]">
        {ASAMALAR.map(([k], j) => <i key={k} className={cn("block h-1.5 w-3 rounded-[2px]", j < i ? "bg-cubuk-orta" : j > i && "bg-cubuk")} style={j === i ? { background: ASAMA_RENK[k] } : undefined} />)}
      </span>
      <span className="truncate font-medium">{ad}</span>
    </span>
  );
}

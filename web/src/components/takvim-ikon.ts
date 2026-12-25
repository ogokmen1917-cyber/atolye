// Takvimdeki iş türlerinin ikonları. Hem sunucu sayfası hem tarayıcıdaki ızgara kullanır.
import { Factory, Flag, MapPin, SquareCheck, Truck, Wrench, type LucideIcon } from "lucide-react";
import type { Tip } from "@/lib/takvim";

export const TIP_IKON: Record<Tip, LucideIcon> = { termin: Flag, ic: Factory, survey: MapPin, sevk: Truck, montaj: Wrench, gorev: SquareCheck };

/** Türün rengi: kartın sol çizgisi ve tür yazısı. */
export const TIP_RENK: Record<Tip, string> = { termin: "var(--late)", ic: "var(--foreground)", survey: "var(--primary)", sevk: "#1E8A8A", montaj: "var(--done)", gorev: "#6B4FB3" };
export const TIP_KISA: Record<Tip, string> = { termin: "Termin", ic: "İç Termin", survey: "Survey", sevk: "Sevk", montaj: "Montaj", gorev: "Görev" };

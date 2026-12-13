// Takvimdeki iş türlerinin ikonları. Hem sunucu sayfası hem tarayıcıdaki ızgara kullanır.
import { Factory, Flag, MapPin, SquareCheck, Wrench, type LucideIcon } from "lucide-react";
import type { Tip } from "@/lib/takvim";

export const TIP_IKON: Record<Tip, LucideIcon> = { termin: Flag, ic: Factory, survey: MapPin, montaj: Wrench, gorev: SquareCheck };

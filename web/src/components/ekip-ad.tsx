// Ekip adı, yanında ekibin renginde baş harfleri. Kağıtta yalnız ad kalır.
import { ekipRengi } from "@/lib/plan-ortak";

const harf = (ad: string) => { const k = ad.split(/\s+/).filter(Boolean); return ((k[0]?.[0] ?? "") + (k.length > 1 ? k[k.length - 1][0] : k[0]?.[1] ?? "")).toLocaleUpperCase("tr"); };
export function EkipAd({ id, ad, bos = "Ekip yok" }: { id: number | null; ad: string; bos?: string }) {
  if (!id) return <span className="font-medium text-late">{bos}</span>;
  return <span className="inline-flex max-w-full items-center gap-2"><i aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white not-italic print:hidden" style={{ background: ekipRengi(id) }}>{harf(ad)}</i><span className="truncate print:whitespace-normal">{ad}</span></span>;
}

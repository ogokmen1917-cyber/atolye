import { Eye } from "lucide-react";
import { rolleBak } from "@/lib/hesap-islem";

/** "Bu rolle bak" açıkken en üstte durur; menü o rolün gözünden, veriler yöneticinin yetkisiyle görünür. */
export function OnizlemeSeridi({ rol }: { rol: string }) {
  return (
    <form action={rolleBak.bind(null, null)} className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-warn px-4 py-1.5 text-sm text-white print:hidden">
      <Eye className="size-4" aria-hidden /><span><b className="font-semibold">{rol}</b> rolüyle bakıyorsun · menü bu rolün gördüğü kadar</span>
      <button type="submit" className="rounded-md bg-white/20 px-2.5 py-0.5 font-medium hover:bg-white/30">Önizlemeden Çık</button>
    </form>
  );
}

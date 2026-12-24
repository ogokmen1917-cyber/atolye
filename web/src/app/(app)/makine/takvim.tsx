"use client";
// Bakım takvimi: satır makine, sütun gün. Planın sıradaki günü sürüklenir; tekrarları soluk görünür.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, ShieldCheck, TriangleAlert, Truck, Wrench } from "lucide-react";
import { toast } from "sonner";
import { gunEkle, haftaGunu } from "@/lib/ik";
import { planGun } from "@/lib/eys-islem";
import { AY_AD, GUN_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

type Is = { id: number; makine_id: number; ad: string; kim: string; gun: string; ilk: boolean; saat: number | null };
const KIM = { ic: { I: Wrench, r: "bg-[#E9E0C9] text-[#5E4B1E]", ad: "İç Bakım" }, dis: { I: Truck, r: "bg-[#DCE6F2] text-[#2B4C73]", ad: "Dış Servis" }, yasal: { I: ShieldCheck, r: "bg-done-soft text-done", ad: "Yasal Kontrol" } } as const;
export function MakineTakvim({ ay, bugun, gunSay, makineler, isler, arizalar, dolu, yonetir, onceki, sonraki }: { ay: string; bugun: string; gunSay: number; makineler: { id: number; ad: string; bolum: number | null }[]; isler: Is[]; arizalar: { makine: number; bas: string; bit: string; ad: string }[]; dolu: string[]; yonetir: boolean; onceki: string; sonraki: string }) {
  const router = useRouter(), [tut, setTut] = useState<Is | null>(null), [ust, setUst] = useState(""), [b, baslat] = useTransition();
  const G = Array.from({ length: gunSay }, (_, i) => gunEkle(ay + "-01", i)), D = new Set(dolu);
  const birak = (m: number, g: string) => { const x = tut; setTut(null); setUst(""); if (!x || x.gun === g) return; if (x.makine_id !== m) { toast.error("Bakım yalnız kendi makinesinin satırında taşınır."); return; } if (g < bugun) { toast.error("Geçmiş güne taşınmaz."); return; } baslat(async () => { const r = await planGun(x.id, g); if (r.hata) toast.error(r.hata); else { toast.success(`${x.ad}: ${+g.slice(8)} ${AY_AD[+g.slice(5, 7) - 1]}`); router.refresh(); } }); };
  const OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  return (
    <div aria-busy={b}>
      <div className="flex items-center gap-1 px-4 pb-1"><h2 className="mr-1 t-bolum">{AY_AD[+ay.slice(5) - 1]} {ay.slice(0, 4)}</h2><Link href={onceki} scroll={false} aria-label="Önceki ay" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={sonraki} scroll={false} aria-label="Sonraki ay" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[900px] table-fixed border-collapse text-sm"><caption className="sr-only">Makine ve güne göre bakım</caption>
        <thead><tr><th scope="col" className="w-[150px] border-b border-border px-3 text-left t-kucuk font-normal">Makine</th>{G.map((g) => { const h = haftaGunu(g); return <th key={g} scope="col" className={cn("border-b border-l border-border py-1 text-center font-normal", h > 4 && "bg-tile")}><span className="block text-xs text-muted-foreground" title={GUN_AD[h]}>{GUN_AD[h][0]}</span><span className={cn("sayi inline-grid size-5 place-items-center rounded text-xs", g === bugun && "bg-navy text-white")}>{+g.slice(8)}</span></th>; })}</tr></thead>
        <tbody>{makineler.map((m) => <tr key={m.id}><th scope="row" className="truncate border-b border-border px-3 py-1.5 text-left font-medium"><Link href={`/makine/${m.id}`} className="hover:underline" title={m.ad}>{m.ad}</Link></th>{G.map((g) => {
          const L = isler.filter((x) => x.makine_id === m.id && x.gun === g), a = arizalar.find((x) => x.makine === m.id && x.bas <= g && g <= x.bit), k = `${m.id}|${g}`;
          return <td key={g} onDragOver={(e) => { if (tut) { e.preventDefault(); setUst(k); } }} onDrop={(e) => { e.preventDefault(); birak(m.id, g); }} title={a?.ad} className={cn("h-9 border-b border-l border-border p-0 text-center align-middle", haftaGunu(g) > 4 && "bg-tile", g === bugun && "bg-warn-soft/60", a && "bg-late-soft", ust === k && tut && (tut.makine_id === m.id ? "bg-navy-soft" : "bg-late-soft"))}>
            {L.length ? L.map((x) => { const s = KIM[x.kim as keyof typeof KIM] ?? KIM.ic, gec = x.ilk && x.gun < bugun; return <span key={x.id} role="img" aria-label={`${m.ad}, ${x.ad}, ${s.ad}${gec ? ", gecikti" : ""}`} title={`${x.ad}, ${s.ad}${x.saat ? `, ${String(x.saat).replace(".", ",")} saat` : ""}`} draggable={yonetir && x.ilk} onDragStart={(e) => { setTut(x); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(x.id)); }} onDragEnd={() => { setTut(null); setUst(""); }} className={cn("mx-auto grid size-6 place-items-center rounded-md", gec ? "bg-late text-white" : s.r, yonetir && x.ilk && "cursor-grab active:cursor-grabbing", !x.ilk && "opacity-45")}><s.I className="size-3.5" aria-hidden /></span>; })
              : a ? (g === a.bas || g === G[0] ? <TriangleAlert className="mx-auto size-4 text-late" aria-label={a.ad} /> : null) : m.bolum != null && D.has(`${m.bolum}|${g}`) ? <span className="mx-auto block h-1 w-3 rounded-full bg-(--cubuk-orta)" title="Bölümde planlı üretim var" /> : null}</td>; })}</tr>)}</tbody></table></div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 t-kucuk">{Object.values(KIM).map((s) => <span key={s.ad} className="flex items-center gap-1.5"><span className={cn("grid size-5 place-items-center rounded", s.r)}><s.I className="size-3" aria-hidden /></span>{s.ad}</span>)}<span className="flex items-center gap-1.5"><span className="grid size-5 place-items-center rounded bg-late-soft text-late"><TriangleAlert className="size-3" aria-hidden /></span>Arıza</span><span className="flex items-center gap-1.5"><span className="h-1 w-3 rounded-full bg-(--cubuk-orta)" />Üretimde dolu gün</span><span>Soluk olan tekrarıdır</span></p>
    </div>
  );
}

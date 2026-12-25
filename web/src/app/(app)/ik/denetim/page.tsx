// Denetim: standardın istediği madde, AtOlye'deki kanıtı ve durumu. Danışman ve denetçi bu listeden ilerler.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { Yazdir } from "@/components/eys-dugme";
import { DenetimSekme, UST } from "@/components/eys";
import { Bekleme, Durum, KART } from "@/components/ik";
import { MenuDugme } from "@/components/ik-dugme";
import { Islem } from "@/components/islem";
import { kapi } from "@/lib/ik-kapi";
import { maddeYaz } from "@/lib/eys-islem";
import { cn } from "@/lib/utils";

export const metadata = { title: "Denetim · AtOlye 2.0" };
type Sorgu = Promise<{ s?: string }>;
type Madde = { id: number; madde: string; istenen: string; standart: string[]; kanit: string | null; yol: string | null; durum: "var" | "kismen" | "yok"; notu: string | null };
const AD: Record<string, string> = { "9001": "ISO 9001:2026", "14001": "ISO 14001:2026", "45001": "ISO 45001:2018", "15085": "EN 15085-2" }, DURUM: [string, string][] = [["var", "Var"], ["kismen", "Kısmen"], ["yok", "Yok"]];
async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp, { sb } = await kapi("/ik/denetim"), s = AD[p.s ?? ""] ? p.s! : "";
  const { data } = await sb.from("eys_madde").select("id,madde,istenen,standart,kanit,yol,durum,notu").order("sira");
  const L = ((data ?? []) as Madde[]).filter((m) => !s || m.standart.includes(s)), say = (d: string) => L.filter((m) => m.durum === d).length;
  return (
    <><MenuDugme yol="/ik/denetim"><Yazdir className={UST}>Yazdır</Yazdir></MenuDugme><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Denetim</h1></div><div className="print:hidden"><DenetimSekme acik={s} /></div>
      <section className={cn(KART, "print:shadow-none")}><header className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border px-4 py-3"><h2 className="mr-auto t-bolum">{s ? AD[s] : "Bütün Standartlar"}</h2><Durum ton="done">{say("var")} Var</Durum><Durum ton="warn">{say("kismen")} Kısmen</Durum><Durum ton="late">{say("yok")} Yok</Durum></header>
        <div className="overflow-x-auto"><table className="liste w-full min-w-[720px] text-sm"><caption className="sr-only">Maddeler ve kanıtları</caption><thead><tr className="border-b border-border t-kucuk"><th scope="col" className="w-16 px-4 py-2 text-left font-normal">Madde</th><th scope="col" className="py-2 text-left font-normal">Standardın İstediği</th><th scope="col" className="py-2 text-left font-normal">Kanıtı Nerede</th><th scope="col" className="w-28 py-2 text-left font-normal">Durum</th><th scope="col" className="py-2 text-left font-normal">Yapılacak</th><th className="w-12 print:hidden" /></tr></thead>
          <tbody>{L.map((m) => <tr key={m.id} className="border-b border-border last:border-b-0 hover:bg-tile"><td className="sayi px-4 py-2.5 text-xs text-muted-foreground">{m.madde}</td><th scope="row" className="py-2.5 pr-3 text-left font-medium">{m.istenen}{!s ? <span className="block text-xs font-normal text-muted-foreground">{m.standart.map((x) => AD[x]?.replace(/:\d+$/, "")).join(", ")}</span> : null}</th><td className="py-2.5 pr-3">{m.yol ? <Link href={m.yol} className="underline decoration-border underline-offset-4 hover:decoration-foreground">{m.kanit}</Link> : m.kanit}</td><td className="py-2.5"><Durum ton={m.durum === "var" ? "done" : m.durum === "kismen" ? "warn" : "late"}>{DURUM.find(([k]) => k === m.durum)![1]}</Durum></td><td className="py-2.5 pr-2 text-muted-foreground">{m.notu}</td><td className="print:hidden"><Islem gorunum="ikon" className="ring-0" baslik={m.istenen} islem={maddeYaz.bind(null, m.id)} alanlar={[{ k: "durum", etiket: "Durum", tip: "select", zorunlu: true, ilk: m.durum, secenek: DURUM }, { k: "notu", etiket: "Yapılacak", tip: "textarea", ilk: m.notu ?? "" }]}><Pencil aria-label={`${m.istenen} düzenle`} /></Islem></td></tr>)}</tbody></table></div>
      </section></>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

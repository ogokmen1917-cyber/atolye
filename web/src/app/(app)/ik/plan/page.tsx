// SEÇ-G yıllık planı: faaliyet × ay çizelgesi, açık işler ve yıl hedefleri.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { Bekleme, GorevSatir, KART, KartBasi } from "@/components/ik";
import { Islem } from "@/components/islem";
import { BosDurum } from "@/components/parca";
import { DenetimSekme } from "@/components/eys";
import { GOREV_SUTUN, sayiYaz, type Gorev } from "@/lib/ik";
import { gorevEkle, gorevYap, hedefYaz } from "@/lib/ik-islem";
import { kapi } from "@/lib/ik-kapi";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AY_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "SEÇ-G Yıllık Plan · AtOlye 2.0" };
type Sorgu = Promise<{ yil?: string }>;
type Hedef = { id: number; ad: string; yon: "ust" | "alt"; birim: string | null; onceki: number | null; hedef: number; gercek: number | null };
const yz = (n: number | null, b: string | null) => (n == null ? "" : b === "%" ? `%${sayiYaz(Number(n))}` : sayiYaz(Number(n)));

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb } = await kapi("/ik/denetim");
  // Yeni yılın planı aralıkta hazırlanır; aralık ayında izleyen yıl açılır.
  const bugun = bugunTr(), yil = /^20\d\d$/.test(p.yil ?? "") ? +p.yil! : +bugun.slice(0, 4) + (bugun.slice(5, 7) === "12" ? 1 : 0);
  const [G, A, H] = await Promise.all([
    hepsi<Gorev>((s) => s.from("ik_gorev").select(GOREV_SUTUN).eq("grup", "plan").gte("son_gun", yil + "-01-01").lte("son_gun", yil + "-12-31").order("kaynak"), sb),
    sb.from("ik_gorev").select(GOREV_SUTUN).eq("grup", "secg").is("yapildi_at", null).order("son_gun"), sb.from("ik_hedef").select("id,ad,yon,birim,onceki,hedef,gercek").eq("yil", yil).order("sira"),
  ]);
  const isler = [...new Set(G.map((g) => g.ad))].map((ad) => { const L = G.filter((g) => g.ad === ad); return { ad, sorumlu: L[0].sorumlu, kanit: L[0].kanit, ay: new Map(L.map((g) => [+g.son_gun.slice(5, 7), g])) }; });
  const acik = (A.data ?? []) as Gorev[], hedef = (H.data ?? []) as Hedef[], OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  return (
    <><MenuDugme yol="/ik/plan"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="Yeni SEÇ-G İşi" islem={gorevEkle.bind(null, "secg")} alanlar={[{ k: "ad", etiket: "İş", zorunlu: true }, { k: "konu", etiket: "Açıklama" }, { k: "sorumlu", etiket: "Sorumlu" }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true }]}><Plus aria-hidden />Yeni İş</Islem></MenuDugme>
      <div className="mb-3"><ModulIzi /><h1 className="t-sayfa">SEÇ-G Yıllık Plan</h1></div><DenetimSekme acik="plan" />
      <section className={cn(KART, "mb-4 min-w-0")}>
        <header className="flex min-h-[52px] items-center gap-1 border-b border-border px-4"><h2 className="mr-2 t-bolum">{yil} Planı</h2><Link href={`/ik/plan?yil=${yil - 1}`} aria-label="Önceki yıl" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={`/ik/plan?yil=${yil + 1}`} aria-label="Sonraki yıl" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link>{G.length ? <span className="ml-auto t-yan"><span className="sayi">{G.filter((g) => g.yapildi_at).length} / {G.length}</span> yapıldı</span> : null}</header>
        {isler.length ? <div className="overflow-x-auto"><table className="liste w-full min-w-[730px] text-sm"><caption className="sr-only">Faaliyetler ve ayları</caption><thead><tr className="border-b border-border t-kucuk"><th scope="col" className="px-4 py-2 text-left font-normal">Faaliyet</th>{AY_AD.map((a) => <th key={a} scope="col" className="w-11 py-2 text-center font-normal" title={a}>{a.slice(0, 3)}</th>)}</tr></thead>
          <tbody>{isler.map((x) => <tr key={x.ad} className="border-b border-border last:border-b-0 hover:bg-tile"><th scope="row" className="px-4 py-1.5 text-left font-normal"><span className="block font-medium">{x.ad}</span><span className="block t-kucuk">{[x.sorumlu, x.kanit].filter(Boolean).join(" · ")}</span></th>{AY_AD.map((a, i) => { const g = x.ay.get(i + 1); return <td key={a} className="text-center">{g ? <Tikla islem={gorevYap.bind(null, g.id, !g.yapildi_at)} etiket={`${x.ad}, ${a}: ${g.yapildi_at ? "yapıldı" : g.son_gun < bugun ? "gecikti" : "bekliyor"}`} className="group inline-grid size-10 place-items-center rounded-xl hover:bg-navy-soft">{g.yapildi_at ? <span className="grid size-6 place-items-center rounded-[7px] bg-done text-white"><Check className="size-4" aria-hidden /></span> : <span className={cn("size-6 rounded-[7px] border-2", g.son_gun < bugun ? "border-late bg-late-soft" : "border-input")} />}</Tikla> : null}</td>; })}</tr>)}</tbody></table></div> : <div className="p-4"><BosDurum baslik={`${yil} Planı Girilmedi`} /></div>}
        {isler.length ? <p className="border-t border-border px-4 py-3 t-kucuk">Yapılan ayın kutusuna bas; yeniden basınca geri açılır. Ay bitince yapılmamış kutu kırmızı olur.</p> : null}
      </section>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <section className={KART}><KartBasi baslik="Açık İşler" sag={`${acik.length} iş`} />{acik.length ? <ul>{acik.map((g) => <GorevSatir key={g.id} g={g} bugun={bugun} />)}</ul> : <p className="p-4 t-yan">Açık iş yok.</p>}</section>
        {hedef.length ? <section className={KART}><KartBasi baslik={`${yil} Hedefleri`} /><table className="liste w-full text-sm"><thead><tr className="border-b border-border t-kucuk"><th scope="col" className="px-4 py-2 text-left font-normal">Hedef</th><th scope="col" className="py-2 text-right font-normal">{yil - 1}</th><th scope="col" className="px-3 py-2 text-right font-normal">Hedef</th><th scope="col" className="py-2 pr-3 text-right font-normal">Gerçekleşen</th></tr></thead><tbody>{hedef.map((h) => { const tuttu = h.gercek != null && (h.yon === "ust" ? Number(h.gercek) >= Number(h.hedef) : Number(h.gercek) <= Number(h.hedef)); return <tr key={h.id} className="border-b border-border last:border-b-0"><th scope="row" className="px-4 py-2 text-left font-normal">{h.ad}</th><td className="sayi text-right text-muted-foreground">{yz(h.onceki, h.birim)}</td><td className="px-3 text-right whitespace-nowrap"><span className="t-kucuk">{h.yon === "ust" ? "en az " : "en çok "}</span><span className="sayi">{yz(h.hedef, h.birim)}</span></td><td className="py-1 pr-3 text-right"><Islem gorunum="hayalet" className={cn("sayi h-9 px-2", h.gercek == null ? "font-sans text-muted-foreground" : tuttu ? "text-done" : "text-warn")} baslik={h.ad} aciklama="Yıl içinde bugüne kadar gerçekleşen." islem={hedefYaz.bind(null, h.id)} alanlar={[{ k: "gercek", etiket: "Gerçekleşen", zorunlu: true, ilk: h.gercek == null ? "" : String(h.gercek).replace(".", ",") }]}>{h.gercek == null ? "Gir" : yz(h.gercek, h.birim)}</Islem></td></tr>; })}</tbody></table></section> : null}
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

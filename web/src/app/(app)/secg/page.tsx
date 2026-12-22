// SEÇ-G, Pasaport ve Belgeler: kişi × belge çizelgesi. Kutu, belgenin bitiş tarihidir.
import Link from "next/link";
import { BelgeGir } from "@/components/ik-belge";
import { Bekleme, BelgeDurumu, KART, KisiAdi } from "@/components/ik";
import { BosDurum, Sayfalama } from "@/components/parca";
import { BELGE_SUTUN, belgeOzet, belgeler, type Belge, type BelgeTur, type KisaKisi } from "@/lib/ik";
import { kapi, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pasaport ve Belgeler · AtOlye 2.0" };
type Sorgu = Promise<{ k?: string; sayfa?: string }>;
const BOY = 25;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb } = await kapi("/secg");
  const bugun = bugunTr();
  const [K, T, B, Y] = await Promise.all([sb.rpc("ik_kisiler"), sb.from("ik_belge_tur").select("id,ad,grup,zorunlu,sureli,dosya,marka,sira").eq("grup", "secg").order("sira"), hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb), yerler(sb)]);
  const tur = (T.data ?? []) as BelgeTur[], P = ((K.data ?? []) as KisaKisi[]).map((x) => { const L = belgeler(x, tur, B, bugun); return { ...x, L, o: belgeOzet(L) }; });
  if (!P.length) return <><h1 className="sr-only">Pasaport ve Belgeler</h1><BosDurum baslik="Çizelge Personel Girilince Dolar">Muayene, eğitim ve müşteri pasaportu bitiş tarihleri burada kişi kişi görünür; süresi yaklaşan 60 gün önceden uyarır.<span className="mt-4 flex flex-wrap justify-center gap-1.5">{tur.map((t) => <span key={t.id} className="rounded-lg bg-tile px-2.5 py-1 text-foreground">{t.ad}</span>)}</span></BosDurum></>;
  const k = ["fabrika", "sorun"].includes(p.k ?? "") ? p.k! : p.k === "tumu" ? "tumu" : "saha", uyar = (x: (typeof P)[number], g: string) => g === "tumu" || (g === "sorun" ? x.o.eksik + x.o.yakin > 0 : x.yer === g);
  const L = P.filter((x) => uyar(x, k)), sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  return (
    <><h1 className="sr-only">Pasaport ve Belgeler</h1>
      <section className={cn(KART, "min-w-0 overflow-hidden")}>
        <header className="p-3"><nav aria-label="Süzgeç" className="anahtar">{([["saha", "Montaj"], ["fabrika", "Fabrika"], ["sorun", "Eksik ya da Bitecek"], ["tumu", "Tümü"]] as const).map(([v, a]) => <Link key={v} href={adres("/secg", { k: v })} aria-current={k === v ? "true" : undefined} className="anahtar-oge">{a}<span className="sayi text-xs">{P.filter((x) => uyar(x, v)).length}</span></Link>)}</nav></header>
        <div className="overflow-x-auto"><table className="w-full min-w-[1180px] text-sm"><caption className="sr-only">Kişi ve belge bitiş tarihleri</caption>
          <thead><tr className="border-b border-border t-kucuk"><th scope="col" className="sticky left-0 z-10 bg-card px-3 pb-2 text-left font-normal">Personel</th>{tur.map((t) => <th key={t.id} scope="col" className="px-1 pb-2 text-left font-normal">{t.ad}</th>)}</tr></thead>
          <tbody>{L.slice((sayfa - 1) * BOY, sayfa * BOY).map((x) => <tr key={x.id} className="border-b border-border last:border-b-0"><th scope="row" className="sticky left-0 z-10 max-w-[200px] bg-card px-3 py-1.5 text-left font-normal"><KisiAdi ad={x.ad} alt={Y.ad(x)} /></th>{x.L.map((b) => <td key={b.tur.id} className="px-1"><span className="flex items-center justify-between gap-0.5"><BelgeDurumu x={b} /><BelgeGir pid={x.id} kisi={x.ad} tur={b.tur} bugun={bugun} alindi={b.belge?.alindi} bitis={b.belge?.bitis} var={!!b.belge} /></span></td>)}</tr>)}</tbody></table></div>
        {!L.length ? <p className="px-5 py-10 text-center t-yan">Bu süzgeçte kimse yok.</p> : null}
        {L.length > BOY ? <div className="px-3 pb-3"><Sayfalama sayfa={sayfa} toplam={L.length} boy={BOY} git={(n) => adres("/secg", { k, sayfa: String(n) })} /></div> : null}
      </section>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

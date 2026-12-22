// Doküman listesi: yürürlükteki ve eksik dokümanlar. Dosyanın kendisi burada durmaz, yalnız künyesi.
import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { MenuDugme } from "@/components/ik-dugme";
import { Bekleme, Durum } from "@/components/ik";
import { Islem, type Alan } from "@/components/islem";
import { Tablo, type Sutun } from "@/components/tablo";
import { ggaayyyy } from "@/lib/ik";
import { dokumanYaz } from "@/lib/ik-islem";
import { kapi } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";

export const metadata = { title: "Dokümanlar · AtOlye 2.0" };
type Sorgu = Promise<{ d?: string; q?: string }>;
type Dok = { id: number; kod: string | null; ad: string; tur: string; durum: string; yayin: string | null; oncelik: number | null; aciklama: string | null };
const DURUM: [string, string][] = [["yururlukte", "Yürürlükte"], ["eksik", "Eksik"], ["hazirlaniyor", "Hazırlanıyor"], ["gereksiz", "Gerek Yok"]], ONCELIK: Record<number, string> = { 1: "Önce", 2: "Sonra", 3: "Bekleyebilir" };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb } = await kapi("/secg/dokuman");
  const D = await hepsi<Dok>((s) => s.from("ik_dokuman").select("id,kod,ad,tur,durum,yayin,oncelik,aciklama").order("id"), sb);
  const d = DURUM.some(([k]) => k === p.d) ? p.d! : "yururlukte", q = (p.q ?? "").trim().toLocaleLowerCase("tr"), var_ = d === "yururlukte";
  const L = D.filter((x) => x.durum === d && (!q || `${x.kod ?? ""} ${x.ad} ${x.tur}`.toLocaleLowerCase("tr").includes(q))).sort((a, b) => (var_ ? 0 : (a.oncelik ?? 9) - (b.oncelik ?? 9)) || a.id - b.id);
  const alan = (x?: Dok): Alan[] => [{ k: "ad", etiket: "Doküman", zorunlu: true, ilk: x?.ad }, { k: "kod", etiket: "Kod", ilk: x?.kod ?? "" }, { k: "tur", etiket: "Tür", zorunlu: true, ilk: x?.tur, ipucu: "ör. Talimat" }, { k: "durum", etiket: "Durum", tip: "select", zorunlu: true, ilk: x?.durum ?? "yururlukte", secenek: DURUM }, { k: "yayin", etiket: "Yayın Tarihi", tip: "date", ilk: x?.yayin ?? (x ? "" : bugunTr()) }, { k: "oncelik", etiket: "Öncelik (Eksikse)", tip: "select", ilk: String(x?.oncelik ?? 2), secenek: Object.entries(ONCELIK) }, { k: "aciklama", etiket: "Not", ilk: x?.aciklama ?? "" }];
  const S: Sutun<Dok>[] = [
    { k: "kod", ad: "Kod", en: "150px", hucre: (x) => <span className="sayi text-[13px]">{x.kod ?? <span className="font-sans text-muted-foreground">Kodsuz</span>}</span> },
    { k: "ad", ad: "Doküman", en: "minmax(260px,1fr)", hucre: (x) => <span className="block py-1"><span className="block font-medium">{x.ad}</span>{x.aciklama ? <span className="block t-kucuk">{x.aciklama}</span> : null}</span> },
    { k: "tur", ad: "Tür", en: "150px", hucre: (x) => x.tur },
    var_ ? { k: "y", ad: "Yayın", en: "120px", hucre: (x) => (x.yayin ? <span className="sayi">{ggaayyyy(x.yayin)}</span> : <Durum ton="warn">Tarih Yok</Durum>) } : { k: "o", ad: "Öncelik", en: "120px", hucre: (x) => (x.oncelik === 1 ? <Durum ton="late">Önce</Durum> : <span className="text-muted-foreground">{ONCELIK[x.oncelik ?? 0] ?? ""}</span>) },
    { k: "d", ad: "", en: "40px", hucre: (x) => <Islem gorunum="ikon" className="ring-0" baslik="Dokümanı Düzenle" islem={dokumanYaz.bind(null, x.id)} alanlar={alan(x)}><Pencil aria-label={`${x.ad} düzenle`} /></Islem> },
  ];
  return (
    <><MenuDugme yol="/secg/dokuman"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="Yeni Doküman" islem={dokumanYaz.bind(null, null)} alanlar={alan()}><Plus aria-hidden />Yeni Doküman</Islem></MenuDugme><h1 className="sr-only">Dokümanlar</h1>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><nav aria-label="Durum" className="anahtar">{DURUM.map(([k, a]) => <Link key={k} href={adres("/secg/dokuman", { d: k, q: p.q })} aria-current={k === d ? "true" : undefined} className="anahtar-oge">{a}<span className="sayi text-xs">{D.filter((x) => x.durum === k).length}</span></Link>)}</nav>
        <form role="search" className="relative max-sm:w-full"><input type="hidden" name="d" value={d} /><Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input name="q" defaultValue={p.q} aria-label="Doküman ara" placeholder="Kod ya da Ad Ara" className="h-9 w-full rounded-[10px] border border-input bg-card pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy sm:w-56 md:text-sm" /></form></div>
      <Tablo ad="Dokümanlar" sutunlar={S} satirlar={L} anahtar={(x) => x.id} bos={q ? "Aramaya uyan doküman yok." : "Bu durumda doküman yok."} />
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

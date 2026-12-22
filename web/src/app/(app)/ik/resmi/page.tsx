// Resmi işlemler: bordro ve beyanname takibi, işe giriş ve çıkış işleri. Beyanname buradan gönderilmez, yalnız takip edilir.
import Link from "next/link";
import { Plus } from "lucide-react";
import { MenuDugme } from "@/components/ik-dugme";
import { Bekleme, GorevSatir, KART, KartBasi } from "@/components/ik";
import { Islem } from "@/components/islem";
import { GOREV_SUTUN, type Gorev } from "@/lib/ik";
import { gorevEkle, resmiYil } from "@/lib/ik-islem";
import { kapi } from "@/lib/ik-kapi";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AY_AD } from "@/lib/takvim";

export const metadata = { title: "Resmi İşlemler · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string }>;
const GRUP: [string, string][] = [["resmi", "Bordro ve Bildirim"], ["giris", "İşe Giriş"], ["cikis", "İşten Çıkış"]];

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb } = await kapi("/ik/resmi");
  const bugun = bugunTr(), yapilan = p.g === "yapilan";
  const [G, K] = await Promise.all([
    hepsi<Gorev>((s) => { const q = s.from("ik_gorev").select(GOREV_SUTUN).in("grup", ["resmi", "giris", "cikis"]); return yapilan ? q.not("yapildi_at", "is", null).order("yapildi_at", { ascending: false }) : q.is("yapildi_at", null).order("son_gun").order("id"); }, sb),
    sb.from("ik_personel").select("id,ad"),
  ]);
  const ad = new Map(((K.data ?? []) as { id: number; ad: string }[]).map((x) => [x.id, x.ad]));
  const satir = (g: Gorev) => <GorevSatir key={g.id} g={g} bugun={bugun} kisi={g.personel_id ? ad.get(g.personel_id) : undefined} />;
  const aylar = (L: Gorev[]) => [...new Set(L.map((g) => (g.son_gun < bugun ? "Geciken" : g.son_gun.slice(0, 7))))];
  return (
    <>
      <MenuDugme yol="/ik/resmi"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="Yeni İş" islem={gorevEkle.bind(null, "resmi")} alanlar={[{ k: "ad", etiket: "İş", zorunlu: true }, { k: "konu", etiket: "Açıklama" }, { k: "sorumlu", etiket: "Sorumlu" }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true }]}><Plus aria-hidden />Yeni İş</Islem></MenuDugme>
      <h1 className="sr-only">Resmi İşlemler</h1>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><nav aria-label="Görünüm" className="anahtar"><Link href="/ik/resmi" aria-current={!yapilan ? "true" : undefined} className="anahtar-oge">Açık</Link><Link href="/ik/resmi?g=yapilan" aria-current={yapilan ? "true" : undefined} className="anahtar-oge">Yapılan</Link></nav>
        <Islem baslik="Yılın İşlerini Aç" aciklama="Her ay için bordro ile muhtasar ve prim hizmet beyannamesi satırı açılır. Var olanlar çoğalmaz. Son gün hafta sonuna gelirse pazartesiye kayar; resmi tatile gelirse GİB takvimini kontrol et." onay="Aç" islem={resmiYil} alanlar={[{ k: "yil", etiket: "Yıl", zorunlu: true, ilk: String(+bugun.slice(0, 4) + 1) }]}>Yılın İşlerini Aç</Islem></div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        {(() => { const L = G.filter((g) => g.grup === "resmi"); return <section className={KART}><KartBasi baslik={GRUP[0][1]} sag={`${L.length} iş`} />{!L.length ? <p className="p-5 t-yan">{yapilan ? "Henüz yapılan iş yok." : "Açık iş yok."}</p> : yapilan ? <ul>{L.map(satir)}</ul> : aylar(L).map((a) => <div key={a}><h3 className="border-b border-border bg-tile px-4 py-1.5 t-kucuk font-medium">{a === "Geciken" ? a : `${AY_AD[+a.slice(5) - 1]} ${a.slice(0, 4)}`}</h3><ul className="border-b border-border last:border-b-0">{L.filter((g) => (g.son_gun < bugun ? "Geciken" : g.son_gun.slice(0, 7)) === a).map(satir)}</ul></div>)}</section>; })()}
        <div className="grid gap-4">{GRUP.slice(1).map(([k, a]) => { const L = G.filter((g) => g.grup === k); return <section key={k} className={KART}><KartBasi baslik={a} sag={L.length ? `${L.length} iş` : undefined} />{L.length ? <ul>{L.map(satir)}</ul> : <p className="p-4 t-yan">{yapilan ? "Kayıt yok." : k === "giris" ? "Yeni personel eklenince yapılacaklar burada açılır." : "Çıkış yapılınca yapılacaklar burada açılır."}</p>}</section>; })}</div>
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

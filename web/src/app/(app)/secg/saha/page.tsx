// Sahaya çıkış: yaklaşan montajlar ve o ekipte belgesi eksik olanlar. Montaj planını değiştirmez, yalnız gösterir.
import Link from "next/link";
import { Bekleme, BelgeDurumu, Durum, KART, KisiAdi } from "@/components/ik";
import { BosDurum } from "@/components/parca";
import { BELGE_SUTUN, belgeler, ggaayyyy, gunEkle, type Belge, type BelgeTur, type KisaKisi } from "@/lib/ik";
import { kapi, yerler } from "@/lib/ik-kapi";
import { baslik, bugunTr, kisaAd } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Sahaya Çıkış · AtOlye 2.0" };
type Is = { id: number; siparis_id: number; ekip_id: number | null; randevu: string; plan_bitis: string | null; siparis: { no: string; bayi: { ad: string; il: string | null; musteri: { ad: string } | null } | null } | null };
/** İşin markası: müşteri adından okunur. PO ve OPET işinde o markanın belgesi de aranır. */
const marka = (m: string) => { const a = m.toLocaleUpperCase("tr"); return a.includes("OPET") ? "OPET" : /PETROL OF[İI]S[İI]|(^|\s)PO(\s|$)/.test(a) ? "PO" : null; };

async function Icerik() {
  const { sb } = await kapi("/secg/saha");
  const bugun = bugunTr();
  const [J, K, T, B, Y] = await Promise.all([
    sb.from("montaj_isi").select("id,siparis_id,ekip_id,randevu,plan_bitis,siparis(no,bayi(ad,il,musteri(ad)))").neq("durum", "kapandi").gte("randevu", bugun).lte("randevu", gunEkle(bugun, 45)).order("randevu"),
    sb.rpc("ik_kisiler"), sb.from("ik_belge_tur").select("id,ad,grup,zorunlu,sureli,dosya,marka,sira").eq("grup", "secg").order("sira"), hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb), yerler(sb),
  ]);
  const P = (K.data ?? []) as KisaKisi[], tur = (T.data ?? []) as BelgeTur[], L = (J.data ?? []) as unknown as Is[];
  return (
    <><h1 className="sr-only">Sahaya Çıkış</h1>
      <p className="mb-3 t-yan">Önümüzdeki 45 günün montajları. Belgesi montajın son gününe yetmeyen kişi kırmızı görünür.</p>
      {!L.length ? <BosDurum baslik="Randevulu Montaj Yok">Montaj ekranında randevu verilince iş burada görünür.</BosDurum> : <div className="grid items-start gap-3 lg:grid-cols-2">{L.map((j) => {
        const son = j.plan_bitis && j.plan_bitis >= j.randevu ? j.plan_bitis : j.randevu, mr = marka(j.siparis?.bayi?.musteri?.ad ?? "");
        // Başka markanın pasaportu bu iş için aranmaz; işin markasınınki zorunlu sayılır.
        const gerek = tur.filter((t) => !t.marka || t.marka === mr).map((t) => (t.marka ? { ...t, zorunlu: "saha" as const } : t));
        const E = P.filter((x) => x.yer === "saha" && x.ekip_id === j.ekip_id).map((x) => ({ x, sorun: belgeler(x, gerek, B, son).filter((b) => b.durum === "eksik" || b.durum === "bitti") })), kotu = E.filter((e) => e.sorun.length).length;
        return (
          <section key={j.id} className={KART}>
            <header className="flex items-start justify-between gap-3 border-b border-border p-4"><span className="min-w-0"><Link href={`/siparis/${j.siparis_id}`} className="sayi text-sm font-semibold text-primary hover:underline">{j.siparis?.no}</Link><b className="block truncate font-semibold">{kisaAd(j.siparis?.bayi?.ad ?? "")}</b><span className="t-kucuk">{[baslik(j.siparis?.bayi?.il ?? ""), Y.ekip.find((e) => e.id === j.ekip_id)?.ad ?? "Ekip Atanmadı", mr].filter(Boolean).join(" · ")}</span></span>
              <span className="shrink-0 text-right"><span className="sayi block text-sm">{ggaayyyy(j.randevu)}</span>{!E.length ? <Durum ton="yan">Personel Girilmedi</Durum> : kotu ? <Durum ton="late">{kotu} Kişi Çıkamaz</Durum> : <Durum ton="done">Ekip Hazır</Durum>}</span></header>
            {E.length ? <ul>{E.map(({ x, sorun }) => <li key={x.id} className="flex items-center justify-between gap-3 border-b border-border px-4 py-2 last:border-b-0"><KisiAdi ad={x.ad} alt={x.gorev} />{sorun.length ? <span className="grid justify-items-end gap-0.5">{sorun.map((b) => <span key={b.tur.id} className="flex items-center gap-2 text-right text-xs"><span className="text-muted-foreground">{b.tur.ad}</span><BelgeDurumu x={b} /></span>)}</span> : <Durum ton="done">Çıkabilir</Durum>}</li>)}</ul> : <p className={cn("p-4 t-yan")}>{j.ekip_id ? "Bu ekibin personeli listeye girilmedi; belgeleri kontrol edilemiyor." : "Montaj ekranında ekip seçilince kişiler burada görünür."}</p>}
          </section>);
      })}</div>}
    </>
  );
}
export default function Sayfa() { return <Bekleme><Icerik /></Bekleme>; }

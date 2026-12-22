// İnsan Kaynakları, Bugün: süresi gelen işler, bitecek belgeler, bugün izinli olanlar ve onay bekleyen mesai.
import Link from "next/link";
import { CalendarOff, CircleAlert, Clock, Users } from "lucide-react";
import { Bekleme, BelgeDurumu, GorevSatir, KART, KartBasi, KisiAdi } from "@/components/ik";
import { BosDurum, OzetKutu } from "@/components/parca";
import { BELGE_SUTUN, GOREV_SUTUN, IZIN_AD, PERSONEL_SUTUN, belgeler, gunEkle, ggaayyyy, type Belge, type BelgeTur, type Gorev, type Izin, type Personel } from "@/lib/ik";
import { kapi } from "@/lib/ik-kapi";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";

export const metadata = { title: "İnsan Kaynakları · AtOlye 2.0" };

async function Icerik() {
  const { sb } = await kapi("/ik");
  const bugun = bugunTr();
  const [P, T, B, G, I, M] = await Promise.all([
    hepsi<Personel>((s) => s.from("ik_personel").select(PERSONEL_SUTUN).is("cikis", null).order("ad"), sb),
    sb.from("ik_belge_tur").select("id,ad,grup,zorunlu,sureli,dosya,marka,sira").order("sira"),
    hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb),
    sb.from("ik_gorev").select(GOREV_SUTUN).is("yapildi_at", null).lte("son_gun", gunEkle(bugun, 40)).order("son_gun").limit(200),
    sb.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").lte("bas", bugun).gte("bit", bugun),
    sb.from("ik_mesai").select("id", { count: "exact", head: true }).eq("durum", "bekliyor"),
  ]);
  const ad = new Map(P.map((p) => [p.id, p.ad]));
  const gorev = (G.data ?? []) as Gorev[], izinli = ((I.data ?? []) as Izin[]).filter((i) => ad.has(i.personel_id));
  const belge = P.flatMap((p) => belgeler(p, (T.data ?? []) as BelgeTur[], B, bugun).filter((x) => x.durum === "bitti" || x.durum === "yakin").map((x) => ({ p, x }))).sort((a, b) => a.x.belge!.bitis!.localeCompare(b.x.belge!.bitis!));
  const geciken = gorev.filter((g) => g.son_gun < bugun).length;
  const [ay, sonra] = [gorev.filter((g) => g.son_gun <= gunEkle(bugun, 14)), gorev.filter((g) => g.son_gun > gunEkle(bugun, 14))];
  return (
    <>
      <h1 className="sr-only">İnsan Kaynakları, Bugün</h1>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OzetKutu sayi={P.length} ad="Personel" ikon={Users} ton="duz" href="/ik/personel" />
        <OzetKutu sayi={izinli.length} ad="Bugün İzinli" ikon={CalendarOff} ton="duz" href="/ik/izin" />
        <OzetKutu sayi={M.count ?? 0} ad="Onay Bekleyen Mesai" ikon={Clock} ton="duz" href="/ik/mesai" />
        <OzetKutu sayi={geciken} ad="Geciken İş" ikon={CircleAlert} ton="duz" />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4">
          <section className={KART}><KartBasi baslik="Yapılacaklar" sag="Geciken ve önümüzdeki 14 gün" />{ay.length ? <ul>{ay.map((g) => <GorevSatir key={g.id} g={g} bugun={bugun} kisi={g.personel_id ? ad.get(g.personel_id) : undefined} />)}</ul> : <p className="p-5 t-yan">Önümüzdeki 14 günde bekleyen iş yok.</p>}</section>
          {sonra.length ? <section className={KART}><KartBasi baslik="Sonrası" sag="15–40 gün" /><ul>{sonra.map((g) => <GorevSatir key={g.id} g={g} bugun={bugun} kisi={g.personel_id ? ad.get(g.personel_id) : undefined} />)}</ul></section> : null}
        </div>
        <aside className="grid gap-4">
          <section className={KART}><KartBasi baslik="Bugün İzinli" />{izinli.length ? <ul className="grid gap-3 p-4">{izinli.map((i) => <li key={i.id} className="flex items-center justify-between gap-3"><KisiAdi ad={ad.get(i.personel_id)!} alt={IZIN_AD[i.tur]} /><span className="sayi t-yan">{ggaayyyy(i.bit)}</span></li>)}</ul> : <p className="p-4 t-yan">Bugün izinli kimse yok.</p>}</section>
          <section className={KART}><KartBasi baslik="Bitecek Belgeler" sag="60 gün" />{belge.length ? <ul className="grid gap-3 p-4">{belge.slice(0, 10).map(({ p, x }) => <li key={p.id + "-" + x.tur.id}><Link href={`/ik/personel/${p.id}`} className="flex items-center justify-between gap-3 hover:underline"><KisiAdi ad={p.ad} alt={x.tur.ad} /><BelgeDurumu x={x} /></Link></li>)}{belge.length > 10 ? <li><Link href="/secg" className="text-sm font-medium hover:underline">Tümünü Gör ({belge.length})</Link></li> : null}</ul> : <p className="p-4 t-yan">Süresi bitecek belge yok.</p>}</section>
          {!P.length ? <BosDurum baslik="Personel Listesi Boş">Belge, izin ve mesai takibi personel girilince başlar. <Link href="/ik/personel" className="font-medium text-foreground underline">Personel ekranına git</Link></BosDurum> : null}
        </aside>
      </div>
    </>
  );
}
export default function Sayfa() { return <Bekleme><Icerik /></Bekleme>; }

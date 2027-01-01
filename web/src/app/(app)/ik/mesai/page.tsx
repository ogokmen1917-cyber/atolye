// Mesai girişi: şef kendi bölümünün, montaj amiri ekiplerin, İK herkesin haftasını yazar. Onayı İK verir.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Users } from "lucide-react";
import { Tikla } from "@/components/ik-dugme";
import { Bekleme, KART, KartBasi, KisiAdi } from "@/components/ik";
import { Acilir, AcilirSecenek, BosDurum } from "@/components/parca";
import { MesaiMasa } from "./masa";
import { gunEkle, pazartesi, sayiYaz, tarihMi, type KisaKisi, type Mesai } from "@/lib/ik";
import { mesaiKarar } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Mesai Girişi · AtOlye 2.0" };
type Sorgu = Promise<{ h?: string; e?: string }>;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ik } = await kapi("/ik/mesai");
  const bugun = bugunTr(), pzt = pazartesi(tarihMi(p.h) ? p.h : bugun), gunler = Array.from({ length: 7 }, (_, i) => gunEkle(pzt, i));
  const [K, Y] = await Promise.all([sb.rpc("ik_kisiler"), yerler(sb)]);
  const P = (K.data ?? []) as KisaKisi[];
  if (!P.length) return <><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Mesai Girişi</h1></div>{ik ? <nav aria-label="Görünüm" className="anahtar mb-3">{[["/ik/izin", "İzin Takvimi"], ["/ik/mesai", "Mesai Girişi"]].map(([h, a]) => <Link key={h} href={h} aria-current={h === "/ik/mesai" ? "true" : undefined} className="anahtar-oge">{a}</Link>)}</nav> : null}<BosDurum baslik="Mesai Girilecek Personel Yok">{ik ? "Personel girilince haftalık tablo burada açılır." : "Bölümünün personeli henüz İnsan Kaynakları listesine girilmedi."}</BosDurum></>;
  const varolan = new Set(P.map(yerAnahtar)), grup = p.e && varolan.has(p.e) ? p.e : yerAnahtar(P[0]), E = P.filter((x) => yerAnahtar(x) === grup);
  const [M, S, O] = await Promise.all([
    sb.from("ik_mesai").select("id,personel_id,gun,saat,siparis_id,durum").in("personel_id", E.map((x) => x.id)).gte("gun", pzt).lte("gun", gunler[6]),
    hepsi<{ id: number; no: string; bayi: { ad: string } | null }>((s) => s.from("siparis").select("id,no,bayi(ad)").eq("durum", "onayli").order("id", { ascending: false }), sb),
    ik ? hepsi<Mesai>((s) => s.from("ik_mesai").select("id,personel_id,gun,saat,siparis_id,durum").eq("durum", "bekliyor").order("gun"), sb) : Promise.resolve([]),
  ]);
  const git = (d: Record<string, string | undefined>) => adres("/ik/mesai", { h: p.h, e: grup, ...d }), OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  const onay = P.flatMap((x) => { const L = O.filter((m) => m.personel_id === x.id); return L.length ? [{ x, L }] : []; });
  const mesai = (M.data ?? []) as Mesai[];
  return (
    <><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Mesai Girişi</h1></div>{ik ? <nav aria-label="Görünüm" className="anahtar mb-3">{[["/ik/izin", "İzin Takvimi"], ["/ik/mesai", "Mesai Girişi"]].map(([h, a]) => <Link key={h} href={h} aria-current={h === "/ik/mesai" ? "true" : undefined} className="anahtar-oge">{a}</Link>)}</nav> : null}
      <div className={cn("grid items-start gap-3", onay.length && "xl:grid-cols-[minmax(0,1fr)_300px]")}>
        <section className={cn(KART, "min-w-0")}>
          <header className="flex min-h-14 flex-wrap items-center gap-1 border-b border-border px-3.5 py-2"><h2 className="mr-2 t-bolum">{tarih(pzt, true)} – {tarih(gunler[6], true)}</h2><Link href={git({ h: gunEkle(pzt, -7) })} aria-label="Önceki hafta" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link>{gunEkle(pzt, 7) <= bugun ? <Link href={git({ h: gunEkle(pzt, 7) })} aria-label="Sonraki hafta" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link> : null}
            <span className="ml-auto"><Acilir ikon={Users} etiket={Y.ad(E[0])}>{Y.secenek.filter(([k]) => varolan.has(k)).map(([k, a]) => <AcilirSecenek key={k} href={git({ e: k })} secili={k === grup}>{a}</AcilirSecenek>)}</Acilir></span></header>
          <MesaiMasa key={pzt + grup} kisiler={E} gunler={gunler} gunAd={["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"]} mesai={mesai} isler={S.map((s) => ({ id: s.id, ad: `${s.no} ${kisaAd(s.bayi?.ad ?? "")}`.trim() }))} bugun={bugun} ik={ik} />
        </section>
        {onay.length ? <aside className={KART}><KartBasi baslik="Onay Bekleyen" sag={`${sayiYaz(O.reduce((t, m) => t + Number(m.saat), 0))} saat`} />
          <ul>{onay.map(({ x, L }) => <li key={x.id} className="grid grid-cols-1 gap-2 border-b border-border p-3.5 last:border-b-0"><KisiAdi ad={x.ad} alt={Y.ad(x)} /><p className="t-kucuk">{L.map((m) => `${tarih(m.gun)} ${sayiYaz(Number(m.saat))} sa`).join(", ")}</p><span className="flex gap-2"><Tikla islem={mesaiKarar.bind(null, L.map((m) => m.id), "onayli", {})} className="h-9 rounded-md bg-navy px-3 text-sm font-medium text-white">Onayla</Tikla><Tikla islem={mesaiKarar.bind(null, L.map((m) => m.id), "red", {})} className="h-9 rounded-md border border-input px-3 text-sm font-medium hover:bg-tile">Geri Çevir</Tikla></span></li>)}</ul></aside> : null}
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

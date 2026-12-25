// Plan Tahtası: siparişler satır, günler sütun. Her siparişin bölüm adımları renkli çubuk olarak günlere yayılır.
// Solda planlanmamış (bekleyen) siparişler; tahtaya sürüklenince rotası bölüm kapasitesine göre sırayla yerleşir.
// Planı yönetici ve üretim müdürü değiştirir; diğerleri görür. Ustanın Atölye ekranı bu planın gününe göre sıralanır.
import { Suspense } from "react";
import { SayfaBasi } from "@/components/parca";
import { YazdirDugme } from "@/components/rapor-arac";
import { hafta } from "@/lib/plan-ortak";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { makineAdlari } from "@/lib/makine-veri";
import { planGunleri } from "@/lib/eys";
import { PlanTahta, type PBakim, type PKart, type PBolum, type PSiparis } from "./tahta";
import type { StokUrun } from "./stok-pencere";

export const metadata = { title: "Plan Tahtası · AtOlye 2.0" };
type Sorgu = Promise<{ h?: string; g?: string }>;

const gunEkle = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const kayma = Math.max(-4, Math.min(8, Number.parseInt(p.h ?? "0", 10) || 0));
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [K, B, H] = await Promise.all([
    hepsi<PKart>((s) => s.from("plan_kart").select("kalem_id,bolum_id,sira,plan_gun,siparis_id,no,katalog,termin,urun_kod,urun,adet,calisiyor,tur,stok_bos").order("kalem_id").order("bolum_id").order("sira").order("plan_gun", { nullsFirst: true }), sb),
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_hiz").select("bolum_id,gunluk"),
  ]);
  const sids = [...new Set(K.map((k) => k.siparis_id))];
  const [S, T] = sids.length
    ? await Promise.all([
        hepsi<{ siparis_id: number; musteri: string | null; bayi: string | null; parca_hazir: number | null; parca_toplam: number | null }>((s) => s.from("satis_liste").select("siparis_id,musteri,bayi,parca_hazir,parca_toplam").in("siparis_id", sids).order("siparis_id"), sb),
        hepsi<{ siparis_id: number; ic_termin: string | null }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").in("siparis_id", sids).order("siparis_id"), sb),
      ])
    : [[], []];
  const ad = new Map(S.map((x) => [x.siparis_id, x.bayi ?? x.musteri ?? null]));
  const ic = new Map(T.map((x) => [x.siparis_id, x.ic_termin]));
  const parca = new Map(S.map((x) => [x.siparis_id, x]));
  const O = await hepsi<{ id: number; hazir_gun: string | null }>((s) => s.from("siparis").select("id,hazir_gun").in("id", sids.length ? sids : [0]).not("hazir_gun", "is", null).order("id"), sb);
  const onay = new Map(O.map((x) => [x.id, x.hazir_gun]));
  const siparisler = new Map<number, PSiparis>();
  for (const k of K) {
    if (!siparisler.has(k.siparis_id)) siparisler.set(k.siparis_id, { id: k.siparis_id, no: k.no, termin: k.termin, ic_termin: ic.get(k.siparis_id) ?? null, ad: ad.get(k.siparis_id) ?? null, stok: k.tur === "stok", hazir: parca.get(k.siparis_id)?.parca_hazir ?? null, toplam: parca.get(k.siparis_id)?.parca_toplam ?? null, hazirGun: onay.get(k.siparis_id) ?? null });
  }

  const bugun = bugunTr();
  const pazar = new Date(bugun + "T12:00:00Z").getUTCDay() === 0;
  const [pzt] = hafta(bugun, kayma + (pazar ? 1 : 0));
  // İki ya da dört hafta, Pazartesi–Cumartesi.
  const haftaSay = p.g === "4" ? 4 : 2;
  const gunler = Array.from({ length: haftaSay }, (_, w) => [0, 1, 2, 3, 4, 5].map((d) => w * 7 + d)).flat().map((i) => gunEkle(pzt, i));
  const hiz = new Map(((H.data ?? []) as { bolum_id: number; gunluk: number }[]).map((x) => [x.bolum_id, x.gunluk]));
  const acik = new Set(K.map((k) => k.bolum_id));
  const bolumler: PBolum[] = ((B.data ?? []) as { id: number; kod: string | null; ad: string }[])
    .filter((b) => acik.has(b.id) || (hiz.get(b.id) ?? 1) > 1)
    .map((b) => ({ id: b.id, kod: b.kod ?? b.ad.slice(0, 2).toLocaleUpperCase("tr"), ad: b.ad, gunluk: Math.max(1, hiz.get(b.id) ?? 1) }));
  // Bakımı planlı ya da açık arızası olan makineler: süresi bölümün o günkü kapasitesinden düşer, yük satırında görünür.
  const son = gunler[gunler.length - 1];
  const [BP, MK, AR] = await Promise.all([
    sb.from("makine_plan").select("makine_id,ad,tekrar,sonraki,saat").not("sonraki", "is", null).lte("sonraki", son),
    sb.from("makine").select("id,ad,bolum_id,marka,model,demirbas_kodu").neq("durum", "kullanim_disi").eq("tur", "uretim"),
    sb.from("makine_ariza").select("makine_id,acildi_at").eq("durdu", true).is("kapandi_at", null),
  ]);
  const mk = makineAdlari((MK.data ?? []) as { id: number; ad: string; bolum_id: number | null; marka: string | null; model: string | null; demirbas_kodu: string | null }[]);
  const bakim: PBakim[] = [
    ...((BP.data ?? []) as { makine_id: number; ad: string; tekrar: string; sonraki: string; saat: number | null }[]).flatMap((x) => { const m = mk.find((k) => k.id === x.makine_id); return m?.bolum_id == null ? [] : planGunleri(x, gunler[0], son).map((g) => ({ bolum_id: m.bolum_id!, gun: g.gun, ad: `${m.ad}: ${x.ad}`, saat: Number(x.saat ?? 0), ariza: false })); }),
    ...((AR.data ?? []) as { makine_id: number; acildi_at: string }[]).flatMap((x) => { const m = mk.find((k) => k.id === x.makine_id); return m?.bolum_id == null ? [] : gunler.filter((g) => g === bugun && g >= x.acildi_at.slice(0, 10)).map((g) => ({ bolum_id: m.bolum_id!, gun: g, ad: `${m.ad}: arızalı`, saat: 9, ariza: true })); }),
  ];
  const makineSay: Record<number, number> = {};
  for (const m of mk) if (m.bolum_id != null) makineSay[m.bolum_id] = (makineSay[m.bolum_id] ?? 0) + 1;
  const duzenler = ben?.rol === "yonetici" || ben?.rol === "uretim_mudur";
  let stokUrun: StokUrun[] = [];
  if (duzenler) {
    const [U, R, D] = await Promise.all([
      hepsi<StokUrun>((s) => s.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).eq("tur", "uretim").order("id"), sb),
      hepsi<{ urun_id: number }>((s) => s.from("urun_rota").select("urun_id").order("urun_id"), sb),
      hepsi<{ urun_id: number; eldeki: number }>((s) => s.from("stok").select("urun_id,eldeki").order("urun_id"), sb),
    ]);
    const rotali = new Set(R.map((r) => r.urun_id)), depo = new Map(D.map((x) => [x.urun_id, +x.eldeki]));
    stokUrun = U.filter((u) => rotali.has(u.id)).map((u) => ({ ...u, katalog: u.katalog ?? "Diğer", eldeki: depo.get(u.id) ?? 0 }));
  }
  return <PlanTahta kartlar={K} siparisler={[...siparisler.values()]} bolumler={bolumler} gunler={gunler} bugun={bugun} kayma={kayma} duzenler={duzenler} stokUrun={stokUrun} bakim={bakim} makineSay={makineSay} hafta={haftaSay} />;
}

export default function PlanTahtasi({ searchParams }: { searchParams: Sorgu }) {
  return (
    <>
      <SayfaBasi cetvel baslik="Plan Tahtası" alt="Siparişi güne bırak, rota kapasiteye göre yerleşsin · çubuğu kaydırarak günü değiştir"><YazdirDugme /></SayfaBasi>
      <Suspense fallback={<p className="py-10 text-center t-yan">Plan yükleniyor…</p>}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

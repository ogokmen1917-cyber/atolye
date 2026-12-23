// Üretim Planı: açık adımlar bölüm × gün ızgarasına parça bazında yerleştirilir. Solda planlanmamış ve devreden işler.
// Planı yönetici ve üretim müdürü değiştirir; diğerleri görür. Ustanın bölüm ekranı bu planın gününe göre sıralanır.
import { Suspense } from "react";
import { SayfaBasi } from "@/components/parca";
import { hafta } from "@/lib/plan-ortak";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { makineAdlari } from "@/lib/makine-veri";
import { planGunleri } from "@/lib/eys";
import { PlanIzgara, type PBakim, type PKart, type PBolum, type StokUrun } from "./izgara";

export const metadata = { title: "Üretim Planı · AtOlye 2.0" };
type Sorgu = Promise<{ h?: string }>;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const kayma = Math.max(-4, Math.min(8, Number.parseInt(p.h ?? "0", 10) || 0));
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [K, B, H] = await Promise.all([
    hepsi<PKart>((s) => s.from("plan_kart").select("kalem_id,bolum_id,sira,plan_gun,siparis_id,no,katalog,termin,urun_kod,urun,adet,calisiyor,tur,stok_bos").order("kalem_id").order("bolum_id").order("sira").order("plan_gun", { nullsFirst: true }), sb),
    sb.from("bolum").select("id,ad").order("id"),
    sb.from("bolum_hiz").select("bolum_id,gunluk"),
  ]);
  const bugun = bugunTr();
  // Pazar günü plan bir sonraki haftayı açar (Pazar çalışılmaz).
  const pazar = new Date(bugun + "T12:00:00Z").getUTCDay() === 0;
  const [pzt] = hafta(bugun, kayma + (pazar ? 1 : 0));
  const gunler = Array.from({ length: 6 }, (_, i) => new Date(Date.parse(pzt + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10));
  const hiz = new Map(((H.data ?? []) as { bolum_id: number; gunluk: number }[]).map((x) => [x.bolum_id, x.gunluk]));
  const acik = new Set(K.map((k) => k.bolum_id));
  const bolumler: PBolum[] = ((B.data ?? []) as { id: number; ad: string }[])
    .filter((b) => acik.has(b.id) || (hiz.get(b.id) ?? 1) > 1)
    .map((b) => ({ id: b.id, ad: b.ad, gunluk: hiz.get(b.id) ?? 1 }));
  // O hafta bakımı ya da açık arızası olan makineler: hücrede görünür, süresi bölümün kapasitesinden düşer.
  const [BP, MK, AR] = await Promise.all([sb.from("makine_plan").select("makine_id,ad,tekrar,sonraki,saat").not("sonraki", "is", null).lte("sonraki", gunler[5]), sb.from("makine").select("id,ad,bolum_id,marka,model,demirbas_kodu").neq("durum", "kullanim_disi").eq("tur", "uretim"), sb.from("makine_ariza").select("makine_id,acildi_at").eq("durdu", true).is("kapandi_at", null)]);
  const mk = makineAdlari((MK.data ?? []) as { id: number; ad: string; bolum_id: number | null; marka: string | null; model: string | null; demirbas_kodu: string | null }[]);
  const bakim: PBakim[] = [
    ...((BP.data ?? []) as { makine_id: number; ad: string; tekrar: string; sonraki: string; saat: number | null }[]).flatMap((x) => { const m = mk.find((k) => k.id === x.makine_id); return m?.bolum_id == null ? [] : planGunleri(x, gunler[0], gunler[5]).map((g) => ({ bolum_id: m.bolum_id!, gun: g.gun, ad: `${m.ad}: ${x.ad}`, saat: Number(x.saat ?? 0), ariza: false })); }),
    ...((AR.data ?? []) as { makine_id: number; acildi_at: string }[]).flatMap((x) => { const m = mk.find((k) => k.id === x.makine_id); return m?.bolum_id == null ? [] : gunler.filter((g) => g >= x.acildi_at.slice(0, 10) && g === bugun).map((g) => ({ bolum_id: m.bolum_id!, gun: g, ad: `${m.ad}: arızalı`, saat: 9, ariza: true })); }),
  ];
  const makineSay = Object.fromEntries([...new Set(mk.map((m) => m.bolum_id))].filter((b) => b != null).map((b) => [b, mk.filter((m) => m.bolum_id === b).length]));
  const duzenler = ben?.rol === "yonetici" || ben?.rol === "uretim_mudur";
  // Stok işi açılabilen ürünler: rotası olan üretim ürünleri, depodaki adetleriyle.
  let stokUrun: StokUrun[] = [];
  if (duzenler) {
    const [U, R, S] = await Promise.all([
      hepsi<StokUrun>((s) => s.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).eq("tur", "uretim").order("id"), sb),
      hepsi<{ urun_id: number }>((s) => s.from("urun_rota").select("urun_id").order("urun_id"), sb),
      hepsi<{ urun_id: number; eldeki: number }>((s) => s.from("stok").select("urun_id,eldeki").order("urun_id"), sb),
    ]);
    const rotali = new Set(R.map((r) => r.urun_id)), depo = new Map(S.map((x) => [x.urun_id, +x.eldeki]));
    stokUrun = U.filter((u) => rotali.has(u.id)).map((u) => ({ ...u, katalog: u.katalog ?? "Diğer", eldeki: depo.get(u.id) ?? 0 }));
  }
  return <PlanIzgara kartlar={K} bolumler={bolumler} gunler={gunler} bugun={bugun} kayma={kayma} duzenler={duzenler} stokUrun={stokUrun} bakim={bakim} makineSay={makineSay} />;
}

export default function UretimPlani({ searchParams }: { searchParams: Sorgu }) {
  return (
    <>
      <SayfaBasi baslik="Üretim Planı" alt="Parçaları bölüm ve güne sürükle · plan ustaların ekranındaki sırayı belirler" />
      <Suspense fallback={<p className="py-10 text-center t-yan">Plan yükleniyor…</p>}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

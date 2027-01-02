// Sevk ve Montaj Planı'nın verisi: açık montajlı işler, ekibin Excel'deki sütunlarıyla.
// Sistemden gelenler (no, bayi, il/ilçe, durum, hazır parça) ile ekibin yazdıkları
// (proje türü, açıklama, ekip, sevk günü, montaj günleri) tek satırda birleşir.
import { durum, kisaAd, baslik, type Is } from "@/lib/satis";
import { isOzeti, urunKisa } from "@/lib/is-ozet";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;

import type { Ekip, PlanDurum, PlanSatir, PlanVeri } from "@/lib/plan-ortak";
export type { Ekip, PlanSatir, PlanVeri };

/** Plan satırları: kapanmamış her montaj işi. Tamamlanan ve iptal edilen siparişler girmez. */
export async function planVeri(sb: Sb): Promise<PlanVeri> {
  const [M, L, E, B] = await Promise.all([
    hepsi<{ siparis_id: number; ekip_id: number | null; randevu: string | null; plan_bitis: string | null; sevk_plan: string | null; durum: string; plan_durum: string | null; plan_not: string | null }>(
      (s) => s.from("montaj_isi").select("siparis_id,ekip_id,randevu,plan_bitis,sevk_plan,durum,plan_durum,plan_not").neq("durum", "kapandi").order("siparis_id"), sb),
    hepsi<Is & { bayi_id: number | null }>((s) => s.from("satis_liste").select("siparis_id,no,bayi,bayi_id,il,kategori,teslim,asama,termin,survey_durum,montaj_randevu,montaj_ekip,kargo_no,hakedis_durum,parca_toplam,parca_hazir,parca_sevk").not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb),
    hepsi<Ekip>((s) => s.from("ekip").select("id,ad").order("ad"), sb),
    hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
  ]);
  const sidler = M.map((m) => m.siparis_id);
  const [S, K] = sidler.length ? await Promise.all([
    hepsi<{ id: number; proje_turu: string | null; aciklama: string | null }>((s) => s.from("siparis").select("id,proje_turu,aciklama").in("id", sidler).order("id"), sb),
    hepsi<{ kalem_id: number; siparis_id: number; ad: string; parca_toplam: number | null; hazir: number | null; sevk: number | null; teslim: number | null; su_an_bolum: string | null }>(
      (s) => s.from("kalem_durum").select("kalem_id,siparis_id,ad,parca_toplam,hazir,sevk,teslim,su_an_bolum").in("siparis_id", sidler).order("kalem_id"), sb),
  ]) : [[], []];
  const kalem = Map.groupBy(K, (k) => k.siparis_id);
  const ilce = new Map<number, string>();
  const bayiIdler = [...new Set(L.map((x) => x.bayi_id).filter((v): v is number => !!v))];
  if (bayiIdler.length) {
    const Bi = await hepsi<{ id: number; ilce: string | null }>((s) => s.from("bayi").select("id,ilce").in("id", bayiIdler).order("id"), sb);
    for (const b of Bi) if (b.ilce) ilce.set(b.id, b.ilce);
  }
  const is = new Map(L.map((x) => [x.siparis_id, x]));
  const sip = new Map(S.map((x) => [x.id, x]));
  const ekipAd = new Map(E.map((e) => [e.id, baslik(e.ad)]));
  // Siparişin parçalarının en çok beklediği bölüm.
  const yer = new Map<number, { yer: string; adet: number }>();
  for (const b of B) { const o = yer.get(b.siparis_id); if (!o || b.adim > o.adet) yer.set(b.siparis_id, { yer: baslik(b.ad), adet: b.adim }); }

  const satirlar: PlanSatir[] = [];
  for (const m of M) {
    const x = is.get(m.siparis_id);
    if (!x) continue;
    const s = sip.get(m.siparis_id);
    const hazir = x.parca_hazir ?? 0, toplam = x.parca_toplam ?? 0;
    satirlar.push({
      sid: m.siparis_id, no: x.no, bayi: kisaAd(x.bayi), il: baslik(x.il), ilce: baslik(ilce.get(x.bayi_id ?? 0) ?? null), kategori: x.kategori,
      proje: s?.proje_turu ?? "", aciklama: s?.aciklama ?? "", ekip: m.ekip_id, ekipAd: m.ekip_id ? ekipAd.get(m.ekip_id) ?? "" : "",
      sevk: m.sevk_plan, randevu: m.randevu, bitis: m.plan_bitis,
      durum: durum(x), hazir, toplam, sevkEdilen: x.parca_sevk ?? 0,
      eksik: hazir < toplam ? (yer.get(m.siparis_id) ? { yer: yer.get(m.siparis_id)!.yer, adet: toplam - hazir } : { yer: "atölyede", adet: toplam - hazir }) : null,
      eksikler: (kalem.get(m.siparis_id) ?? []).flatMap((k) => {
        const adet = (k.parca_toplam ?? 0) - (k.hazir ?? 0) - (k.sevk ?? 0) - (k.teslim ?? 0);
        return adet > 0 ? [{ ad: urunKisa(k.ad), adet, yer: k.su_an_bolum ? baslik(k.su_an_bolum) : "" }] : [];
      }),
      ne: isOzeti(x.kategori, s?.aciklama ?? null, (kalem.get(m.siparis_id) ?? []).map((k) => k.ad)),
      termin: x.termin,
      planDurum: !m.randevu && !m.sevk_plan ? "yok" : ((m.plan_durum ?? "programda") as PlanDurum), planNot: m.plan_not ?? "",
    });
  }
  return { satirlar, ekipler: E.map((e) => ({ id: e.id, ad: baslik(e.ad) })) };
}


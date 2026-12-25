// Ürün Durumu raporu ve montajdaki "Üretimden Gelecek" sekmesinin ortak verisi.
// Bir kalemin adetleri parça durumundan sayılır: üretimde (bekliyor + üretimde), hazır, sevk edildi (sevk + teslim).
// Takılan adet montaj ziyaretlerinden, bekleyen bölüm ve tahmini bitiş Üretim Planı'ndan gelir. Yalnız okur.
import { tahminEt, type MasaKart, type Tahmin } from "@/lib/masa";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
export type KalemAdet = { parca: number; uretimde: number; hazir: number; sevk: number; takilan: number; bolumler: { ad: string; adet: number }[] };

/** Bütün açık işlerin tahmini bitişi (Haftalık Masa ile aynı hesap) ve plan kartları. */
export async function tahminYukle(sb: Sb, bugun: string): Promise<{ T: Map<number, Tahmin>; K: MasaKart[]; bolumAd: Map<number, string> }> {
  const [K, B, H] = await Promise.all([
    hepsi<MasaKart>((s) => s.from("plan_kart").select("kalem_id,bolum_id,sira,plan_gun,siparis_id,termin,adet,calisiyor,tur").order("kalem_id").order("bolum_id").order("sira").order("plan_gun", { nullsFirst: true }), sb),
    sb.from("bolum").select("id,ad").order("id"),
    sb.from("bolum_hiz").select("bolum_id,gunluk"),
  ]);
  const hiz = new Map(((H.data ?? []) as { bolum_id: number; gunluk: number }[]).map((x) => [x.bolum_id, x.gunluk]));
  return { T: tahminEt(K, hiz, bugun), K, bolumAd: new Map(((B.data ?? []) as { id: number; ad: string }[]).map((b) => [b.id, b.ad])) };
}

const parcala = <T,>(L: T[], n: number) => Array.from({ length: Math.ceil(L.length / n) }, (_, i) => L.slice(i * n, (i + 1) * n));

/** Verilen kalemlerin adet dökümü. `K` ve `bolumAd` tahminYukle'den gelir; yeniden sorgulanmaz. */
export async function kalemAdetleri(sb: Sb, kalemIdler: number[], K: MasaKart[], bolumAd: Map<number, string>): Promise<Map<number, KalemAdet>> {
  const M = new Map<number, KalemAdet>(kalemIdler.map((id) => [id, { parca: 0, uretimde: 0, hazir: 0, sevk: 0, takilan: 0, bolumler: [] }]));
  for (const ids of parcala(kalemIdler, 150)) {
    const [P, Z] = await Promise.all([
      hepsi<{ id: number; kalem_id: number; durum: string; miktar: number; yedek: boolean | null }>((s) => s.from("parca").select("id,kalem_id,durum,miktar,yedek").is("iptal_at", null).in("kalem_id", ids).order("id"), sb),
      hepsi<{ ziyaret_id: number; kalem_id: number; takilan: number | null }>((s) => s.from("montaj_ziyaret_kalem").select("ziyaret_id,kalem_id,takilan").in("kalem_id", ids).order("ziyaret_id").order("kalem_id"), sb),
    ]);
    for (const p of P) {
      const a = M.get(p.kalem_id); if (!a || p.yedek) continue;
      const m = +p.miktar || 0; a.parca += m;
      if (p.durum === "hazir") a.hazir += m; else if (p.durum === "sevk" || p.durum === "teslim") a.sevk += m; else a.uretimde += m;
    }
    for (const z of Z) { const a = M.get(z.kalem_id); if (a) a.takilan += +(z.takilan ?? 0) || 0; }
  }
  // Bekleyen bölüm: kalemin plan kartlarındaki açık adetler, bölüm bölüm.
  const kume = new Set(kalemIdler);
  for (const [kid, L] of Map.groupBy(K.filter((k) => kume.has(k.kalem_id)), (k) => k.kalem_id)) {
    const a = M.get(kid)!;
    a.bolumler = [...Map.groupBy(L, (k) => k.bolum_id)].map(([b, G]) => ({ ad: bolumAd.get(b) ?? "Bölüm", adet: G.reduce((t, k) => t + (+k.adet || 0), 0) })).filter((b) => b.adet > 0);
  }
  return M;
}

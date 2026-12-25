// Üretim ekranlarının ortak verisi: bir siparişin kalemleri, her kalemin rotası ve rotadaki yeri.
// Bir kalem birden çok parçadan oluşabilir; ekranlar kalemi gösterir, miktar parçalara sırayla dağıtılır.
import type { sunucuSb } from "@/lib/supabase/server";
import type { AdimPay } from "@/lib/islem";
import { MIKTAR, sayidan } from "@/lib/para";

export type RotaAdim = { sira: number; bolum: number; hedef: bigint; biten: bigint; yap: bigint; adimlar: AdimPay[] };
export type UKalem = {
  id: number; kod: string; ad: string; birim: string; tur: string; miktar: bigint; parca: number; hazir: number;
  rota: RotaAdim[]; /** Rotada bitmemiş ilk adımın sırası; hepsi bittiyse -1. */ su: number;
};
type Parca = { id: number; no: number; miktar: number; durum: string; kalem_id: number; adim: { id: number; sira: number; bolum_id: number; durum: string; biten: number }[] };
type KalemD = { kalem_id: number; kod: string; ad: string; tur: string; birim: string; miktar: number };
const m = (v: number | null | undefined) => sayidan(v ?? 0, MIKTAR) ?? 0n;
const URETIMDE = new Set(["bekliyor", "uretimde"]);

/** Siparişin üretim kalemleri. Hizmet kalemleri ve rotası olmayan hazır ürünler üretim ekranına girmez. */
export async function uretimKalemleri(sb: Awaited<ReturnType<typeof sunucuSb>>, siparis: number): Promise<UKalem[]> {
  const K = ((await sb.from("kalem_durum").select("kalem_id,kod,ad,tur,birim,miktar").eq("siparis_id", siparis).order("kalem_id")).data ?? []) as KalemD[];
  if (!K.length) return [];
  const P = ((await sb.from("parca").select("id,no,miktar,durum,kalem_id,adim(id,sira,bolum_id,durum,biten)").is("iptal_at", null).in("kalem_id", K.map((k) => k.kalem_id)).order("no")).data ?? []) as Parca[];
  return K.map((k): UKalem | null => {
    const parcalar = P.filter((p) => p.kalem_id === k.kalem_id && p.durum !== "iptal");
    if (!parcalar.length) return null;
    const rota = new Map<number, RotaAdim>();
    for (const p of parcalar) {
      const A = [...p.adim].sort((a, b) => a.sira - b.sira);
      const bitmis = !URETIMDE.has(p.durum); // hazır ya da sevk edilmiş parçanın bütün adımları tamam sayılır
      let onceki = m(p.miktar);
      for (const a of A) {
        const r = rota.get(a.sira) ?? { sira: a.sira, bolum: a.bolum_id, hedef: 0n, biten: 0n, yap: 0n, adimlar: [] };
        const hedef = m(p.miktar), biten = bitmis ? hedef : m(a.biten);
        const yap = bitmis || a.durum === "bitti" || a.durum === "onay_bekliyor" ? 0n : (onceki < hedef ? onceki : hedef) - biten;
        r.hedef += hedef; r.biten += biten; r.yap += yap > 0n ? yap : 0n;
        if (!bitmis) r.adimlar.push({ id: a.id, en: Number(yap > 0n ? yap : 0n) / 1000, biten: Number(biten) / 1000 });
        rota.set(a.sira, r);
        onceki = biten;
      }
    }
    const R = [...rota.values()].sort((a, b) => a.sira - b.sira);
    return { id: k.kalem_id, kod: k.kod, ad: k.ad, birim: k.birim, tur: k.tur, miktar: m(k.miktar), parca: parcalar.length, hazir: parcalar.filter((p) => !URETIMDE.has(p.durum)).length, rota: R, su: R.findIndex((r) => r.biten < r.hedef) };
  }).filter((k): k is UKalem => k !== null && k.rota.length > 0);
}

/** Dosya türünün ekranda görünen adı. */
export const DOSYA_TIP: Record<string, string> = { cizim: "Çizim", onay_belgesi: "Müşteri Onayı", diger: "Diğer", survey_foto: "Survey Fotoğrafı", montaj_foto: "Montaj Fotoğrafı" };
/** Depo yolundan dosya adı: baştaki zaman damgası ve rastgele ek atılır. */
export const dosyaAdi = (yol: string) => decodeURIComponent(yol.split("/").pop() ?? yol).replace(/^\d{10,}-([a-z0-9]{4}-)?/, "");

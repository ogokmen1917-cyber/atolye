// Tek siparişin saha dosyasını okur: sipariş, montaj günü, form, ekler, ekip ve aynı istasyonun önceki bilgileri.
import { baslik, kisaAd } from "@/lib/satis";
import { HATIRLA, markaBul, sahaBelgeleri, sahaEksikleri, sahaYuzde, type Cevap, type EkipKisi, type Marka, type SahaDurum } from "@/lib/eys";
import type { sunucuSb } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
export type SahaEk = { id: number; tip: string; kod: string | null; yol: string; at: string };
export type SahaDosya = { durum: SahaDurum; cevap: Cevap; imza: { kod: string; no: string | null; ad: string }[]; gonderen_id: number | null; gonderildi_at: string | null; onaylayan_id: number | null; onay_at: string | null; geri_sebep: string | null; risk: Record<string, boolean> | null; risk_at: string | null; basladi_at: string | null; kapandi_at: string | null; kapanis: Record<string, string> | null };
export const SAHA_SUTUN = "durum,cevap,imza,gonderen_id,gonderildi_at,onaylayan_id,onay_at,geri_sebep,risk,risk_at,basladi_at,kapandi_at,kapanis";
export const SAHA_AD: Record<SahaDurum, string> = { taslak: "Dolduruluyor", onayda: "İK Müdüründe", onayli: "Onaylı", sahada: "Sahada", kapandi: "Kapandı" };
type Bayi = { ad: string; il: string | null; ilce: string | null; adres: string | null; yetkili: string | null; telefon: string | null; musteri: { ad: string } | null };
export type SahaVeri = {
  sid: number; no: string; yer: string; il: string; adres: string | null; musteri: string; marka: Marka; is: string; ekip: string | null; randevu: string | null; bitis: string | null; temsilci: string; acan: number | null;
  d: SahaDosya | null; c: Cevap; hatirlandi: boolean; ekler: SahaEk[]; kisiler: EkipKisi[]; ad: (id: number | null | undefined) => string;
  belgeler: ReturnType<typeof sahaBelgeleri>; eksik: ReturnType<typeof sahaEksikleri>; yuzde: number;
};

export async function sahaVeri(sb: Sb, sid: number): Promise<SahaVeri | null> {
  if (!Number.isInteger(sid)) return null;
  const [S, M, D, X, E, K, T] = await Promise.all([
    sb.from("siparis").select("id,no,katalog,teslim,acan_id,sorumlu_id,bayi_id,bayi(ad,il,ilce,adres,yetkili,telefon,musteri(ad))").eq("id", sid).maybeSingle(),
    sb.from("montaj_isi").select("ekip_id,randevu,plan_bitis").eq("siparis_id", sid).maybeSingle(),
    sb.from("saha_dosya").select(SAHA_SUTUN).eq("siparis_id", sid).maybeSingle(),
    sb.from("saha_ek").select("id,tip,kod,yol,at").eq("siparis_id", sid).order("id"),
    sb.rpc("saha_ekip", { p_siparis: sid }), sb.from("kisi").select("id,ad"), sb.from("ekip").select("id,ad"),
  ]);
  const s = S.data as unknown as { no: string; katalog: string | null; teslim: string; acan_id: number | null; sorumlu_id: number | null; bayi_id: number; bayi: Bayi | null } | null;
  if (!s || s.teslim !== "montajli") return null;
  const m = M.data as { ekip_id: number | null; randevu: string | null; plan_bitis: string | null } | null, d = (D.data as unknown as SahaDosya | null) ?? null;
  const kisi = new Map(((K.data ?? []) as { id: number; ad: string }[]).map((k) => [k.id, baslik(k.ad)])), ekipAd = ((T.data ?? []) as { id: number; ad: string }[]).find((e) => e.id === m?.ekip_id)?.ad;
  const marka = markaBul(s.bayi?.musteri?.ad), ekip = ekipAd ? baslik(ekipAd) : null;
  let c: Cevap = d?.cevap ?? {}, hatirlandi = false;
  // İlk açılışta istasyonun son dosyasındaki acil durum bilgileri, yoksa istasyon kartındaki yetkili gelir.
  if (!d) {
    const { data } = await sb.from("saha_dosya").select("cevap,siparis!inner(bayi_id)").eq("siparis.bayi_id", s.bayi_id).neq("siparis_id", sid).order("guncel_at", { ascending: false }).limit(1);
    const o = (data?.[0] as { cevap?: Cevap } | undefined)?.cevap;
    hatirlandi = !!o;
    c = { ...(s.bayi?.yetkili ? { yetkili: s.bayi.yetkili } : {}), ...(s.bayi?.telefon ? { telefon: s.bayi.telefon } : {}), ...(o ? Object.fromEntries(HATIRLA.filter((k) => o[k]).map((k) => [k, o[k]])) : {}) };
  }
  const ekler = (X.data ?? []) as SahaEk[], kisiler = ((E.data ?? []) as EkipKisi[]).map((k) => ({ ...k, eksik: k.eksik ?? [] }));
  return {
    sid, no: s.no, yer: kisaAd(s.bayi?.ad ?? ""), il: baslik(s.bayi?.il ?? "") || "", adres: [s.bayi?.adres, s.bayi?.ilce, s.bayi?.il].filter(Boolean).join(", ") || null, musteri: baslik(s.bayi?.musteri?.ad ?? "") || "", marka,
    is: c.is || s.katalog || "Montaj", ekip, randevu: m?.randevu ?? null, bitis: m?.plan_bitis ?? null, temsilci: kisi.get(s.sorumlu_id ?? s.acan_id ?? 0) ?? "", acan: s.sorumlu_id ?? s.acan_id,
    d, c, hatirlandi, ekler, kisiler, ad: (id) => kisi.get(id ?? 0) ?? "", belgeler: sahaBelgeleri(c, marka), eksik: sahaEksikleri(c, { ekip, randevu: m?.randevu ?? null }, kisiler, ekler.map((e) => e.tip)), yuzde: sahaYuzde(c),
  };
}
export const saatli = (t: string | null | undefined) => (t ? new Date(t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

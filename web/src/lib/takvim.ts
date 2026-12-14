// Takvimin verisi: terminler, iç terminler, surveyler, sevk günleri, montaj randevuları ve görevler tek listede.
// Her kayıt bir güne düşen bir "olay"dır; tarihi olmayan işler ayrı listelenir. Yalnız okur.
import { gunFark, pazartesi } from "@/lib/rapor";
import { IS_SUTUN, baslik, bugunTr, kisaAd, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";

export const TIPLER = [["termin", "Termin"], ["ic", "İç Termin"], ["survey", "Survey"], ["sevk", "Sevk"], ["montaj", "Montaj"], ["gorev", "Görev"]] as const;
export type Tip = (typeof TIPLER)[number][0];
export type Olay = {
  k: string; tip: Tip; gun: string; /** Sipariş; görevde görevin kendisi (taşıma ve bitirme için). */ ref: number; sid: number | null; no: string; ad: string; kat: string | null;
  alt: string; gec: boolean; bitti: boolean; /** Bu kullanıcı tarihini değiştirebilir mi. */ tasinir: boolean; href: string | null; tel: string | null; saat: string | null;
};
export type Tarihsiz = { k: string; tip: "survey" | "montaj"; ref: number; no: string; ad: string; il: string; kat: string | null; tasinir: boolean };
export type Gorunum = "ay" | "hafta" | "ajanda";
export type TakvimVeri = { bugun: string; olaylar: Olay[]; tarihsiz: Tarihsiz[]; kategoriler: string[]; kisiler: string[]; kisi: { id: number; ad: string }[]; yazar: Record<"survey" | "sevk" | "montaj" | "ic" | "gorev", boolean> };

const gun = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const gunEkle = gun;
const tarihMi = (t: string | undefined): t is string => !!t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t));
const ayKay = (d: string, n: number) => { const t = new Date(d.slice(0, 7) + "-01T00:00:00Z"); t.setUTCMonth(t.getUTCMonth() + n); return t.toISOString().slice(0, 10); };
export const AY_AD = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export const GUN_AD = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];

/** Görünümün gösterdiği aralık ve önceki/sonraki adımları. Ay görünümü haftaları tam gösterir (önceki ve sonraki ayın günleriyle). */
export function aralik(g: Gorunum, t: string | undefined, bugun: string) {
  const c = tarihMi(t) ? t : bugun;
  if (g === "hafta") {
    const bas = pazartesi(c), bit = gun(bas, 6);
    return { c, bas, bit, ilk: bas, son: bit, onceki: gun(bas, -7), sonraki: gun(bas, 7), ad: `${+bas.slice(8)} ${AY_AD[+bas.slice(5, 7) - 1]} – ${+bit.slice(8)} ${AY_AD[+bit.slice(5, 7) - 1]} ${bit.slice(0, 4)}` };
  }
  const ilk = ayKay(c, 0), son = gun(ayKay(c, 1), -1), bas = pazartesi(ilk), bit = gun(pazartesi(son), 6);
  return { c, bas: g === "ajanda" ? ilk : bas, bit: g === "ajanda" ? son : bit, ilk, son, onceki: ayKay(c, -1), sonraki: ayKay(c, 1), ad: `${AY_AD[+ilk.slice(5, 7) - 1]} ${ilk.slice(0, 4)}` };
}
export const gunler = (bas: string, bit: string) => Array.from({ length: gunFark(bas, bit) + 1 }, (_, i) => gun(bas, i));

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
type Gorev = { id: number; siparis_id: number | null; tip: string; baslik: string; tarih: string; yapildi: boolean; atanan: { ad: string } | null };
const KAPALI = new Set(["hakedis", "tamam", "iptal"]);

export async function takvimVeri(sb: Sb, rol: string | undefined, f: { kat?: string; sor?: string }): Promise<TakvimVeri> {
  const bugun = bugunTr();
  const [L, SP, IC, G, K, SV] = await Promise.all([
    hepsi<Is & { survey_tarih: string | null }>((s) => s.from("satis_liste").select(`${IS_SUTUN},survey_tarih`).not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb),
    hepsi<{ id: number; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").order("id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    hepsi<Gorev>((s) => s.from("gorev").select("id,siparis_id,tip,baslik,tarih,yapildi,atanan:kisi!gorev_atanan_id_fkey(ad)").order("id"), sb),
    sb.from("kisi").select("id,ad").eq("aktif", true).order("ad"),
    hepsi<{ siparis_id: number; sevk_plan: string }>((s) => s.from("montaj_isi").select("siparis_id,sevk_plan").not("sevk_plan", "is", null).neq("durum", "kapandi").order("siparis_id"), sb),
  ]);
  const sevkGunu = new Map(SV.map((m) => [m.siparis_id, m.sevk_plan]));
  const sor = new Map(SP.map((s) => [s.id, s.sorumlu?.ad ?? ""])), ic = new Map(IC.map((t) => [t.siparis_id, t.ic_termin]));
  const yazar = { survey: rol === "yonetici" || rol === "satis", sevk: rol === "yonetici" || rol === "sevkiyat" || rol === "montaj", montaj: rol === "yonetici" || rol === "montaj", ic: rol === "yonetici" || rol === "uretim_mudur", gorev: rol === "yonetici" || rol === "satis" };
  const uyar = (x: Is) => (!f.kat || (x.kategori ?? "Diğer") === f.kat) && (!f.sor || (f.sor === "-" ? !sor.get(x.siparis_id) : sor.get(x.siparis_id) === f.sor));
  const O = L.filter(uyar), no = new Map(L.map((x) => [x.siparis_id, x]));
  const olaylar: Olay[] = [], tarihsiz: Tarihsiz[] = [];
  const ekle = (x: Is, tip: Exclude<Tip, "gorev">, g: string, alt: string, tasinir: boolean, saat: string | null = null) =>
    olaylar.push({ k: `${tip}-${x.siparis_id}`, tip, gun: g.slice(0, 10), ref: x.siparis_id, sid: x.siparis_id, no: x.no, ad: kisaAd(x.bayi), kat: x.kategori, alt, gec: g.slice(0, 10) < bugun, bitti: false, tasinir, href: tip === "ic" ? `/uretim/is/${x.siparis_id}` : `/siparis/${x.siparis_id}`, tel: x.telefon, saat });
  for (const x of O) {
    if (KAPALI.has(x.asama)) continue;
    const il = x.il ? baslik(x.il) : "";
    if (x.termin) ekle(x, "termin", x.termin, ["Müşteri termini", il].filter(Boolean).join(" · "), false);
    const t = ic.get(x.siparis_id);
    if (t && x.asama === "uretim") ekle(x, "ic", t, `İç termin · ${x.parca_hazir ?? 0} / ${x.parca_toplam ?? 0} hazır`, yazar.ic);
    if (x.asama === "survey") {
      if (x.survey_durum === "planlandi" && x.survey_tarih) {
        const saat = x.survey_tarih.length > 10 ? new Date(x.survey_tarih).toLocaleTimeString("sv-SE", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }) : null;
        const g = x.survey_tarih.length > 10 ? new Date(x.survey_tarih).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }) : x.survey_tarih;
        ekle(x, "survey", g, ["Survey", saat, il].filter(Boolean).join(" · "), yazar.survey, saat);
      } else tarihsiz.push({ k: `survey-${x.siparis_id}`, tip: "survey", ref: x.siparis_id, no: x.no, ad: kisaAd(x.bayi), il, kat: x.kategori, tasinir: yazar.survey });
    }
    const sv = sevkGunu.get(x.siparis_id);
    if (sv && (x.parca_sevk ?? 0) < (x.parca_toplam ?? 0)) ekle(x, "sevk", sv, ["Sevk", x.montaj_ekip ? baslik(x.montaj_ekip) : "ekip atanmadı", `${x.parca_hazir ?? 0} / ${x.parca_toplam ?? 0} hazır`].join(" · "), yazar.sevk);
    if (x.teslim === "montajli" && x.montaj_randevu) ekle(x, "montaj", x.montaj_randevu, ["Montaj", x.montaj_ekip ? baslik(x.montaj_ekip) : "ekip atanmadı", il].filter(Boolean).join(" · "), yazar.montaj);
    else if (x.asama === "montaj") tarihsiz.push({ k: `montaj-${x.siparis_id}`, tip: "montaj", ref: x.siparis_id, no: x.no, ad: kisaAd(x.bayi), il, kat: x.kategori, tasinir: yazar.montaj });
  }
  for (const g of G) {
    const x = g.siparis_id ? no.get(g.siparis_id) : undefined, kim = g.atanan?.ad ?? "";
    if ((f.kat && (!x || (x.kategori ?? "Diğer") !== f.kat)) || (f.sor && (f.sor === "-" ? !!kim : kim !== f.sor))) continue;
    olaylar.push({ k: `gorev-${g.id}`, tip: "gorev", gun: g.tarih, ref: g.id, sid: g.siparis_id, no: x?.no ?? "", ad: g.baslik, kat: x?.kategori ?? null, alt: ["Görev", kim ? baslik(kim) : "kimseye atanmadı"].join(" · "), gec: !g.yapildi && g.tarih < bugun, bitti: g.yapildi, tasinir: yazar.gorev && !g.yapildi, href: g.siparis_id ? `/siparis/${g.siparis_id}` : null, tel: null, saat: null });
  }
  const SIRA: Record<Tip, number> = { survey: 0, sevk: 1, montaj: 2, termin: 3, ic: 4, gorev: 5 };
  olaylar.sort((a, b) => a.gun.localeCompare(b.gun) || (a.saat ?? "99").localeCompare(b.saat ?? "99") || SIRA[a.tip] - SIRA[b.tip] || a.no.localeCompare(b.no));
  const tr = (a: string, b: string) => a.localeCompare(b, "tr");
  return {
    bugun, olaylar, tarihsiz, yazar, kisi: ((K.data ?? []) as { id: number; ad: string }[]),
    kategoriler: [...new Set(L.map((x) => x.kategori ?? "Diğer"))].sort(tr), kisiler: [...new Set([...sor.values()].filter(Boolean))].sort(tr),
  };
}

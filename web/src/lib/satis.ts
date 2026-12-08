// Satış ekranlarının ortak kuralları: aşama adları, sıradaki işlem, aciliyet.
export type Is = {
  siparis_id: number; no: string; bayi: string | null; il: string | null; kategori: string | null;
  teslim: string | null; asama: string; termin: string | null; yetkili: string | null; telefon: string | null;
  survey_durum: string | null; montaj_randevu: string | null; kargo_no: string | null; hakedis_durum: string | null;
  parca_toplam: number | null; parca_hazir: number | null; parca_sevk: number | null;
};

export const ASAMALAR: [string, string][] = [
  ["survey", "Survey"], ["onay", "Müşteri Onayı"], ["uretim", "Üretim"], ["sevk", "Sevk"],
  ["montaj", "Montaj"], ["kargo", "Kargo"], ["hakedis", "Hakediş"],
];
export const ASAMA_AD: Record<string, string> = { ...Object.fromEntries(ASAMALAR), tamam: "Tamamlandı", iptal: "İptal" };
export const TESLIM_AD: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };

export const baslik = (t: string | null) =>
  (t ?? "").toLocaleLowerCase("tr").replace(/(^|[\s.(/-])\S/g, (c) => c.toLocaleUpperCase("tr"));

/** Termine kalan gün; geçmişse negatif. Termin yoksa null. */
export function kalanGun(termin: string | null, bugun: string): number | null {
  if (!termin) return null;
  return Math.round((Date.parse(termin.slice(0, 10)) - Date.parse(bugun)) / 86400000);
}

/** Bu işte sırada ne var: temsilcinin yapacağı ya da beklediği adım. */
export function siradaki(x: Is): string {
  switch (x.asama) {
    case "survey": return x.survey_durum === "planlandi" ? "Survey Sonucunu Gir" : "Survey Planla";
    case "onay": return "Müşteri Onayını Kaydet";
    case "uretim": return x.parca_toplam ? `Üretimde · ${x.parca_hazir ?? 0}/${x.parca_toplam} Hazır` : "Üretim Sürüyor";
    case "sevk": return "Sevk Bekliyor";
    case "montaj": return x.montaj_randevu ? "Montajı Kapat" : "Randevu Ver";
    case "kargo": return x.kargo_no ? "Kargoyu Kapat" : "Kargo No Gir";
    case "hakedis": return x.hakedis_durum === "gonderildi" ? "Ödeme Bekleniyor" : "Hakediş Gönder";
    default: return ASAMA_AD[x.asama] ?? x.asama;
  }
}

export type Aciliyet = "gecikti" | "yakin" | "normal" | "kapanis";
export function aciliyet(x: Is, bugun: string): Aciliyet {
  if (x.asama === "hakedis") return "kapanis";
  const g = kalanGun(x.termin, bugun);
  if (g === null) return "normal";
  return g < 0 ? "gecikti" : g <= 3 ? "yakin" : "normal";
}

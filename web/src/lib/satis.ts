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

export const tarih = (d: string | null | undefined, uzun = false) =>
  d ? new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: uzun ? "long" : "short", timeZone: "Europe/Istanbul" }) : null;
export const bugunTr = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

/** İşi şu an ne tutuyor. Yoksa null. */
export function engel(x: Is & { onay_kayitli?: boolean | null }, bugun: string): string | null {
  const g = kalanGun(x.termin, bugun);
  const gec = g !== null && g < 0 && !["hakedis", "tamam", "iptal"].includes(x.asama) ? `${-g} gün gecikme` : null;
  let e: string | null = null;
  if (x.asama === "survey") e = x.survey_durum === "planlandi" ? "Survey yapılması bekleniyor" : "Survey planlanmadı";
  else if (x.asama === "onay") e = x.onay_kayitli ? "Sipariş onayı bekleniyor" : "Müşteri onayı bekleniyor";
  else if (x.asama === "uretim" && x.parca_toplam) e = `${x.parca_toplam - (x.parca_hazir ?? 0)} parça üretimde`;
  else if (x.asama === "sevk" && x.parca_toplam) e = `${x.parca_toplam - (x.parca_sevk ?? 0)} parça sevk bekliyor`;
  else if (x.asama === "montaj" && !x.montaj_randevu) e = "Montaj randevusu yok";
  else if (x.asama === "kargo" && !x.kargo_no) e = "Kargo numarası girilmedi";
  return [gec, e].filter(Boolean).join(" · ") || null;
}

export const ADIM_SIRA: Record<string, number> = { survey: 0, onay: 1, uretim: 2, sevk: 3, montaj: 4, kargo: 4, hakedis: 5, tamam: 6 };
export const HAKEDIS_AD: Record<string, string> = { hazirlanacak: "Hazırlanacak", gonderildi: "Gönderildi", odendi: "Ödendi" };
export const SURVEY_AD: Record<string, string> = { bekliyor: "Bekliyor", planlandi: "Planlandı", yapildi: "Yapıldı", atlandi: "Atlandı" };

// Kategori renkleri: durum renkleriyle (kırmızı, sarı, yeşil) karışmasın diye mavi, lila ve kum.
const KAT: Record<string, string> = { "OPET Kurumsal Kimlik": "bg-[#CFE0F7]", "OPET Market": "bg-[#DCD5F5]", "Siemens": "bg-[#F0E4C8]" };
export const katRenk = (k: string | null) => KAT[k ?? ""] ?? "bg-[#E3E5E0]";
export const HAP = { gecikti: "bg-late text-white", yakin: "bg-warn text-foreground", normal: "border bg-card text-muted-foreground", kapanis: "bg-done text-white" };
export const dosyaAdi = (yol: string) => yol.split("/").pop()!.replace(/^\d+-(?:[a-z0-9]{4}-)?/, "");
export const resimMi = (yol: string) => /\.(jpe?g|png|gif|webp)$/i.test(yol);

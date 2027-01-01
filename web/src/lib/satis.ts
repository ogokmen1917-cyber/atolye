// Satış ekranlarının ortak kuralları: aşama adları, sıradaki işlem, aciliyet.
export type Is = {
  siparis_id: number; no: string; bayi: string | null; il: string | null; ilce?: string | null; kategori: string | null;
  teslim: string | null; asama: string; termin: string | null; yetkili: string | null; telefon: string | null;
  survey_durum: string | null; montaj_randevu: string | null; kargo_no: string | null; hakedis_durum: string | null;
  parca_toplam: number | null; parca_hazir: number | null; parca_sevk: number | null;
  montaj_ekip?: string | null;
};
/** satis_liste görünümünden iş satırı için okunan sütunlar. */
export const IS_SUTUN = "siparis_id,no,bayi,il,ilce,kategori,teslim,asama,termin,yetkili,telefon,survey_durum,montaj_randevu,montaj_ekip,kargo_no,hakedis_durum,parca_toplam,parca_hazir,parca_sevk";

export const ASAMALAR: [string, string][] = [
  ["survey", "Survey"], ["onay", "Müşteri Onayı"], ["uretim", "Üretim"], ["sevk", "Sevk"],
  ["montaj", "Montaj"], ["kargo", "Kargo"], ["hakedis", "Hakediş"],
];
export const ASAMA_AD: Record<string, string> = { ...Object.fromEntries(ASAMALAR), tamam: "Tamamlandı", iptal: "İptal" };
export const TESLIM_AD: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };

export const baslik = (t: string | null) =>
  (t ?? "").toLocaleLowerCase("tr").replace(/(^|[\s.(/-])\S/g, (c) => c.toLocaleUpperCase("tr")).replace(/(?<=\S) Ve (?=\S)/g, " ve ");

/** Termine kalan gün; geçmişse negatif. Termin yoksa null. */
export function kalanGun(termin: string | null, bugun: string): number | null {
  if (!termin) return null;
  return Math.round((Date.parse(termin.slice(0, 10)) - Date.parse(bugun)) / 86400000);
}

/** Bu işte sırada ne var: temsilcinin yapacağı ya da beklediği adım. */
export function siradaki(x: Is & { onay_kayitli?: boolean | null; survey_gerekli?: boolean | null }): string {
  switch (x.asama) {
    case "survey": return x.survey_durum === "planlandi" ? "Survey Sonucunu Gir" : "Survey Planla";
    case "onay": return x.onay_kayitli || x.survey_gerekli === false ? "Siparişi Onayla" : "Müşteri Onayını Kaydet";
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
export function engel(x: Is & { onay_kayitli?: boolean | null; survey_gerekli?: boolean | null }, bugun: string): string | null {
  const g = kalanGun(x.termin, bugun);
  const gec = g !== null && g < 0 && !["hakedis", "tamam", "iptal"].includes(x.asama) ? `${-g} gün gecikme` : null;
  let e: string | null = null;
  if (x.asama === "survey") e = x.survey_durum === "planlandi" ? "Survey yapılması bekleniyor" : "Survey planlanmadı";
  else if (x.asama === "onay") e = x.onay_kayitli || x.survey_gerekli === false ? "Sipariş onayı bekleniyor" : "Müşteri onayı bekleniyor";
  else if (x.asama === "uretim" && x.parca_toplam) e = `${x.parca_toplam - (x.parca_hazir ?? 0)} parça üretimde`;
  else if (x.asama === "sevk" && x.parca_toplam) e = `${x.parca_toplam - (x.parca_sevk ?? 0)} parça sevk bekliyor`;
  else if (x.asama === "montaj" && !x.montaj_randevu) e = "Montaj randevusu yok";
  else if (x.asama === "kargo" && !x.kargo_no) e = "Kargo numarası girilmedi";
  return [gec, e].filter(Boolean).join(" · ") || null;
}

export const ADIM_SIRA: Record<string, number> = { survey: 0, onay: 1, uretim: 2, sevk: 3, montaj: 4, kargo: 4, hakedis: 5, tamam: 6 };
export const HAKEDIS_AD: Record<string, string> = { hazirlanacak: "Hazırlanacak", gonderildi: "Gönderildi", odendi: "Kapandı" };
export const SURVEY_AD: Record<string, string> = { bekliyor: "Bekliyor", planlandi: "Planlandı", yapildi: "Yapıldı", atlandi: "Atlandı" };

// Kategori renkleri globals.css'teki değişkenlerden gelir; koyu temada kendiliğinden açılır.
const KAT: Record<string, string> = { "OPET Kurumsal Kimlik": "var(--kat-kurumsal)", "OPET Market": "var(--kat-market)", Siemens: "var(--kat-siemens)" };
export const katHex = (k: string | null) => KAT[k ?? ""] ?? "var(--kat-diger)";
export const katRenk = (k: string | null) => ({ "OPET Kurumsal Kimlik": "bg-kat-kurumsal-soft", "OPET Market": "bg-kat-market-soft", Siemens: "bg-kat-siemens-soft" })[k ?? ""] ?? "bg-cubuk";
/** Aşama renkleri: kart çubuğu, satırdaki aşama çizgisi ve menü aynı renkleri kullanır. */
export const ASAMA_RENK: Record<string, string> = { survey: "var(--as-survey)", onay: "var(--as-onay)", uretim: "var(--as-uretim)", sevk: "var(--as-sevk)", montaj: "var(--as-montaj)", kargo: "var(--as-kargo)", hakedis: "var(--as-hakedis)" };

/** Bu iş şu an Satış'tan adım bekliyor mu? */
export const sendenMi = (x: Is) => x.asama === "onay" || x.asama === "kargo" || (x.asama === "survey" && x.survey_durum !== "planlandi") || (x.asama === "hakedis" && x.hakedis_durum !== "gonderildi");

/** Satırdaki durum etiketi. Renk anlamı parça sayfasındaki gibidir. */
export function durum(x: Is): { ton: "mavi" | "yesil" | "sari" | "lila" | "turuncu" | "kirmizi" | "gri"; ad: string } {
  switch (x.asama) {
    case "survey": return x.survey_durum === "planlandi" ? { ton: "mavi", ad: "Survey Planlandı" } : { ton: "turuncu", ad: "Survey Planlanacak" };
    case "onay": return { ton: "turuncu", ad: "Onay Bekleniyor" };
    case "uretim": return { ton: "yesil", ad: "Üretimde" };
    case "sevk": return (x.parca_hazir ?? 0) < (x.parca_toplam ?? 0) ? { ton: "sari", ad: "Kısmi Hazır" } : { ton: "sari", ad: "Sevke Hazır" };
    case "montaj": return x.montaj_ekip ? { ton: "lila", ad: "Montajda" } : { ton: "turuncu", ad: "Ekip Atanmadı" };
    case "kargo": return { ton: "turuncu", ad: "Kargo No Bekliyor" };
    case "hakedis": return x.hakedis_durum === "gonderildi" ? { ton: "mavi", ad: "Ödeme Bekleniyor" } : { ton: "turuncu", ad: "Hakediş Hazırlanacak" };
    case "tamam": return { ton: "gri", ad: "Tamamlandı" };
    default: return { ton: "gri", ad: ASAMA_AD[x.asama] ?? x.asama };
  }
}
export const HAP = { gecikti: "bg-late-soft text-late", yakin: "bg-warn-soft text-warn", normal: "bg-tile text-muted-foreground", kapanis: "bg-done-soft text-done" };
export const dosyaAdi = (yol: string) => yol.split("/").pop()!.replace(/^\d+-(?:[a-z0-9]{4}-)?/, "");
export const resimMi = (yol: string) => /\.(jpe?g|png|gif|webp)$/i.test(yol);

/** 1.x'ten kopyalanan siparişlerin kimlikleri: bu kayıtlar donmuş olduğu için gecikme hesabına girmez. */
export async function eskiKayitlar(sb: { from: (t: string) => any }): Promise<Set<number>> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const out = new Set<number>();
  for (let i = 0; i < 20; i++) {
    const { data } = await sb.from("olay").select("siparis_id").eq("tip", "aktarim").order("siparis_id").range(i * 1000, i * 1000 + 999);
    (data ?? []).forEach((r: { siparis_id: number }) => out.add(r.siparis_id));
    if (!data || data.length < 1000) break;
  }
  return out;
}
/** Uzun firma adını okunur kısaltır: "ZER MERKEZİ HİZ.TİC A.Ş (OPET X PETROL)" → "X Petrol". */
export function kisaAd(bayi: string | null): string {
  const t = (bayi ?? "").trim();
  const ic = t.match(/^(?:ZER MERKEZİ|OPET PETROLCÜLÜK)[^(]*\(\s*(?:OPET\s+)?(.+?)\)?\s*$/i);
  return baslik(ic ? ic[1] : t);
}

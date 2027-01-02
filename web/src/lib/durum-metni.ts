// Satış ekranının saf hesapları: iş şu an nerede, bayiye gidecek yazı ve WhatsApp bağlantısı.
import { gunAdi, gunAy } from "./plan-ortak.ts";

export type DurumIs = {
  asama: string; no: string; bayi: string; teslim: string | null; hazir: number; toplam: number;
  /** Üretimde en çok beklediği bölüm. */
  bolum: string | null;
  survey: string | null; surveyDurum: string | null; sevk: string | null; randevu: string | null; ekip: string; kargo: string | null; hakedis: string | null;
};
const gun = (g: string) => `${gunAy(g)} ${gunAdi(g)}`;

/** Listede "Nerede" sütunu: tek kısa cümle. */
export function neredeYazi(x: DurumIs, bugun: string): string {
  const parca = x.toplam ? `${x.hazir} / ${x.toplam} parça hazır` : "";
  switch (x.asama) {
    case "survey": return x.surveyDurum === "planlandi" && x.survey ? `survey ${gunAy(x.survey)}` : "survey günü bekliyor";
    case "onay": return "müşteri onayı bekliyor";
    case "uretim": return [x.bolum ?? "üretimde", parca].filter(Boolean).join(", ");
    case "sevk": return !x.sevk ? (x.teslim === "montajli" ? "sevk günü bekliyor" : "hazır, teslim bekliyor") : x.sevk < bugun ? `sevk günü geçti, ${gunAy(x.sevk)}` : `${gunAy(x.sevk)} sevk${x.ekip ? `, ${x.ekip}` : ""}`;
    case "montaj": return [x.ekip || "ekip atanmadı", x.randevu ? `hedef ${gunAy(x.randevu)}` : "günü yok"].join(", ");
    case "kargo": return x.kargo ? `kargo no ${x.kargo}` : "kargo numarası bekliyor";
    case "hakedis": return x.hakedis === "gonderildi" ? "hakediş gönderildi" : "hakediş hazırlanacak";
    default: return "";
  }
}

/** Bayiye gidecek yazı. Yalnız ileri tarihli günler yazılır; geçmiş gün bayiye söz gibi gitmez. Gönderen gitmeden önce düzeltebilir. */
export function durumMetni(x: DurumIs, bugun: string): string {
  const ileri = (g: string | null) => (g && g >= bugun ? g : null), sevk = ileri(x.sevk), montaj = ileri(x.randevu), survey = ileri(x.survey);
  const L: string[] = [];
  switch (x.asama) {
    case "survey": L.push(survey && x.surveyDurum === "planlandi" ? `Yerinde ölçü için geleceğimiz gün: ${gun(survey)}.` : "Yerinde ölçü için sizinle gün belirlemek istiyoruz. Uygun olduğunuz günü yazar mısınız?"); break;
    case "onay": L.push("Onayınızı bekliyoruz. Onayınızla birlikte üretime başlayacağız."); break;
    case "uretim": L.push("Siparişiniz üretimde."); break;
    case "sevk": L.push("Siparişinizin üretimi tamamlandı, sevke hazırlanıyor."); break;
    case "montaj": L.push("Siparişinizin malzemesi yola çıktı, sırada montajı var."); break;
    case "kargo": L.push(x.kargo ? `Siparişiniz kargoya verildi. Takip numarası: ${x.kargo}.` : "Siparişiniz kargoya hazır. Takip numarasını ayrıca ileteceğiz."); break;
    default: L.push("Siparişiniz tamamlandı.");
  }
  if (["uretim", "sevk"].includes(x.asama) && sevk) L.push(`Planlanan sevk günü: ${gun(sevk)}.`);
  if (["uretim", "sevk", "montaj"].includes(x.asama) && montaj) L.push(`Planlanan montaj günü: ${gun(montaj)}.`);
  return `Merhaba, ${x.bayi} için ${x.no} numaralı siparişiniz hakkında bilgi vermek istedik. ${L.join(" ")} Osmanlı Reklam`;
}

/** "0 (532) 123 45 67" → "905321234567". Cep numarası değilse null: sabit hatta WhatsApp olmaz. */
export function waNo(tel: string | null): string | null {
  const r = (tel ?? "").replace(/\D/g, "").replace(/^(0090|90|0)(?=\d{10}$)/, "");
  return /^5\d{9}$/.test(r) ? `90${r}` : null;
}
/** Numara yoksa WhatsApp kişi seçtirir. */
export const waBag = (tel: string | null, metin: string) => `https://wa.me/${waNo(tel) ?? ""}?text=${encodeURIComponent(metin)}`;

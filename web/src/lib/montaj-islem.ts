"use server";
// Montaj ziyareti: sahada kalem kalem takılan, hasarlı ve gelmeyen adetler yazılır.
import { cevirici, rpcKur, type Sonuc } from "@/lib/islem-ortak";

const cevir = cevirici({
  "Sipariş onaylı değil": "Bu sipariş açık değil; ziyaret yazılamaz.",
  "Ziyaret günü ileri bir tarih olamaz": "Ziyaret günü ileri bir tarih olamaz.",
  "En az bir kalem yaz": "En az bir kalem için adet yaz.",
  "Kalem bu siparişte yok": "Kalemlerden biri bu siparişte yok. Sayfayı yenile.",
  "Adet eksi olamaz": "Adet eksi olamaz.",
}, [[/^Takılan adet sipariş adedini geçiyor: (.+)$/, "Takılan adet sipariş adedini geçiyor. Adetleri kontrol et."]]);
const rpc = rpcKur(cevir);

export type ZiyaretSatir = { kalem: number; takilan: number; hasarli: number; gelmeyen: number };

export async function montajZiyaret(sid: number, gun: string, notu: string, satirlar: ZiyaretSatir[], islem: string): Promise<Sonuc & { tamam?: boolean; yedek?: number }> {
  const dolu = satirlar.filter((s) => s.takilan + s.hasarli + s.gelmeyen > 0);
  if (!dolu.length) return { hata: "En az bir kalem için adet yaz." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) return { hata: "Ziyaret gününü seç." };
  let sonuc: { tamam?: boolean; yedek?: number } = {};
  const r = await rpc("montaj_ziyaret_kaydet", { p_siparis: sid, p_gun: gun, p_not: notu, p_kalemler: dolu }, islem, (d) => {
    sonuc = (d ?? {}) as typeof sonuc;
    return sonuc.yedek ? `Ziyaret yazıldı. ${sonuc.yedek} yedek parça üretime düştü` : sonuc.tamam ? "Ziyaret yazıldı. Bütün kalemler takıldı; iş kapatılabilir" : "Ziyaret yazıldı";
  });
  return { ...r, ...sonuc };
}

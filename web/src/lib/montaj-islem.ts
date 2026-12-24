"use server";
// Montaj ziyareti: sahada kalem kalem takılan, hasarlı ve gelmeyen adetler yazılır.
import { cevirici, rpcKur, type Sonuc } from "@/lib/islem-ortak";

const cevir = cevirici({
  "Sipariş onaylı değil": "Bu sipariş açık değil; ziyaret yazılamaz.",
  "Ziyaret günü ileri bir tarih olamaz": "Ziyaret günü ileri bir tarih olamaz.",
  "En az bir kalem yaz": "En az bir kalem için adet yaz.",
  "Kalem bu siparişte yok": "Kalemlerden biri bu siparişte yok. Sayfayı yenile.",
  "Adet eksi olamaz": "Adet eksi olamaz.",
  "Saatler sırayla olmalı": "Saatler sırayla olmalı: yola çıkış, işe başlama, bitiş, dönüş.",
}, [[/^Takılan adet sipariş adedini geçiyor: (.+)$/, "Takılan adet sipariş adedini geçiyor. Adetleri kontrol et."]]);
const rpc = rpcKur(cevir);

export type ZiyaretSatir = { kalem: number; takilan: number; hasarli: number; gelmeyen: number };
/** İş Özeti için isteğe bağlı bilgiler: araç, kişi sayısı ve saatler (SS:DD). */
export type ZiyaretEk = { arac?: string; kisi?: string; cikis?: string; baslama?: string; bitis?: string; donus?: string; bosSebep?: string };
const SAAT = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function montajZiyaret(sid: number, gun: string, notu: string, satirlar: ZiyaretSatir[], islem: string, ek?: ZiyaretEk): Promise<Sonuc & { tamam?: boolean; yedek?: number }> {
  const dolu = satirlar.filter((s) => s.takilan + s.hasarli + s.gelmeyen > 0);
  // Ekip iş yapamadan döndüyse adet yerine sebep yazılır.
  const bosSebep = (ek?.bosSebep ?? "").trim().slice(0, 120);
  if (!dolu.length && bosSebep.length < 2) return { hata: "En az bir kalem için adet yaz ya da iş yapılamadıysa sebebini seç." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gun)) return { hata: "Ziyaret gününü seç." };
  const e = ek ?? {};
  for (const k of ["cikis", "baslama", "bitis", "donus"] as const) if (e[k] && !SAAT.test(e[k]!)) return { hata: "Saatleri 09:30 biçiminde yaz." };
  if (e.kisi && !(+e.kisi >= 1 && +e.kisi <= 30)) return { hata: "Kişi sayısı 1 ile 30 arasında olmalı." };
  const p_ek = { arac: e.arac && /^\d+$/.test(e.arac) ? e.arac : "", kisi: e.kisi ?? "", cikis: e.cikis ?? "", baslama: e.baslama ?? "", bitis: e.bitis ?? "", donus: e.donus ?? "", bos_sebep: dolu.length ? "" : bosSebep };
  let sonuc: { tamam?: boolean; yedek?: number } = {};
  const r = await rpc("montaj_ziyaret_kaydet", { p_siparis: sid, p_gun: gun, p_not: notu, p_kalemler: dolu, p_ek }, islem, (d) => {
    sonuc = (d ?? {}) as typeof sonuc;
    return sonuc.yedek ? `Ziyaret yazıldı. ${sonuc.yedek} yedek parça üretime düştü` : sonuc.tamam ? "Ziyaret yazıldı. Bütün kalemler takıldı; iş kapatılabilir" : "Ziyaret yazıldı";
  });
  return { ...r, ...sonuc };
}

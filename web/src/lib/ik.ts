// İnsan Kaynakları ve SEÇ-G ekranlarının ortak hesapları. Yalnız okur; yazma ik-islem.ts dosyasındadır.
import { bugunTr } from "./satis.ts";

export type Yer = "fabrika" | "saha" | "ofis";
export type Personel = { id: number; ad: string; gorev: string | null; yer: Yer; bolum_id: number | null; ekip_id: number | null; ise_giris: string | null; cikis: string | null; izin_bakiye: number; izin_bakiye_tarih: string; telefon: string | null; beden: string | null; ayakkabi: string | null; ehliyet: string | null };
export type KisaKisi = Pick<Personel, "id" | "ad" | "gorev" | "yer" | "bolum_id" | "ekip_id">;
export type BelgeTur = { id: number; ad: string; grup: "ozluk" | "secg"; zorunlu: "hepsi" | "saha" | "istege"; sureli: boolean; dosya: boolean; marka: string | null; sira: number; kisa?: string | null; sutun?: "ozluk" | "secg" | "meslek" };
export type Belge = { id: number; personel_id: number; tur_id: number; alindi: string; bitis: string | null; yol: string | null };
export type Izin = { id: number; personel_id: number; tur: string; bas: string; bit: string; gun: number };
export type Mesai = { id: number; personel_id: number; gun: string; saat: number; siparis_id: number | null; durum: "bekliyor" | "onayli" | "red" };
export type Gorev = { id: number; grup: "resmi" | "giris" | "cikis" | "secg" | "plan"; ad: string; konu: string | null; personel_id: number | null; sorumlu: string | null; kanit: string | null; son_gun: string; yapildi_at: string | null; kaynak: string | null };

export const PERSONEL_SUTUN = "id,ad,gorev,yer,bolum_id,ekip_id,ise_giris,cikis,izin_bakiye,izin_bakiye_tarih,telefon,beden,ayakkabi,ehliyet";
export const TUR_SUTUN = "id,ad,grup,zorunlu,sureli,dosya,marka,sira,kisa,sutun";
export const BELGE_SUTUN = "id,personel_id,tur_id,alindi,bitis,yol";
export const GOREV_SUTUN = "id,grup,ad,konu,personel_id,sorumlu,kanit,son_gun,yapildi_at,kaynak";
export const IZIN_AD: Record<string, string> = { yillik: "Yıllık İzin", rapor: "Rapor", mazeret: "Mazeret İzni", ucretsiz: "Ücretsiz İzin" };
export const YER_AD: Record<Yer, string> = { fabrika: "Fabrika", saha: "Montaj", ofis: "Ofis" };
export const MESAI_SINIR = 270;
/** Belgenin bitmesine bu kadar gün kala uyarı başlar. */
export const UYARI_GUN = 60;

export const gunAz = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000);
export const gunEkle = (d: string, n: number) => new Date(Date.parse(d.slice(0, 10)) + n * 86400000).toISOString().slice(0, 10);
export const ggaayyyy = (d: string | null | undefined) => (d ? d.slice(0, 10).split("-").reverse().join(".") : "");
export const sayiYaz = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
export const haftaGunu = (d: string) => (new Date(d.slice(0, 10) + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 = Pazartesi
export const pazartesi = (d: string) => gunEkle(d, -haftaGunu(d));
export const tarihMi = (t: string | undefined): t is string => !!t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) && new Date(t).toISOString().slice(0, 10) === t;
export const ayMi = (t: string | undefined): t is string => !!t && tarihMi(t + "-01");
export const ayEkle = (ay: string, n: number) => { const t = new Date(ay + "-01T00:00:00Z"); t.setUTCMonth(t.getUTCMonth() + n); return t.toISOString().slice(0, 7); };

/** Günü sabit resmi tatiller. Dini bayramların günü her yıl değişir; izin gününe elle yazılır. */
const TATIL = new Set(["01-01", "04-23", "05-01", "05-19", "07-15", "08-30", "10-29"]);
/** Pazartesi–Cuma, sabit tatiller hariç gün sayısı (iki uç dahil). */
export function isGunu(bas: string, bit: string): number {
  let n = 0;
  for (let d = bas; d <= bit; d = gunEkle(d, 1)) if (haftaGunu(d) < 5 && !TATIL.has(d.slice(5))) n++;
  return n;
}

export type BelgeDurum = { tur: BelgeTur; belge: Belge | null; durum: "tamam" | "yakin" | "bitti" | "eksik" | "yok" };
/** Bir kişinin belgeleri: zorunlu ama olmayan "eksik", isteğe bağlı olup olmayan "yok". Süreli belgede bitiş yazılmamışsa da eksik sayılır. */
export function belgeler(p: { id: number; yer: string }, T: BelgeTur[], B: Belge[], bugun = bugunTr()): BelgeDurum[] {
  const benim = new Map(B.filter((b) => b.personel_id === p.id).map((b) => [b.tur_id, b]));
  return T.map((tur) => {
    const belge = benim.get(tur.id) ?? null;
    if (!belge || (tur.sureli && !belge.bitis)) return { tur, belge, durum: tur.zorunlu === "hepsi" || (tur.zorunlu === "saha" && p.yer === "saha") ? "eksik" : "yok" };
    const g = belge.bitis ? gunAz(bugun, belge.bitis) : 9999;
    return { tur, belge, durum: g < 0 ? "bitti" : g <= UYARI_GUN ? "yakin" : "tamam" };
  });
}
/** Listede ve çubukta gösterilen özet: gereken belge sayısı, tamamı ve sorunlular. */
export function belgeOzet(L: BelgeDurum[]) {
  const g = L.filter((x) => x.durum !== "yok");
  const eksik = g.filter((x) => x.durum === "eksik" || x.durum === "bitti").length, yakin = g.filter((x) => x.durum === "yakin").length;
  return { toplam: g.length, tamam: g.length - eksik, eksik, yakin, ton: eksik ? ("late" as const) : yakin ? ("warn" as const) : ("done" as const) };
}
/** Kalan yıllık izin: karttaki bakiyeden, bakiye tarihinden sonra başlayan yıllık izinler düşülür. */
export const kalanIzin = (p: Pick<Personel, "id" | "izin_bakiye" | "izin_bakiye_tarih">, I: Izin[]) =>
  Number(p.izin_bakiye) - I.filter((i) => i.personel_id === p.id && i.tur === "yillik" && i.bas >= p.izin_bakiye_tarih).reduce((t, i) => t + Number(i.gun), 0);
/** Yıllık mesai uyarısı: 200 saatten sonra hardal, 250'den sonra kırmızı. */
export const mesaiTon = (saat: number) => (saat >= 250 ? "late" : saat >= 200 ? "warn" : null);

/** Yarım saat adımlı mesai kutusu. Boş 0 sayılır; okunamazsa null. */
export function saatOku(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (!t) return 0;
  if (!/^\d{1,2}(\.\d)?$/.test(t)) return null;
  const n = +t;
  return n <= 12 && n * 2 === Math.round(n * 2) ? n : null;
}

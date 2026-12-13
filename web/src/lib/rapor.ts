// Raporların ortak dili: rapor türleri, dönem hesabı, süzgeçler ve her raporun ekrana ve Excel'e giden tek biçimi.
// Bir rapor; özet kutuları, en çok iki grafik ve bir döküm tablosundan oluşur. Ekran da Excel de aynı satırlardan beslenir.
import type { Ton } from "@/components/parca";

export const TURLER = [
  ["satis", "Satış"], ["uretim", "Üretim Durumu"], ["kapasite", "Kapasite"], ["sevk", "Sevk"],
  ["parcali", "Parçalı Sevk"], ["montaj", "Montaj"], ["hakedis", "Hakediş"], ["termin", "Termin"],
] as const;
export type Tur = (typeof TURLER)[number][0] | "liste";
export const turOku = (t: string): Tur | null => (t === "liste" || TURLER.some(([k]) => k === t) ? (t as Tur) : null);
/** Dönem süzgeci olmayan raporlar: şu anki durumu gösterirler. */
export const ANLIK: Tur[] = ["uretim", "kapasite", "parcali"];

export const DONEMLER = [["hafta", "Bu Hafta"], ["ay", "Bu Ay"], ["gecenay", "Geçen Ay"], ["3ay", "Son 3 Ay"], ["yil", "Bu Yıl"], ["gecenyil", "Geçen Yıl"], ["tum", "Tümü"]] as const;
export type DonemK = (typeof DONEMLER)[number][0] | "ozel";
export type Suzgec = {
  donem?: string; bas?: string; bit?: string; kat?: string; il?: string; sor?: string; grup?: string;
  asama?: string; gec?: string; kapali?: string; kaynak?: string; sira?: string; yon?: string; sayfa?: string;
};
export type Donem = { k: DonemK; ad: string; bas: string; bit: string; /** Karşılaştırma için bir önceki eş dönem. */ onceki: [string, string] | null };

const gun = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const tarihMi = (t: string | undefined): t is string => !!t && /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t));
export const gunFark = (a: string, b: string) => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000);
/** Zaman damgasının İstanbul'daki günü. */
export const trGun = (t: string) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
export const pazartesi = (d: string) => gun(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const ayBasi = (d: string, kay = 0) => { const t = new Date(d.slice(0, 7) + "-01T00:00:00Z"); t.setUTCMonth(t.getUTCMonth() + kay); return t.toISOString().slice(0, 10); };
const yilKay = (d: string, n: number) => `${+d.slice(0, 4) + n}${d.slice(4)}`;
export const kisaTarih = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
export const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** Süzgeçteki dönemi tarih aralığına çevirir. Verilmezse bu yıl. */
export function donemOku(f: Suzgec, bugun: string): Donem {
  if (tarihMi(f.bas) && tarihMi(f.bit) && f.bas <= f.bit) {
    const n = gunFark(f.bas, f.bit) + 1;
    return { k: "ozel", ad: `${kisaTarih(f.bas)} – ${kisaTarih(f.bit)}`, bas: f.bas, bit: f.bit, onceki: [gun(f.bas, -n), gun(f.bas, -1)] };
  }
  const k = (DONEMLER.some(([x]) => x === f.donem) ? f.donem : "yil") as Exclude<DonemK, "ozel">;
  const ad = DONEMLER.find(([x]) => x === k)![1];
  const pzt = pazartesi(bugun), yb = bugun.slice(0, 4) + "-01-01";
  switch (k) {
    case "hafta": return { k, ad, bas: pzt, bit: gun(pzt, 6), onceki: [gun(pzt, -7), gun(pzt, -1)] };
    case "ay": return { k, ad, bas: ayBasi(bugun), bit: bugun, onceki: [ayBasi(bugun, -1), gun(ayBasi(bugun), -1)] };
    case "gecenay": return { k, ad, bas: ayBasi(bugun, -1), bit: gun(ayBasi(bugun), -1), onceki: [ayBasi(bugun, -2), gun(ayBasi(bugun, -1), -1)] };
    case "3ay": return { k, ad, bas: ayBasi(bugun, -2), bit: bugun, onceki: [ayBasi(bugun, -5), gun(ayBasi(bugun, -2), -1)] };
    case "gecenyil": return { k, ad, bas: yilKay(yb, -1), bit: `${+bugun.slice(0, 4) - 1}-12-31`, onceki: [yilKay(yb, -2), `${+bugun.slice(0, 4) - 2}-12-31`] };
    case "tum": return { k, ad, bas: "2000-01-01", bit: "2999-12-31", onceki: null };
    default: return { k, ad, bas: yb, bit: bugun, onceki: [yilKay(yb, -1), yilKay(bugun, -1)] };
  }
}
export const icinde = (d: string | null | undefined, D: { bas: string; bit: string } | [string, string]) => {
  const [a, b] = Array.isArray(D) ? D : [D.bas, D.bit];
  return !!d && d.slice(0, 10) >= a && d.slice(0, 10) <= b;
};

/** Dönemi grafik için dilimlere böler: 100 günden kısaysa haftalar, değilse aylar. En çok 14 dilim gösterilir. */
export function dilimler(D: Donem, tarihler: string[]): { ad: string; bas: string; bit: string }[] {
  const dolu = tarihler.map((t) => t.slice(0, 10)).sort();
  if (!dolu.length) return [];
  const bas = D.k === "tum" ? dolu[0] : D.bas, bit = D.k === "tum" ? dolu[dolu.length - 1] : D.bit;
  const out: { ad: string; bas: string; bit: string }[] = [];
  if (gunFark(bas, bit) <= 100) {
    for (let p = pazartesi(bas); p <= bit; p = gun(p, 7)) out.push({ ad: `${p.slice(8, 10)} ${AYLAR[+p.slice(5, 7) - 1]}`, bas: p, bit: gun(p, 6) });
  } else {
    for (let a = ayBasi(bas); a <= bit; a = ayBasi(a, 1)) out.push({ ad: AYLAR[+a.slice(5, 7) - 1], bas: a, bit: gun(ayBasi(a, 1), -1) });
  }
  return out.slice(-14);
}

export type HTip = "metin" | "sip" | "sayi" | "para" | "tarih" | "oran" | "durum" | "isi";
/** Hücre değeri. para kuruş cinsinden tam sayıdır; oran "hazır / toplam"; isi doluluk yüzdesi ya da adım sayısıdır. */
export type Hucre = string | number | null | { ton: Ton; ad: string } | { a: number; b: number } | { yuzde: number | null; n: number };
export type Sut = { k: string; ad: string; tip?: HTip; en: string; /** Sıralanamayan sütun. */ sabit?: boolean };
export type Sat = { id: string; href?: string; hrefAd?: string; kat?: string | null; alt?: string; h: Record<string, Hucre> };
export type Ozet = { ad: string; deger: string; birim?: string; alt?: string; ton?: "kirmizi" | "yesil" | "turuncu"; ikon: "satis" | "para" | "saat" | "uyari" | "uretim" | "sevk" | "kutu" | "montaj" | "kisi" | "takvim" | "onay" };
export type Grafik =
  | { tip: "sutun"; ad: string; etiket: string[]; seri: { ad: string; renk: string; v: number[] }[] }
  | { tip: "yatay"; ad: string; yan?: string; satir: { ad: string; v: number; yan?: string; href?: string }[] };
export type Rapor = {
  baslik: string; alt: string; ozet: Ozet[]; grafik: Grafik[]; tabloAd: string; tabloAlt?: string;
  sutunlar: Sut[]; satirlar: Sat[]; toplam?: Record<string, Hucre>; gruplar?: readonly (readonly [string, string])[]; grup?: string;
  uyari?: string; bos: string; /** İlk sıralama: sütun anahtarı ve yön. */ sira?: [string, "artan" | "azalan"];
};

const duz = (v: Hucre): string | number => {
  if (v == null) return "";
  if (typeof v !== "object") return v;
  if ("ad" in v) return v.ad;
  if ("a" in v) return v.b ? v.a / v.b : 0;
  return v.yuzde ?? v.n;
};
/** Döküm satırlarını seçilen sütuna göre sıralar; boş değerler sonda kalır. */
export function siralaSat(L: Sat[], S: Sut[], sira: string | undefined, yon: string | undefined, ilk?: [string, "artan" | "azalan"]): { L: Sat[]; k: string | null; azalan: boolean } {
  const k = S.some((s) => s.k === sira && !s.sabit) ? sira! : ilk?.[0] ?? null;
  if (!k) return { L, k: null, azalan: false };
  const azalan = sira === k ? yon === "azalan" : ilk?.[1] === "azalan";
  const K = [...L].sort((a, b) => {
    const x = duz(a.h[k] ?? null), y = duz(b.h[k] ?? null);
    if (x === "" || y === "") return x === "" ? (y === "" ? 0 : 1) : -1;
    const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "tr", { numeric: true });
    return azalan ? -c : c;
  });
  return { L: K, k, azalan };
}

/** Büyük tutarı kısa yazar: 23.470.000,00 ₺ → 23,47 Mn. Kuruş alır. */
export function kisaPara(kurus: bigint): [string, string] {
  const tl = Number(kurus / 100n);
  if (Math.abs(tl) >= 1_000_000) return [(tl / 1_000_000).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }), "Mn ₺"];
  if (Math.abs(tl) >= 10_000) return [(tl / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 }), "Bin ₺"];
  return [tl.toLocaleString("tr-TR"), "₺"];
}
export const yuzde = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

// Para ve miktar hesabı. Değerler tam sayı olarak tutulur: para kuruş (2 basamak), miktar binde bir (3 basamak).
// Kayan noktayla çarpma ve toplama yapılmaz; 0,1 + 0,2 gibi sapmalar tutarlara giremez.

export type Basamak = 2 | 3;
export const PARA: Basamak = 2;
export const MIKTAR: Basamak = 3;

export type Okuma = { tip: "bos" } | { tip: "sayi"; v: bigint } | { tip: "hata"; neden: string };

const CARPAN: Record<Basamak, bigint> = { 2: 100n, 3: 1000n };
/** Tek satırda en çok 12 hane tam kısım: 999 milyar. Üstü yazım hatasıdır. */
const EN_COK_HANE = 12;

/**
 * Elle yazılmış sayıyı okur. Ondalık ayırıcı virgüldür; nokta yalnız üçerli binlik ayırıcı olarak kabul edilir.
 * "33.5" gibi belirsiz yazımlar tahmin edilmez, hata döner. Fazla ondalık basamak yuvarlanmaz, hata döner.
 */
export function oku(metin: string, basamak: Basamak): Okuma {
  const t = metin.replace(/[\s ₺]|TL$/gi, "");
  if (t === "") return { tip: "bos" };
  if (t.startsWith("-")) return { tip: "hata", neden: "Eksi olamaz" };
  const duz = /^\d+(,\d+)?$/.test(t);
  const binlik = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t);
  if (!duz && !binlik) {
    if (/^\d+\.\d+$/.test(t)) return { tip: "hata", neden: `Ondalık için virgül kullan: ${t.replace(".", ",")}` };
    return { tip: "hata", neden: "Sayı değil" };
  }
  const [tam, kesir = ""] = t.replace(/\./g, "").split(",");
  if (kesir.length > basamak) return { tip: "hata", neden: `En çok ${basamak} ondalık basamak` };
  if (tam.replace(/^0+/, "").length > EN_COK_HANE) return { tip: "hata", neden: "Sayı çok büyük" };
  return { tip: "sayi", v: BigInt(tam) * CARPAN[basamak] + BigInt(kesir.padEnd(basamak, "0")) };
}

/** Veritabanından gelen sayıyı (numeric, JSON'da sayı ya da metin) tam sayıya çevirir. Boşsa null. */
export function sayidan(n: number | string | null | undefined, basamak: Basamak): bigint | null {
  if (n == null || n === "") return null;
  const [tam, kesir = ""] = (typeof n === "number" ? n.toFixed(basamak + 2) : n).split(".");
  const eksi = tam.startsWith("-");
  const v = BigInt(tam.replace("-", "")) * CARPAN[basamak] + BigInt(kesir.slice(0, basamak).padEnd(basamak, "0"));
  // Saklanan değerde fazladan basamak varsa yarım yukarı yuvarlanır.
  const artan = Number(kesir.slice(basamak, basamak + 1) || "0") >= 5 ? 1n : 0n;
  return eksi ? -(v + artan) : v + artan;
}

/** Tam sayıyı noktalı ondalık metne çevirir ("1250.50"); veritabanına ve JSON'a bu biçim gider. */
export function duzMetin(v: bigint, basamak: Basamak): string {
  const m = v < 0n ? -v : v;
  const s = m.toString().padStart(basamak + 1, "0");
  return (v < 0n ? "-" : "") + s.slice(0, -basamak) + "." + s.slice(-basamak);
}
/** JSON'da sayı olarak göndermek için. Değer duzMetin'den üretildiği için yazımı birebir aynıdır. */
export const sayiya = (v: bigint, basamak: Basamak): number => Number(duzMetin(v, basamak));

/** Okumak için yazar: binlik noktalı, ondalık virgüllü. Para her zaman iki basamak gösterir. */
export function yaz(v: bigint, basamak: Basamak, sabit = basamak === PARA): string {
  const [tam, kesir] = duzMetin(v < 0n ? -v : v, basamak).split(".");
  const k = sabit ? kesir : kesir.replace(/0+$/, "");
  return (v < 0n ? "-" : "") + tam.replace(/\B(?=(\d{3})+$)/g, ".") + (k ? "," + k : "");
}
export const paraYaz = (kurus: bigint): string => `${yaz(kurus, PARA)} ₺`;

/** Giriş kutusuna yazılacak biçim: binlik ayırıcı yok. Para iki basamak, miktar gereksiz sıfır olmadan. */
export function kutu(v: bigint | null, basamak: Basamak): string {
  return v == null ? "" : yaz(v, basamak).replace(/\./g, "");
}

/** Miktar (binde) × birim fiyat (kuruş) = tutar (kuruş). Yarım kuruş yukarı yuvarlanır. */
export function tutar(miktar: bigint, fiyat: bigint): bigint {
  return (miktar * fiyat + 500n) / 1000n;
}
export const topla = (L: bigint[]): bigint => L.reduce((a, x) => a + x, 0n);

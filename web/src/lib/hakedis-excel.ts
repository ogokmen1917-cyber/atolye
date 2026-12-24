// Hakedişi müşterinin Excel dosyasıyla karşılaştırır. Saf hesaptır: dosyayı okumaz, ekrana dokunmaz, kaydetmez.
// Kalemler ürün koduyla eşlenir; sonuç ekranda yan yana gösterilir ve kullanıcı onaylarsa hakediş satırlarına uygulanır.
import { MIKTAR, PARA, sayidan, tutar } from "./para.ts";

export type ExcelSatir = { kod: string; ad: string; miktar: bigint; fiyat: bigint | null };
export type MevcutSatir = { anahtar: string; kod: string; ad: string; miktar: bigint | null; fiyat: bigint | null; dahil: boolean };
export type Fark = {
  kod: string; ad: string;
  /** ayni: fark yok · degisti: miktar ya da fiyat farklı · yeni: Excel'de var, hakedişte yok · eksik: hakedişte var, Excel'de yok
   *  · bilinmiyor: Excel'deki kod ürün listesinde yok · elle: aynı kod hakedişte birden çok satırda, elle bakılmalı */
  tur: "ayni" | "degisti" | "yeni" | "eksik" | "bilinmiyor" | "elle";
  anahtar?: string; urunId?: number;
  miktarH: bigint | null; miktarE: bigint | null; fiyatH: bigint | null; fiyatE: bigint | null;
  /** Tutar farkı kuruş olarak: Excel eksi hakediş. Fiyatı bilinmeyen tarafta o taraf sıfır sayılır. */
  tutarFark: bigint;
};

const duz = (v: unknown) => String(v ?? "").toLocaleLowerCase("tr").replace(/\s+/g, " ").trim();
const kodYaz = (v: unknown) => String(v ?? "").trim().replace(/\.0+$/, "");
const BASLIK: [keyof ExcelSatir, RegExp][] = [
  ["kod", /^(ürün |urun |malzeme |stok |sap )?(kod|kodu|no|numarası)$/],
  ["miktar", /^(miktar|adet|metraj|toplam miktar|hakediş miktarı)$/],
  ["fiyat", /^(birim fiyat|birim fiyatı|fiyat|b\. ?fiyat)( ?\(.*\))?$/],
  ["ad", /^(ürün|urun|ürün adı|malzeme|malzeme adı|açıklama|tanım|iş kalemi)$/],
];
/** Excel hücresindeki sayıyı okur: sayı hücresi ya da "1.250,50" gibi Türkçe yazılmış metin. */
function sayi(v: unknown, basamak: 2 | 3): bigint | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? sayidan(v.toFixed(basamak), basamak) : null;
  const m = String(v).replace(/[₺\s]|TL/gi, "");
  const n = m.includes(",") ? m.replace(/\./g, "").replace(",", ".") : m;
  return /^-?\d+(\.\d+)?$/.test(n) ? sayidan(Number(n).toFixed(basamak), basamak) : null;
}

/** Sayfadaki başlık satırını bulur ve kalemleri okur. Aynı kod birden çok satırdaysa miktarları toplanır. */
export function excelOku(tablo: unknown[][]): { satirlar: ExcelSatir[]; hata?: string; fiyatVar: boolean } {
  for (let r = 0; r < Math.min(tablo.length, 25); r++) {
    const row = tablo[r] ?? [];
    const sutun: Partial<Record<keyof ExcelSatir, number>> = {};
    row.forEach((h, i) => { const a = duz(h); for (const [k, re] of BASLIK) if (sutun[k] === undefined && re.test(a)) sutun[k] = i; });
    if (sutun.kod === undefined || sutun.miktar === undefined) continue;
    const M = new Map<string, ExcelSatir>();
    for (const x of tablo.slice(r + 1)) {
      const kod = kodYaz(x?.[sutun.kod]), miktar = sayi(x?.[sutun.miktar], MIKTAR);
      if (!kod || miktar == null) continue;
      const fiyat = sutun.fiyat === undefined ? null : sayi(x?.[sutun.fiyat], PARA);
      const e = M.get(kod);
      if (e) { e.miktar += miktar; e.fiyat ??= fiyat; } else M.set(kod, { kod, ad: sutun.ad === undefined ? "" : String(x?.[sutun.ad] ?? "").trim(), miktar, fiyat });
    }
    return M.size ? { satirlar: [...M.values()], fiyatVar: sutun.fiyat !== undefined } : { satirlar: [], fiyatVar: false, hata: "Başlık satırı bulundu ama altında kalem yok." };
  }
  return { satirlar: [], fiyatVar: false, hata: "Dosyada 'Kod' ve 'Miktar' başlıklı sütunlar bulunamadı. Başlıklar ilk 25 satırda olmalı." };
}

/** Hakediş satırlarıyla Excel kalemlerini kod üzerinden eşler. Hakedişten çıkarılmış satırlar hakedişte yok sayılır. */
export function karsilastir(mevcut: MevcutSatir[], excel: ExcelSatir[], urunler: { id: number; kod: string; ad: string }[], listeFiyat: Record<number, bigint>): Fark[] {
  const t = (m: bigint | null, f: bigint | null) => (m != null && f != null ? tutar(m, f) : 0n);
  const dahil = mevcut.filter((x) => x.dahil);
  const E = new Map(excel.map((e) => [e.kod, e]));
  const gorulen = new Set<string>();
  const F: Fark[] = [];
  for (const x of dahil) {
    if (gorulen.has(x.kod)) continue;
    gorulen.add(x.kod);
    const ayniKod = dahil.filter((y) => y.kod === x.kod), e = E.get(x.kod);
    if (ayniKod.length > 1) {
      const mH = ayniKod.reduce((a, y) => a + (y.miktar ?? 0n), 0n), tH = ayniKod.reduce((a, y) => a + t(y.miktar, y.fiyat), 0n);
      F.push({ kod: x.kod, ad: x.ad, tur: e && e.miktar === mH && (e.fiyat == null || ayniKod.every((y) => y.fiyat === e.fiyat)) ? "ayni" : "elle", miktarH: mH, miktarE: e?.miktar ?? null, fiyatH: x.fiyat, fiyatE: e?.fiyat ?? null, tutarFark: t(e?.miktar ?? null, e?.fiyat ?? x.fiyat) - tH });
      continue;
    }
    if (!e) { F.push({ kod: x.kod, ad: x.ad, tur: "eksik", anahtar: x.anahtar, miktarH: x.miktar, miktarE: null, fiyatH: x.fiyat, fiyatE: null, tutarFark: -t(x.miktar, x.fiyat) }); continue; }
    const fE = e.fiyat ?? x.fiyat;
    F.push({ kod: x.kod, ad: x.ad, tur: e.miktar === x.miktar && (e.fiyat == null || e.fiyat === x.fiyat) ? "ayni" : "degisti", anahtar: x.anahtar, miktarH: x.miktar, miktarE: e.miktar, fiyatH: x.fiyat, fiyatE: e.fiyat, tutarFark: t(e.miktar, fE) - t(x.miktar, x.fiyat) });
  }
  for (const e of excel) {
    if (gorulen.has(e.kod)) continue;
    const u = urunler.find((y) => y.kod === e.kod);
    const f = e.fiyat ?? (u ? (listeFiyat[u.id] ?? null) : null);
    F.push({ kod: e.kod, ad: u?.ad ?? e.ad, tur: u ? "yeni" : "bilinmiyor", urunId: u?.id, miktarH: null, miktarE: e.miktar, fiyatH: null, fiyatE: f, tutarFark: u ? t(e.miktar, f) : 0n });
  }
  return F;
}

// Sipariş listesinde işin ne olduğunu tek satırda anlatır: kategori, sonra elle yazılmış açıklama ya da ürünlerin kısa adları.
const kat = (k: string | null) => (k ?? "").replace(/^OPET\s+/i, "");
const bicim = (t: string) => t.toLocaleLowerCase("tr").replace(/(^|[\s/&+-])(\S)/g, (_, a: string, b: string) => a + b.toLocaleUpperCase("tr")).replace(/(?<=\s)(Ve|İle|İçin|Üzeri|Önü|İçi)(?=\s|$)/g, (x) => x === "Ve" || x === "İle" || x === "İçin" ? x.toLocaleLowerCase("tr") : x)
  .replace(/(?<![\p{L}])(Wc|Cd|Tv|Mdf|Led|Opet)(?![\p{L}])/gu, (x) => x.toLocaleUpperCase("en")).replace(/(?<=\d\s?)(Cm|Mm|Mt)(?![\p{L}])/gu, (x) => x.toLowerCase());

/** "OPET YENİ Koruma Barıyeri-Ada önü-(malzeme bedeli)" → "Koruma Barıyeri-Ada Önü". Parantez, ölçü ve "dahil/hariç" notları atılır. */
export function urunKisa(ad: string): string {
  const t = ad.replace(/^(OPET|OPTMAR)\s+/i, "").replace(/^(YENİ|ESKİ)\s+(TİP\s+)?/i, "")
    .replace(/\s*-?\s*\([^)]*\)?/g, " ")
    .replace(/[-\s]+(montaj|malzeme)[^,]*(dahil|hariç|bedeli).*$/i, "").replace(/-sadece .*$/i, "")
    .split(/,|\s+[HL]\s?:|\s+\d+\s?mm\b|\s+TEK TARAFLI|\s+2 TARAFLI/i)[0].replace(/[\s.·-]+$/, "").replace(/\s+/g, " ").trim();
  return bicim(t || ad);
}

/** Satırın alt yazısı. Açıklama varsa o; yoksa ilk iki ürün ve kaç kalem daha olduğu. */
export function isOzeti(kategori: string | null, aciklama: string | null, urunler: string[]): string {
  const a = (aciklama ?? "").replace(/\s+/g, " ").trim();
  const adlar = [...new Set(urunler.map(urunKisa))], n = adlar.length - 2;
  return [kat(kategori), a ? bicim(a) : adlar.slice(0, 2).join(", ") + (n > 0 ? ` +${n}` : "")].filter(Boolean).join(" · ");
}

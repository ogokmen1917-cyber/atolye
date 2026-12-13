// Yazılan cümleyi rapora çevirir: "bu ay ankara geciken" → Termin Raporu · Ankara · Bu Ay.
// Yapay zekâ değildir; bilinen kelimeleri (rapor adı, dönem, il, müşteri) arar. Tanımadığı kelimeyi yok sayar.
// Bu dosya başka dosyaya bağlı değildir; test doğrudan çalıştırır. Adlar rapor.ts ile aynı tutulur.
type Tur = "satis" | "uretim" | "kapasite" | "sevk" | "parcali" | "montaj" | "hakedis" | "termin";
const TUR_AD: Record<Tur, string> = { satis: "Satış", uretim: "Üretim Durumu", kapasite: "Kapasite", sevk: "Sevk", parcali: "Parçalı Sevk", montaj: "Montaj", hakedis: "Hakediş", termin: "Termin" };
const DONEM_AD: Record<string, string> = { hafta: "Bu Hafta", ay: "Bu Ay", gecenay: "Geçen Ay", "3ay": "Son 3 Ay", yil: "Bu Yıl", gecenyil: "Geçen Yıl", tum: "Tümü" };

export type SozSonuc = { yol: string; etiket: string; /** Cümlede rapor adı geçti mi; geçmediyse öneri zayıftır. */ guclu: boolean };
/** Küçük harf, Türkçe harfler sadeleşmiş: "Şırnak" → "sirnak". */
export const sade = (t: string) => t.toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a").replace(/[^a-z0-9]+/g, " ").trim();

// Sıra önemlidir: "geciken montaj" Termin raporudur, "parçalı sevk" Sevk değil Parçalı Sevk'tir.
const TUR_SOZ: [Tur, RegExp][] = [
  ["termin", /\b(gecik\w*|gecmis|termin\w*)\b/], ["hakedis", /\b(hakedis\w*|odeme\w*|odenen|fatura\w*|tahsilat\w*)\b/], ["parcali", /\b(parcali|eksik giden|kalan parca\w*)\b/],
  ["kapasite", /\b(kapasite\w*|doluluk|darbogaz|is yuku|yuk)\b/], ["sevk", /\b(sevk\w*|giden\w*|yuklenen)\b/], ["montaj", /\b(montaj\w*|ekip\w*)\b/],
  ["uretim", /\b(uretim\w*|imalat\w*)\b/], ["satis", /\b(satis\w*|ciro|acilan|siparis\w*)\b/],
];
const DONEM_SOZ: [string, RegExp][] = [
  ["hafta", /\bbu hafta\b/], ["gecenay", /\bgecen ay\b/], ["ay", /\bbu ay\b/], ["3ay", /\bson (3|uc) ay\b/], ["gecenyil", /\bgecen (yil|sene)\b/], ["yil", /\bbu (yil|sene)\b/], ["tum", /\b(tumu|hepsi|tum zamanlar)\b/],
];
const AY_SOZ = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
const AY_AD = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export function sozOku(metin: string, iller: string[], kategoriler: string[], bugun: string): SozSonuc | null {
  const t = ` ${sade(metin)} `;
  if (t.trim().length < 3) return null;
  const tur = TUR_SOZ.find(([, r]) => r.test(t))?.[0];
  const p: Record<string, string> = {}, etiket: string[] = [];
  // İl: kayıtlarda "ADANA/SARIÇAM" gibi yazımlar var; ilk kelime il adıdır.
  const il = iller.find((i) => { const a = sade(i).split(" ")[0]; return a.length > 2 && t.includes(` ${a} `); });
  if (il) { p.il = il; etiket.push(il.toLocaleLowerCase("tr").replace(/(^|[\s/,-])\S/g, (c) => c.toLocaleUpperCase("tr"))); }
  const kat = kategoriler.find((k) => sade(k).split(" ").some((w) => w.length > 3 && w !== "opet" && t.includes(` ${w} `))) ?? (/\bopet\b/.test(t) ? kategoriler.find((k) => /opet/i.test(k) && /kurumsal/i.test(k)) : undefined);
  if (kat) { p.kat = kat; etiket.push(kat); }
  const donem = DONEM_SOZ.find(([, r]) => r.test(t))?.[0];
  const ay = AY_SOZ.findIndex((a) => t.includes(` ${a} `));
  if (donem) { p.donem = donem; etiket.push(DONEM_AD[donem]); }
  else if (ay >= 0) {
    const yil = t.match(/\b(20\d\d)\b/)?.[1] ?? bugun.slice(0, 4), a = String(ay + 1).padStart(2, "0");
    p.bas = `${yil}-${a}-01`; p.bit = new Date(Date.UTC(+yil, ay + 1, 0)).toISOString().slice(0, 10);
    etiket.push(`${AY_AD[ay]} ${yil}`);
  }
  if (!tur && !etiket.length) return null;
  const secilen = tur ?? "satis";
  const q = new URLSearchParams(p).toString();
  return { yol: `/rapor/${secilen}${q ? `?${q}` : ""}`, etiket: [`${TUR_AD[secilen]} Raporu`, ...etiket].join(" · "), guclu: !!tur };
}

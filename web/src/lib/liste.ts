// İş listelerinin ortak sıralama ve gruplama kuralları (Satış ve Üretim aynı kuralları kullanır).
import type { Is } from "@/lib/satis";

export const SIRALAR = [["termin", "Termine Göre"], ["gelis", "Geliş Sırasına Göre"], ["hazir", "Hazır Parçaya Göre"]] as const;
export type Sira = (typeof SIRALAR)[number][0];
export const siraOku = (s: string | undefined): Sira => (SIRALAR.some(([k]) => k === s) ? (s as Sira) : "termin");

const oran = (x: Is) => (x.parca_toplam ? (x.parca_hazir ?? 0) / x.parca_toplam : -1);
/**
 * Termin: yakın olan üstte, termini olmayan sonda. Geliş: önce açılan üstte. Hazır: bitmeye en yakın üstte.
 * `termin` verilirse sıralama o tarihe göre yapılır (Üretim, iç üretim terminini kullanır).
 */
export function sirala(L: Is[], sira: Sira, termin: (x: Is) => string | null = (x) => x.termin): Is[] {
  const K = [...L];
  if (sira === "gelis") return K.sort((a, b) => a.siparis_id - b.siparis_id);
  if (sira === "hazir") return K.sort((a, b) => oran(b) - oran(a));
  return K.sort((a, b) => (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999"));
}

/** Kategoriye göre gruplar; en kalabalık kategori üstte. */
export function kategoriyeGore(L: Is[]): [string, Is[]][] {
  const G = new Map<string, Is[]>();
  for (const x of L) G.set(x.kategori ?? "Diğer", [...(G.get(x.kategori ?? "Diğer") ?? []), x]);
  return [...G].sort((a, b) => b[1].length - a[1].length);
}

/** Adres çubuğundaki süzgeçleri korur; boş olanları atar. */
export function adres(yol: string, p: Record<string, string | undefined>): string {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return q ? `${yol}?${q}` : yol;
}

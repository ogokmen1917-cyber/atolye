// Kullanıcı ve hesap yönetimi için ortak tanımlar (sunucu ve istemci).
export const ROLLER: [string, string][] = [
  ["yonetici", "Yönetici"],
  ["satis", "Satış"],
  ["uretim_mudur", "Üretim Müdürü"],
  ["usta", "Usta"],
  ["sevkiyat", "Sevkiyat"],
  ["montaj", "Montaj"],
  ["saha", "Saha (Survey)"],
  ["cizim", "Çizim"],
  ["ik", "İK"],
];
export const ROL_AD: Record<string, string> = Object.fromEntries(ROLLER);
export const YETKILER: [string, string][] = [["secg", "SEÇ-G"], ["fiyat", "Fiyat görür"]];

export type Bekleyen = { auth_id: string; eposta: string; ad: string | null; neden: string | null; kaynak: "istek" | "1.0"; dogrulandi: boolean; olustu: string; son_giris: string | null };
export type Kullanici = { id: number; ad: string; rol: string; yetki: string[]; aktif: boolean; auth_id: string | null; eposta: string | null; son_giris: string | null };

const kucuk = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z ]/g, "").trim();

/** 1.0 hesabının e-postasından (edad@…: ad + soyadın ilk harfi) hesabı olmayan kişiyi tahmin eder. Emin değilse null. */
export function kisiOner(eposta: string, kisiler: { id: number; ad: string }[]): number | null {
  const yerel = kucuk(eposta.split("@")[0] ?? "").replace(/ /g, "");
  if (yerel.length < 3) return null;
  const aday = kisiler.filter((k) => {
    const p = kucuk(k.ad).split(/\s+/).filter(Boolean);
    if (!p.length) return false;
    const ilk = p[0], son = p.length > 1 ? p[p.length - 1] : "";
    return yerel === ilk + (son[0] ?? "") || yerel === ilk + son || yerel === ilk;
  });
  return aday.length === 1 ? aday[0].id : null;
}

/** "Bugün 10:42", "Dün 17:40", "3 gün önce", "12.11.2026". */
export function ne_zaman(iso: string | null, simdi = new Date()): string {
  if (!iso) return "Hiç girmedi";
  const t = new Date(iso);
  const gun = (d: Date) => d.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
  const saat = t.toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
  if (gun(t) === gun(simdi)) return `Bugün ${saat}`;
  const dun = new Date(simdi.getTime() - 864e5);
  if (gun(t) === gun(dun)) return `Dün ${saat}`;
  const fark = Math.floor((simdi.getTime() - t.getTime()) / 864e5);
  return fark < 30 ? `${fark} gün önce` : gun(t);
}

/** Hesap isteğindeki ad, hesabı olmayan bir kişiyle birebir aynıysa onu önerir. */
export function adEsle(ad: string | null, kisiler: { id: number; ad: string }[]): number | null {
  if (!ad) return null;
  const a = kucuk(ad).replace(/\s+/g, " ");
  const L = kisiler.filter((k) => kucuk(k.ad).replace(/\s+/g, " ") === a);
  return L.length === 1 ? L[0].id : null;
}

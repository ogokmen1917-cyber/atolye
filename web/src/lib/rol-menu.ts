// Rol bazlı menü ve açılış ekranı. Yalnız menüyü sadeleştirir; veriyi korumak
// veritabanı kurallarının (RLS) işidir. Fiyat ve hakediş verisini yalnız yönetici
// ve satış okuyabildiği için o ekranlar diğer rollerde hiç gösterilmez.

/** Rolün göreceği menü sekmeleri (tam adres; "/*" ile biten, altındakilerin hepsi). Listede olmayan rol her şeyi görür. */
const EKRANLAR: Record<string, string[]> = {
  satis: ["/ana", "/satis", "/survey", "/kargo", "/hakedis", "/kapali", "/musteri", "/fiyat", "/uretim", "/uretim/plan", "/uretim/masa", "/uretim/rapor", "/sevk/plan", "/sevk", "/montaj", "/takvim", "/urun", "/rapor/*"],
  uretim_mudur: ["/uretim", "/uretim/plan", "/uretim/masa", "/uretim/rapor", "/oku", "/sevk/plan", "/sevk", "/takvim", "/urun", "/depo", "/rapor/uretim", "/rapor/kapasite", "/rapor/sevk", "/rapor/parcali", "/rapor/termin", "/ik/mesai", "/secg/olay"],
  usta: ["/uretim", "/oku", "/ik/mesai", "/secg/olay"],
  sevkiyat: ["/uretim", "/oku", "/sevk/plan", "/sevk", "/depo", "/takvim", "/rapor/sevk", "/rapor/parcali", "/secg/olay"],
  montaj: ["/sevk/plan", "/montaj", "/takvim", "/rapor/montaj", "/ik/mesai", "/secg/olay"],
  saha: ["/survey", "/takvim", "/secg/olay"],
  cizim: ["/satis", "/survey", "/uretim", "/urun", "/takvim"],
  ik: ["/ik", "/ik/personel", "/ik/izin", "/ik/mesai", "/ik/resmi", "/ik/maliyet", "/secg", "/secg/saha", "/secg/olay", "/secg/plan", "/secg/dokuman", "/takvim"],
};

/** Giriş sonrası ve logoya basınca açılan ekran. */
const ACILIS: Record<string, string> = {
  yonetici: "/ana",
  satis: "/ana",
  uretim_mudur: "/uretim",
  usta: "/oku",
  sevkiyat: "/sevk",
  montaj: "/montaj",
  saha: "/survey",
  cizim: "/satis",
  ik: "/ik",
};

export function acilisEkrani(rol: string | null | undefined): string {
  return (rol && ACILIS[rol]) || "/ana";
}

/** Bu rol bu menü sekmesini görür mü? (href sekmenin adresidir.) "secg" yetkisi rolden ayrı verilir ve SEÇ-G ekranlarını açar. */
export function ekranGorur(rol: string | null | undefined, href: string, yetki?: string[] | null): boolean {
  if (yetki?.includes("secg") && (href === "/secg" || href.startsWith("/secg/"))) return true;
  const izin = rol ? EKRANLAR[rol] : undefined;
  if (!izin) return true;
  return izin.some((k) => (k.endsWith("/*") ? href.startsWith(k.slice(0, -1)) : href === k));
}

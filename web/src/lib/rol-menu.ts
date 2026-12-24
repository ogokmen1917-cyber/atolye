// Rol bazlı menü ve açılış ekranı. Yalnız menüyü sadeleştirir; veriyi korumak
// veritabanı kurallarının (RLS) işidir. Fiyat ve hakediş verisini yalnız yönetici
// ve satış okuyabildiği için o ekranlar diğer rollerde hiç gösterilmez.

/** Rolün göreceği menü sekmeleri (tam adres; "/*" ile biten, altındakilerin hepsi). Listede olmayan rol her şeyi görür. */
const EKRANLAR: Record<string, string[]> = {
  satis: ["/ana", "/satis", "/survey", "/saha", "/kargo", "/hakedis", "/kapali", "/musteri", "/fiyat", "/uretim", "/uretim/plan", "/uretim/masa", "/uretim/rapor", "/sevk/plan", "/sevk", "/montaj", "/takvim", "/urun", "/rapor/satis", "/rapor/uretim", "/rapor/kapasite", "/rapor/sevk", "/rapor/parcali", "/rapor/montaj", "/rapor/hakedis", "/rapor/termin", "/ik/olay", "/ik/dokuman", "/rapor/urun-durum"],
  uretim_mudur: ["/uretim", "/uretim/plan", "/uretim/masa", "/makine", "/uretim/rapor", "/oku", "/sevk/plan", "/sevk", "/takvim", "/urun", "/depo", "/rapor/uretim", "/rapor/kapasite", "/rapor/sevk", "/rapor/parcali", "/rapor/termin", "/ik/mesai", "/ik/olay", "/ik/dokuman", "/rapor/urun-durum"],
  usta: ["/uretim", "/makine", "/oku", "/ik/mesai", "/ik/olay", "/ik/dokuman"],
  sevkiyat: ["/uretim", "/oku", "/sevk/plan", "/sevk", "/depo", "/takvim", "/rapor/sevk", "/rapor/parcali", "/ik/olay", "/ik/dokuman", "/rapor/urun-durum"],
  montaj: ["/saha", "/sevk/plan", "/montaj", "/takvim", "/rapor/montaj", "/ik/mesai", "/ik/olay", "/ik/dokuman", "/rapor/urun-durum"],
  saha: ["/survey", "/saha", "/takvim", "/ik/olay", "/ik/dokuman"],
  cizim: ["/satis", "/survey", "/uretim", "/urun", "/takvim", "/ik/olay", "/ik/dokuman"],
  ik: ["/ik", "/ik/personel", "/ik/izin", "/ik/mesai", "/ik/olay", "/ik/dokuman", "/ik/denetim", "/saha", "/makine", "/rapor/iscilik", "/takvim"],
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
const SECG = ["/ik", "/ik/personel", "/ik/olay", "/ik/dokuman", "/ik/denetim", "/saha", "/makine"];
export function ekranGorur(rol: string | null | undefined, href: string, yetki?: string[] | null): boolean {
  if (yetki?.includes("secg") && SECG.includes(href)) return true;
  const izin = rol ? EKRANLAR[rol] : undefined;
  if (!izin) return true;
  return izin.some((k) => (k.endsWith("/*") ? href.startsWith(k.slice(0, -1)) : href === k));
}

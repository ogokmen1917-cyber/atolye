// Rol bazlı menü ve açılış ekranı. Yalnız menüyü sadeleştirir; veriyi korumak
// veritabanı kurallarının (RLS) işidir. Fiyat ve hakediş verisini yalnız yönetici
// ve satış okuyabildiği için o ekranlar diğer rollerde hiç gösterilmez.

/** Rolün göreceği menü sekmeleri (tam adres; "/*" ile biten, altındakilerin hepsi). Listede olmayan rol her şeyi görür. */
const EKRANLAR: Record<string, string[]> = {
  satis: ["/ana", "/satis", "/survey", "/kargo", "/hakedis", "/kapali", "/musteri", "/fiyat", "/uretim", "/uretim/plan", "/uretim/masa", "/uretim/rapor", "/sevk/plan", "/sevk", "/montaj", "/takvim", "/urun", "/rapor/*"],
  uretim_mudur: ["/uretim", "/uretim/plan", "/uretim/masa", "/uretim/rapor", "/oku", "/sevk/plan", "/sevk", "/takvim", "/urun", "/depo", "/rapor/uretim", "/rapor/kapasite", "/rapor/sevk", "/rapor/parcali", "/rapor/termin"],
  usta: ["/uretim", "/oku"],
  sevkiyat: ["/uretim", "/oku", "/sevk/plan", "/sevk", "/depo", "/takvim", "/rapor/sevk", "/rapor/parcali"],
  montaj: ["/sevk/plan", "/montaj", "/takvim", "/rapor/montaj"],
  saha: ["/survey", "/takvim"],
  cizim: ["/satis", "/survey", "/uretim", "/urun", "/takvim"],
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
};

export function acilisEkrani(rol: string | null | undefined): string {
  return (rol && ACILIS[rol]) || "/ana";
}

/** Bu rol bu menü sekmesini görür mü? (href sekmenin adresidir.) */
export function ekranGorur(rol: string | null | undefined, href: string): boolean {
  const izin = rol ? EKRANLAR[rol] : undefined;
  if (!izin) return true;
  return izin.some((k) => (k.endsWith("/*") ? href.startsWith(k.slice(0, -1)) : href === k));
}

// Tema seçiminin cihazdaki anahtarı ve boyamadan önce çalışan betik.
// Ayrı dosyadadır: kök layout (sunucu) betiği, menü düğmesi (istemci) anahtarı okur.
// Varsayılan tema Mimari Beyaz'dır (:root); diğerleri <html> sınıfıyla açılır.
export const TEMA_ANAHTAR = "atolye-tema";
export const TEMALAR = ["beyaz", "yesil", "mavi", "bordo", "koyu", "kontrast"] as const;
export type Tema = (typeof TEMALAR)[number];
export const VARSAYILAN_TEMA: Tema = "beyaz";
/** Varsayılan dışındaki temaların <html> sınıfları. */
export const TEMA_SINIF = TEMALAR.filter((t) => t !== VARSAYILAN_TEMA);
export const TEMA_BETIGI = `try{var t=localStorage.getItem("${TEMA_ANAHTAR}");if(${JSON.stringify(TEMA_SINIF)}.indexOf(t)>=0)document.documentElement.classList.add(t)}catch(e){}`;

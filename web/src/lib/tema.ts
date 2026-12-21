// Tema seçiminin cihazdaki anahtarı ve boyamadan önce çalışan betik.
// Ayrı dosyadadır: kök layout (sunucu) betiği, menü düğmesi (istemci) anahtarı okur.
// Varsayılan tema Bordo'dur (:root); "koyu" ve "kontrast" <html> sınıfıyla açılır.
export const TEMA_ANAHTAR = "atolye-tema";
export const TEMALAR = ["bordo", "koyu", "kontrast"] as const;
export type Tema = (typeof TEMALAR)[number];
export const TEMA_BETIGI = `try{var t=localStorage.getItem("${TEMA_ANAHTAR}");if(t==="koyu"||t==="kontrast")document.documentElement.classList.add(t)}catch(e){}`;

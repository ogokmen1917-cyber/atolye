// Yüksek kontrast seçiminin cihazdaki anahtarı ve boyamadan önce çalışan betik.
// Ayrı dosyadadır: kök layout (sunucu) betiği, menü düğmesi (istemci) anahtarı okur.
export const TEMA_ANAHTAR = "atolye-tema";
export const TEMA_BETIGI = `try{if(localStorage.getItem("${TEMA_ANAHTAR}")==="kontrast")document.documentElement.classList.add("kontrast")}catch(e){}`;

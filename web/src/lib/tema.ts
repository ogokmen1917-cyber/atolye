// Tema seçiminin cihazdaki anahtarı ve boyamadan önce çalışan betik.
// Ayrı dosyadadır: kök layout (sunucu) betiği, menü düğmesi (istemci) anahtarı okur.
// İki tema vardır: Açık (varsayılan, :root) ve Koyu (<html class="koyu">). Eskiden saklanmış başka bir tema adı yok sayılır, Açık açılır.
export const TEMA_ANAHTAR = "atolye-tema";
export const TEMALAR = ["beyaz", "koyu"] as const;
export type Tema = (typeof TEMALAR)[number];
export const VARSAYILAN_TEMA: Tema = "beyaz";
/** Varsayılan dışındaki temaların <html> sınıfları. */
export const TEMA_SINIF = TEMALAR.filter((t) => t !== VARSAYILAN_TEMA);
export const TEMA_BETIGI = `try{var t=localStorage.getItem("${TEMA_ANAHTAR}");if(${JSON.stringify(TEMA_SINIF)}.indexOf(t)>=0)document.documentElement.classList.add(t);var m=localStorage.getItem("atolye-menu");if(m==="dar"||m==="genis")document.documentElement.classList.add("menu-"+m)}catch(e){}`;

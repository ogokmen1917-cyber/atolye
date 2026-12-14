import { SifirlamaKarti } from "../kart";

export const metadata = { title: "Şifremi Unuttum · AtOlye 2.0" };

// E-postadaki bağlantı süresi dolmuşsa ya da başka cihazda açıldıysa buraya gelinir.
export default function GecersizBaglanti() {
  return <SifirlamaKarti uyari="Bağlantı geçersiz ya da süresi dolmuş. Yeni bağlantı iste ve bu cihazda aç." />;
}

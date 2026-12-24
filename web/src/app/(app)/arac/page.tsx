import { Araclar } from "./araclar";

export const metadata = { title: "Dosya Araçları · AtOlye 2.0" };

export default function Sayfa() {
  return (
    <>
      <h1 className="t-sayfa">Dosya Araçları</h1>
      <p className="mt-1 mb-4 t-yan">Dosyalar bu cihazda işlenir, hiçbir yere yüklenmez. Bir siparişin dosyalarını toplu indirmek için sipariş sayfasını kullan.</p>
      <Araclar />
    </>
  );
}

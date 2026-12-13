import Link from "next/link";

/** Kayıt bulunamadığında (silinmiş sipariş, yanlış bağlantı) uygulamanın kendi görünümünde bir açıklama. */
export default function Bulunamadi() {
  return (
    <div className="rounded-2xl bg-yuz p-10 text-center shadow-kabarik">
      <h1 className="t-sayfa">Kayıt Bulunamadı</h1>
      <p className="mt-2 t-yan">Bağlantı eski olabilir ya da kayıt silinmiş olabilir.</p>
      <Link href="/ana" className="mt-5 inline-flex h-10 items-center rounded-[20px] bg-navy px-5 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2">Ana Ekrana Dön</Link>
    </div>
  );
}

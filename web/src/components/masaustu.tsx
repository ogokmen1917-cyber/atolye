// Yoğun ekranlar telefonda da açılır: ortak tablo telefonda karta döner, geniş tablolar kendi içinde yana kayar.
// `telefon` verilirse telefonda ekranın telefona göre kurulmuş hali, bilgisayarda asıl ekran görünür.

export function YalnizMasaustu({ telefon, children }: { ad: string; yerine: { href: string; ad: string }[]; telefon?: React.ReactNode; children: React.ReactNode }) {
  if (!telefon) return <>{children}</>;
  return (
    <>
      <div className="md:hidden">{telefon}</div>
      <div className="max-md:hidden">{children}</div>
    </>
  );
}

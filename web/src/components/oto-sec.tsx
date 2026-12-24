"use client";
// Süzgeç seçimi: değer değişince içinde durduğu formu gönderir; ayrıca Ara düğmesine basmak gerekmez.

export function OtoSec({ name, deger, etiket, sifirla, children, className }: {
  name: string; deger: string; etiket: string; children: React.ReactNode; className?: string;
  /** Bu seçim değişince boşaltılacak alan: il değişince ilçe gibi. */
  sifirla?: string;
}) {
  return (
    <select name={name} defaultValue={deger} aria-label={etiket} className={className}
      onChange={(e) => {
        const f = e.currentTarget.form;
        if (!f) return;
        const d = sifirla ? f.elements.namedItem(sifirla) : null;
        if (d instanceof HTMLSelectElement || d instanceof HTMLInputElement) d.value = "";
        f.requestSubmit();
      }}>
      {children}
    </select>
  );
}

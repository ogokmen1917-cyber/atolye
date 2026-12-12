// Çalıştır: node --test test/para.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { MIKTAR, PARA, duzMetin, kutu, oku, paraYaz, sayidan, sayiya, topla, tutar, yaz } from "../src/lib/para.ts";

const s = (m: string, b: 2 | 3) => { const r = oku(m, b); return r.tip === "sayi" ? r.v : r.tip === "hata" ? r.neden : null; };

test("okuma: virgül ondalık, nokta yalnız binlik", () => {
  assert.equal(s("12,5", PARA), 1250n);
  assert.equal(s("1.250,50", PARA), 125050n);
  assert.equal(s("1250", PARA), 125000n);
  assert.equal(s("1.250", PARA), 125000n);
  assert.equal(s(" 1 250,5 ₺", PARA), 125050n);
  assert.equal(s("0,07", PARA), 7n);
  assert.equal(s("74,5", MIKTAR), 74500n);
  assert.equal(s("", PARA), null);
});
test("okuma: belirsiz ya da hatalı yazım tahmin edilmez", () => {
  assert.equal(s("33.5", PARA), "Ondalık için virgül kullan: 33,5");
  assert.equal(s("12,345", PARA), "En çok 2 ondalık basamak");
  assert.equal(s("1,2345", MIKTAR), "En çok 3 ondalık basamak");
  assert.equal(s("-5", PARA), "Eksi olamaz");
  assert.equal(s("12a", PARA), "Sayı değil");
  assert.equal(s("1.25.0", PARA), "Sayı değil");
  assert.equal(s("1234567890123", PARA), "Sayı çok büyük");
});
test("tutar: kayan nokta sapması yok, yarım kuruş yukarı", () => {
  assert.equal(tutar(480000n, 3350n), 1608000n); // 480 km × 33,50
  assert.equal(tutar(3000n, 10n) , 30n); // 3 × 0,10 = 0,30 (kayan noktada 0,30000000000000004)
  assert.equal(tutar(1005n, 100n), 101n); // 1,005 × 1,00 = 1,005 → 1,01
  assert.equal(tutar(1004n, 100n), 100n);
  assert.equal(tutar(333n, 1000n), 333n); // 0,333 × 10,00 = 3,33
  assert.equal(topla([10n, 20n, 30n].map((k) => k)), 60n);
  assert.equal(topla(Array.from({ length: 10 }, () => 10n)), 100n); // 10 × 0,10 = 1,00
  assert.equal(tutar(999999999999000n, 99999999999999n) > 0n, true); // büyük sayıda taşma yok
});
test("yazma", () => {
  assert.equal(paraYaz(1908000n), "19.080,00 ₺");
  assert.equal(paraYaz(7n), "0,07 ₺");
  assert.equal(yaz(74500n, MIKTAR), "74,5");
  assert.equal(yaz(1234000n, MIKTAR), "1.234");
  assert.equal(kutu(125050n, PARA), "1250,50");
  assert.equal(kutu(70000n, MIKTAR), "70");
  assert.equal(kutu(null, PARA), "");
  assert.equal(duzMetin(125050n, PARA), "1250.50");
  assert.equal(sayiya(1250n, PARA), 12.5);
  assert.equal(sayiya(3357n, PARA), 33.57);
});
test("veritabanından okuma", () => {
  assert.equal(sayidan(33.57, PARA), 3357n);
  assert.equal(sayidan("33.57", PARA), 3357n);
  assert.equal(sayidan(1500, PARA), 150000n);
  assert.equal(sayidan(74.5, MIKTAR), 74500n);
  assert.equal(sayidan(0.1 + 0.2, PARA), 30n);
  assert.equal(sayidan("12.345", PARA), 1235n);
  assert.equal(sayidan(null, PARA), null);
});
test("gidiş dönüş: yazılan değer okununca aynı", () => {
  for (const v of [0n, 1n, 99n, 100n, 125050n, 999999999999n]) {
    const r = oku(kutu(v, PARA), PARA);
    assert.deepEqual(r, { tip: "sayi", v });
    assert.equal(sayidan(duzMetin(v, PARA), PARA), v);
  }
});

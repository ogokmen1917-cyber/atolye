import { test } from "node:test";
import assert from "node:assert";
import { excelOku, karsilastir } from "../src/lib/hakedis-excel.ts";

const TABLO = [
  ["Örnek Müşteri A.Ş. Hakediş Dökümü"], [],
  ["Sıra", "Malzeme Kodu", "Malzeme Adı", "Miktar", "Birim Fiyat"],
  [1, 1001, "Kanopi kaplama", 2, 1500],
  [2, "1002", "Düz alın", "74,5", "12,50"],
  [3, "1004", "Nakliye", 480, 33.5],
  [4, "1004", "Nakliye", 20, 33.5],
  [5, "9999", "Tanımsız", 1, 10],
  ["", "", "TOPLAM", "", ""],
];
test("excelOku başlığı bulur, sayıları okur, aynı kodu toplar", () => {
  const r = excelOku(TABLO);
  assert.strictEqual(r.hata, undefined);
  assert.strictEqual(r.fiyatVar, true);
  assert.deepStrictEqual(r.satirlar.map((x) => [x.kod, x.miktar, x.fiyat]), [["1001", 2000n, 150000n], ["1002", 74500n, 1250n], ["1004", 500000n, 3350n], ["9999", 1000n, 1000n]]);
  assert.match(excelOku([["a", "b"], [1, 2]]).hata ?? "", /Kod/);
});
test("karsilastir farkları artı eksi olarak verir", () => {
  const mevcut = [
    { anahtar: "1", kod: "1001", ad: "Kanopi kaplama", miktar: 3000n, fiyat: 150000n, dahil: true },
    { anahtar: "2", kod: "1002", ad: "Düz alın", miktar: 74500n, fiyat: 1250n, dahil: true },
    { anahtar: "3", kod: "1003", ad: "Hava su panosu", miktar: 1000n, fiyat: 90000n, dahil: true },
    { anahtar: "4", kod: "1005", ad: "Çıkarılmış", miktar: 1000n, fiyat: 100n, dahil: false },
  ];
  const urunler = [{ id: 1, kod: "1001", ad: "Kanopi kaplama" }, { id: 4, kod: "1004", ad: "Nakliye (tek yön)" }];
  const F = karsilastir(mevcut, excelOku(TABLO).satirlar, urunler, { 4: 3000n });
  const tur = Object.fromEntries(F.map((x) => [x.kod, x.tur]));
  assert.deepStrictEqual(tur, { "1001": "degisti", "1002": "ayni", "1003": "eksik", "1004": "yeni", "9999": "bilinmiyor" });
  const k = (kod: string) => F.find((x) => x.kod === kod)!;
  assert.strictEqual(k("1001").tutarFark, -150000n); // 3 → 2 adet, 1.500 ₺
  assert.strictEqual(k("1003").tutarFark, -90000n);
  assert.strictEqual(k("1004").tutarFark, 1675000n); // 500 × 33,50
  assert.strictEqual(k("1004").urunId, 4);
  assert.strictEqual(k("9999").tutarFark, 0n);
});
test("aynı kod hakedişte iki satırdaysa elle bakılır", () => {
  const m = [{ anahtar: "1", kod: "1004", ad: "N", miktar: 100000n, fiyat: 3350n, dahil: true }, { anahtar: "2", kod: "1004", ad: "N", miktar: 100000n, fiyat: 3350n, dahil: true }];
  assert.strictEqual(karsilastir(m, [{ kod: "1004", ad: "", miktar: 500000n, fiyat: 3350n }], [], {})[0].tur, "elle");
  assert.strictEqual(karsilastir(m, [{ kod: "1004", ad: "", miktar: 200000n, fiyat: 3350n }], [], {})[0].tur, "ayni");
});

// Çalıştır: node --test test/ik.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ayEkle, belgeOzet, belgeler, isGunu, kalanIzin, mesaiTon, pazartesi, saatOku, tarihMi, type BelgeTur } from "../src/lib/ik.ts";

const tur = (id: number, zorunlu: BelgeTur["zorunlu"], sureli = false): BelgeTur => ({ id, ad: "T" + id, grup: "secg", zorunlu, sureli, dosya: true, marka: null, sira: id });
const T = [tur(1, "hepsi"), tur(2, "hepsi", true), tur(3, "saha", true), tur(4, "istege", true)];
const b = (tur_id: number, bitis: string | null) => ({ id: tur_id, personel_id: 1, tur_id, alindi: "2026-01-01", bitis, yol: null });

test("belge durumu: fabrikada saha belgesi istenmez, süresi geçen ve bitişi yazılmayan eksik sayılır", () => {
  const f = belgeler({ id: 1, yer: "fabrika" }, T, [b(1, null), b(2, "2027-03-01")], "2027-01-15");
  assert.deepEqual(f.map((x) => x.durum), ["tamam", "yakin", "yok", "yok"]);
  assert.deepEqual(belgeOzet(f), { toplam: 2, tamam: 2, eksik: 0, yakin: 1, ton: "warn" });
  const s = belgeler({ id: 1, yer: "saha" }, T, [b(1, null), b(2, "2027-01-14"), b(3, null)], "2027-01-15");
  assert.deepEqual(s.map((x) => x.durum), ["tamam", "bitti", "eksik", "yok"]);
  assert.equal(belgeOzet(s).eksik, 2);
  assert.equal(belgeler({ id: 1, yer: "saha" }, T, [b(2, "2027-01-15")], "2027-01-15")[1].durum, "yakin");
});

test("iş günü hafta sonunu ve sabit tatili saymaz", () => {
  assert.equal(isGunu("2027-03-08", "2027-03-14"), 5);
  assert.equal(isGunu("2027-04-23", "2027-04-23"), 0);
  assert.equal(isGunu("2027-03-13", "2027-03-14"), 0);
});

test("kalan izin yalnız bakiye tarihinden sonraki yıllık izni düşer", () => {
  const i = (tur: string, bas: string, gun: number) => ({ id: 1, personel_id: 1, tur, bas, bit: bas, gun });
  assert.equal(kalanIzin({ id: 1, izin_bakiye: 14, izin_bakiye_tarih: "2027-01-01" }, [i("yillik", "2026-12-20", 5), i("yillik", "2027-02-01", 3), i("rapor", "2027-02-10", 2)]), 11);
});

test("saat kutusu, mesai uyarısı ve tarih yardımcıları", () => {
  assert.equal(saatOku(""), 0); assert.equal(saatOku("2,5"), 2.5); assert.equal(saatOku("12"), 12);
  for (const x of ["13", "2.3", "-1", "iki"]) assert.equal(saatOku(x), null, x);
  assert.equal(mesaiTon(199), null); assert.equal(mesaiTon(200), "warn"); assert.equal(mesaiTon(250), "late");
  assert.equal(pazartesi("2027-03-14"), "2027-03-08"); assert.equal(ayEkle("2026-12", 1), "2027-01");
  assert.equal(tarihMi("2027-02-30"), false);
});

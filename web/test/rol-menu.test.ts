// Çalıştır: node --test test/rol-menu.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { acilisEkrani, ekranGorur } from "../src/lib/rol-menu.ts";

test("usta fiyat, hakediş ve raporları görmez; QR Oku'da açılır", () => {
  for (const h of ["/fiyat", "/hakedis", "/rapor/satis", "/ana", "/musteri", "/uretim/rapor"]) assert.equal(ekranGorur("usta", h), false, h);
  for (const h of ["/uretim", "/oku"]) assert.equal(ekranGorur("usta", h), true, h);
  assert.equal(acilisEkrani("usta"), "/oku");
});

test("yönetici her şeyi görür, satış fiyatı görür, montaj yalnız kendi raporunu", () => {
  for (const h of ["/fiyat", "/depo", "/rapor/hakedis", "/oku"]) assert.equal(ekranGorur("yonetici", h), true, h);
  assert.equal(ekranGorur("satis", "/fiyat"), true);
  assert.equal(ekranGorur("satis", "/depo"), false);
  assert.equal(ekranGorur("satis", "/rapor/termin"), true);
  assert.equal(ekranGorur("montaj", "/rapor/montaj"), true);
  assert.equal(ekranGorur("montaj", "/rapor/hakedis"), false);
  assert.equal(ekranGorur("uretim_mudur", "/rapor/hakedis"), false);
});

test("İnsan Kaynakları: şefler yalnız mesai, kayıt ve doküman görür; SEÇ-G yetkisi rolden ayrı açılır", () => {
  for (const r of ["usta", "montaj", "uretim_mudur"]) { for (const h of ["/ik/mesai", "/ik/olay", "/ik/dokuman"]) assert.equal(ekranGorur(r, h), true, r + h); for (const h of ["/ik", "/ik/personel", "/ik/denetim", "/rapor/iscilik"]) assert.equal(ekranGorur(r, h), false, r + h); }
  for (const h of ["/ik/personel", "/ik/denetim", "/rapor/iscilik", "/makine"]) assert.equal(ekranGorur("satis", h), false, h);
  assert.equal(ekranGorur("saha", "/ik/personel", ["secg"]), true); assert.equal(ekranGorur("saha", "/ik/izin", ["secg"]), false); assert.equal(ekranGorur("saha", "/ik/personel"), false);
  assert.equal(ekranGorur("ik", "/ik/personel"), true); assert.equal(ekranGorur("ik", "/fiyat"), false); assert.equal(acilisEkrani("ik"), "/ik");
});

test("saha dosyasını satış, montaj ve İK görür; makineyi fabrika görür", () => {
  for (const r of ["satis", "montaj", "saha", "ik", "yonetici"]) assert.equal(ekranGorur(r, "/saha"), true, r);
  for (const r of ["usta", "uretim_mudur", "sevkiyat", "cizim"]) assert.equal(ekranGorur(r, "/saha"), false, r);
  for (const r of ["usta", "uretim_mudur", "ik"]) assert.equal(ekranGorur(r, "/makine"), true, r);
});

test("açılış ekranları rolün işine göre", () => {
  assert.equal(acilisEkrani("yonetici"), "/ana");
  assert.equal(acilisEkrani("montaj"), "/montaj");
  assert.equal(acilisEkrani("sevkiyat"), "/sevk");
  assert.equal(acilisEkrani(undefined), "/ana");
});

test("Sevk ve Montaj Planı: planı yazan ve izleyen roller görür, usta ve saha görmez", () => {
  for (const r of ["yonetici", "sevkiyat", "montaj", "satis", "uretim_mudur"]) assert.equal(ekranGorur(r, "/sevk/plan"), true, r);
  for (const r of ["usta", "saha", "cizim"]) assert.equal(ekranGorur(r, "/sevk/plan"), false, r);
});

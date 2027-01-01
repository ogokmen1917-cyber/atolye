import { test } from "node:test";
import assert from "node:assert/strict";
import { isOzeti, urunKisa } from "../src/lib/is-ozet.ts";

test("ürün adı kısalır, ayırt edici kısım kalır", () => {
  for (const [a, b] of [
    ["OPET YENİ Koruma Barıyeri-Ada önü-(malzeme bedeli)", "Koruma Barıyeri-Ada Önü"],
    ["OPET YENİ Hava-su Panosu-(malzeme ve montaj dahil)", "Hava-Su Panosu"],
    ["OPET YENİ Giriş-Çıkış Panosu-Tek tarafı oklu (Malzeme ve Montaj Dahil)", "Giriş-Çıkış Panosu-Tek Tarafı Oklu"],
    ["ULTRAŞARJ Midi-2 Tip", "Ultraşarj Midi-2 Tip"],
    ["OPET Kanopi Alın Konstrüksiyonu-Montaj dahil", "Kanopi Alın Konstrüksiyonu"],
    ["YENİ VİTRİN ÖNÜ SERGİ STANDI TEK TARAFLI H:100 CM L:150CM TEK TARAFLI, RAFLAR HARİÇ", "Vitrin Önü Sergi Standı"],
    ["OPET Servis bedeli-1 (Bakım ve yeni istasyon monta", "Servis Bedeli-1"],
    ["RAF 130 CM", "Raf 130 cm"],
  ]) assert.equal(urunKisa(a), b);
});
test("açıklama varsa o, yoksa ürünler yazılır", () => {
  assert.equal(isOzeti("OPET Kurumsal Kimlik", "  WC ÇİÇEKLİ KAPI  FOLYO UYGULAMA ", ["RAF 65 CM"]), "Kurumsal Kimlik · WC Çiçekli Kapı Folyo Uygulama");
  assert.equal(isOzeti("OPET Market", null, ["RAF 65 CM", "RAF 65 CM", "VİZON KAPAMA", "CAFE DUVAR KAĞIDI"]), "Market · Raf 65 cm, Vizon Kapama +1");
  assert.equal(isOzeti("Siemens", "", []), "Siemens");
});

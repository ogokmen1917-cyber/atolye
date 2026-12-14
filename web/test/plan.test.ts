// Çalıştır: node --test test/plan.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { hafta, tarihOku, yapistirOku } from "../src/lib/plan-ortak.ts";

test("tarihOku: ekibin yazdığı biçimler ve hatalı günler", () => {
  assert.equal(tarihOku("15.12.2026"), "2026-12-15");
  assert.equal(tarihOku("5/1/27"), "2027-01-05");
  assert.equal(tarihOku("2026-12-15"), "2026-12-15");
  assert.equal(tarihOku(""), null);
  assert.equal(tarihOku("31.02.2026"), undefined);
  assert.equal(tarihOku("yarın"), undefined);
});

test("hafta: pazartesiden pazara, gelecek hafta kayar", () => {
  assert.deepEqual(hafta("2026-12-15"), ["2026-12-14", "2026-12-20"]);
  assert.deepEqual(hafta("2026-12-20"), ["2026-12-14", "2026-12-20"]);
  assert.deepEqual(hafta("2026-12-15", 1), ["2026-12-21", "2026-12-27"]);
});

test("yapistirOku: başlık atlanır, sütunlar ekibin sırasıyla okunur", () => {
  const L = yapistirOku("SIPNO\tBAYİ\tİL/İLÇE\tPROJE TÜRÜ\tDURUM\tAÇIKLAMA\tEKİP\tSEVK TARİHİ\tMONTAJ BAŞLAMA\n"
    + "sip-15807\tÖztürkler\tAydın/Efeler\tMobilya\tPlanlama\tKasa banko\tRafet Esim\t15.12.2026\t16.12.2026\n\n"
    + "SIP-15479\tYavuz\tKocaeli\tMuhtelif\t\t\t\t32.12.2026\t");
  assert.equal(L.length, 2);
  assert.deepEqual({ ...L[0], hata: L[0].hata }, { satir: 2, no: "SIP-15807", proje: "Mobilya", aciklama: "Kasa banko", ekip: "Rafet Esim", sevk: "2026-12-15", randevu: "2026-12-16", hata: undefined });
  assert.match(L[1].hata ?? "", /Sevk tarihi okunamadı/);
});

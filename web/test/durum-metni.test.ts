// Satış hızlı penceresi: bayiye gidecek yazı, nerede yazısı, WhatsApp numarası ve plana alma günleri.
import { test } from "node:test";
import assert from "node:assert/strict";
import { durumMetni, neredeYazi, waBag, waNo, type DurumIs } from "../src/lib/durum-metni.ts";
import { gunSecenek } from "../src/lib/plan-ortak.ts";

const x = (o: Partial<DurumIs>): DurumIs => ({ asama: "sevk", no: "SIP-1", bayi: "Örnek Petrol", teslim: "montajli", hazir: 4, toplam: 4, bolum: null, survey: null, surveyDurum: null, sevk: null, randevu: null, ekip: "", kargo: null, hakedis: null, ...o });
const B = "2027-01-04";

test("geçmiş gün bayiye yazılmaz, ileri gün yazılır", () => {
  const m = durumMetni(x({ sevk: "2026-12-30", randevu: "2027-01-07" }), B);
  assert.ok(!m.includes("sevk günü") && m.includes("Planlanan montaj günü: 7 Ocak Perşembe."), m);
  assert.ok(!/yola çıktı/.test(durumMetni(x({}), B)));
  assert.match(durumMetni(x({ asama: "survey" }), B), /gün belirlemek/);
  assert.match(durumMetni(x({ asama: "kargo", kargo: "123" }), B), /Takip numarası: 123\./);
});
test("nerede yazısı", () => {
  assert.equal(neredeYazi(x({}), B), "sevk günü bekliyor");
  assert.equal(neredeYazi(x({ teslim: "fabrika" }), B), "hazır, teslim bekliyor");
  assert.equal(neredeYazi(x({ sevk: "2027-01-05", ekip: "Ekip 1" }), B), "5 Ocak sevk, Ekip 1");
  assert.equal(neredeYazi(x({ asama: "montaj" }), B), "ekip atanmadı, günü yok");
});
test("WhatsApp numarası: yazılış fark etmez, sabit hat ve eksik numara geçmez", () => {
  for (const t of ["0532 123 45 67", "0 (532) 123 45 67", "+90 532 123 45 67", "5321234567", "00905321234567"]) assert.equal(waNo(t), "905321234567", t);
  for (const t of [null, "", "0312 123 45 67", "0532 123"]) assert.equal(waNo(t), null, String(t));
  assert.equal(waBag(null, "a b"), "https://wa.me/?text=a%20b");
});
test("plana alma günleri Pazar'ı atlar", () => {
  assert.deepEqual(gunSecenek("2027-01-01").map((g) => g.gun), ["2027-01-01", "2027-01-02", "2027-01-04", "2027-01-05"]);
});

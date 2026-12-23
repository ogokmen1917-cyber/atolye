// Çalıştır: node --test test/eys.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALANLAR, SORULAR, asama, ayIleri, markaBul, planGunleri, riskSorulari, sahaBelgeleri, sahaEksikleri, sahaGozleri, sahaYuzde } from "../src/lib/eys.ts";

const dolu = { ...Object.fromEntries(SORULAR.map((s) => [s.k, "hayir"])), ...Object.fromEntries(ALANLAR.map((a) => [a.k, "x"])), yontem: "SEÇ-EÇYB-03" };
const is = { ekip: "Ekip 1", randevu: "2027-03-23" }, uygun = [{ id: 1, ad: "A", gorev: null, eksik: [] }];

test("marka müşteri adından okunur", () => {
  assert.equal(markaBul("OPET PETROLCÜLÜK A.Ş."), "OPET"); assert.equal(markaBul("Petrol Ofisi A.Ş."), "PO"); assert.equal(markaBul("PO Merkez"), "PO");
  assert.equal(markaBul("Depo Pazarlama"), null); assert.equal(markaBul(null), null);
});

test("izinler cevaba göre oluşur, PO dışında EK numarası yazılmaz", () => {
  const c = { ...dolu, yuksek: "evet", elektrik: "evet", platform: "evet" };
  assert.deepEqual(sahaBelgeleri(c, "PO").filter((b) => b.imza).map((b) => b.no), ["SEÇ-F19", "EK-19D", "EK-19H", "EK-7"]);
  assert.ok(sahaBelgeleri(c, "OPET").every((b) => !b.no?.startsWith("EK-")));
  assert.equal(sahaBelgeleri(dolu, "PO").filter((b) => b.imza).length, 2);
  assert.ok(sahaBelgeleri(c, null).some((b) => b.kod === "platform" && b.tur === "ek"));
});

test("form eksikken gönderilmez: boş alan, cevapsız soru, belgesi eksik kişi, yüklenmeyen rapor", () => {
  assert.deepEqual(sahaEksikleri(dolu, is, uygun, []), []);
  assert.equal(sahaEksikleri({ ...dolu, onay_yetkili: " " }, is, uygun, [])[0].ad, "İzin Onay Yetkilisi yazılmadı");
  assert.equal(sahaEksikleri({ ...dolu, kazi: "" }, is, uygun, [])[0].ad, "1 soru cevaplanmadı");
  assert.match(sahaEksikleri(dolu, is, [{ id: 1, ad: "A", gorev: null, eksik: ["Yüksekte Çalışma", "Zone Eğitimi"] }], [])[0].ad, /A: Yüksekte Çalışma ve 1 belge/);
  assert.equal(sahaEksikleri({ ...dolu, platform: "evet" }, is, uygun, []).length, 1); assert.equal(sahaEksikleri({ ...dolu, platform: "evet" }, is, uygun, ["platform"]).length, 0);
  assert.equal(sahaEksikleri(dolu, is, [], []).length, 1); assert.equal(sahaEksikleri({ ...dolu, ekip_elden: "evet" }, is, [], []).length, 0);
  assert.equal(sahaEksikleri(dolu, { ekip: null, randevu: null }, [], []).length, 2);
  assert.equal(sahaYuzde(dolu), 100); assert.equal(sahaYuzde({}), 0);
});

test("risk kartı işe göre soru ekler; gözler imza gelince tamam olur", () => {
  assert.equal(riskSorulari(dolu).length, 5); assert.ok(riskSorulari({ ...dolu, pompa: "evet" }).some((s) => s.includes("Tanker")));
  const d = { durum: "onayli" as const, cevap: dolu, imza: [] };
  assert.equal(sahaGozleri(d, { kisi: 2, eksik: 0 }, [], "PO")[3], "kismi");
  assert.equal(sahaGozleri(d, { kisi: 2, eksik: 0 }, [{ tip: "imza", kod: "f19" }, { tip: "imza", kod: "genel" }], "PO")[3], "tamam");
  assert.equal(sahaGozleri(null, null, [], null)[0], "eksik");
});

test("bakım tekrarı ay sonunda taşmaz, bir kezlik bakım tekrarlanmaz", () => {
  assert.equal(ayIleri("2027-01-31", 1), "2027-02-28"); assert.equal(ayIleri("2027-11-30", 3), "2028-02-29");
  assert.deepEqual(planGunleri({ sonraki: "2027-01-31", tekrar: "ay" }, "2027-02-01", "2027-03-31").map((x) => x.gun), ["2027-02-28", "2027-03-31"]);
  assert.deepEqual(planGunleri({ sonraki: "2027-03-02", tekrar: "hafta" }, "2027-03-01", "2027-03-16").map((x) => [x.gun, x.ilk]), [["2027-03-02", true], ["2027-03-09", false], ["2027-03-16", false]]);
  assert.equal(planGunleri({ sonraki: "2027-03-02", tekrar: "tek" }, "2027-03-01", "2027-12-31").length, 1);
  assert.equal(planGunleri({ sonraki: null, tekrar: "ay" }, "2027-03-01", "2027-12-31").length, 0);
});

test("kayıt aşaması", () => {
  assert.equal(asama({ karar: null, duzeltme: null, kapandi_at: null }), 1); assert.equal(asama({ karar: "duzelt", duzeltme: null, kapandi_at: null }), 2);
  assert.equal(asama({ karar: "duzelt", duzeltme: "x", kapandi_at: null }), 3); assert.equal(asama({ karar: "uygun", duzeltme: null, kapandi_at: "2027-01-01" }), 4);
});

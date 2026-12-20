import { test } from "node:test";
import assert from "node:assert/strict";
import { isGunuEkle, tahminEt, type MasaKart } from "../src/lib/masa.ts";

test("iş günü eklerken Pazar atlanır", () => {
  assert.equal(isGunuEkle("2026-12-19", 1), "2026-12-21"); // Cmt + 1 → Pzt
  assert.equal(isGunuEkle("2026-12-20", 0), "2026-12-21"); // Pazar → Pzt
  assert.equal(isGunuEkle("2026-12-21", 6), "2026-12-28");
});

test("tamamen planlı sipariş en geç plan gününde biter", () => {
  const K: MasaKart[] = [
    { kalem_id: 1, bolum_id: 0, sira: 1, plan_gun: "2026-12-22", siparis_id: 5, termin: "2026-12-23", adet: 4, calisiyor: false },
    { kalem_id: 1, bolum_id: 1, sira: 2, plan_gun: "2026-12-24", siparis_id: 5, termin: "2026-12-23", adet: 4, calisiyor: false },
  ];
  const t = tahminEt(K, new Map([[0, 10], [1, 10]]), "2026-12-21").get(5)!;
  assert.equal(t.tahmini, "2026-12-24"); assert.equal(t.planli, true); assert.equal(t.risk, "riskli");
});

test("plansız iş bölüm kuyruğu ve hızla hesaplanır", () => {
  const K: MasaKart[] = [
    { kalem_id: 1, bolum_id: 0, sira: 1, plan_gun: null, siparis_id: 1, termin: "2026-12-22", adet: 10, calisiyor: false },
    { kalem_id: 2, bolum_id: 0, sira: 1, plan_gun: null, siparis_id: 2, termin: "2026-12-30", adet: 10, calisiyor: false },
    { kalem_id: 2, bolum_id: 1, sira: 2, plan_gun: null, siparis_id: 2, termin: "2026-12-30", adet: 10, calisiyor: false },
  ];
  const T = tahminEt(K, new Map([[0, 10], [1, 5]]), "2026-12-21");
  assert.equal(T.get(1)!.tahmini, "2026-12-22"); // 1 iş günü
  assert.equal(T.get(1)!.risk, "yolunda");
  assert.equal(T.get(2)!.tahmini, "2026-12-24"); // max(2, 2) + 0,5 → 3 iş günü
  assert.deepEqual(T.get(2)!.bolumler, [0, 1]);
});

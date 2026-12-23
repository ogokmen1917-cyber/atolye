import { test } from "node:test";
import assert from "node:assert/strict";
import { isGunuKaydir, yerlestir, cubukTasi, seritle } from "../src/lib/plan-tahta.ts";

test("iş günü kaydırma Pazar'ı atlar", () => {
  assert.equal(isGunuKaydir("2026-12-26", 1), "2026-12-28"); // Cmt → Pzt
  assert.equal(isGunuKaydir("2026-12-28", -1), "2026-12-26");
  assert.equal(isGunuKaydir("2026-12-23", 0), "2026-12-23");
});

test("yerleştirme kapasite ve rota sırasına uyar", () => {
  const K = [
    { kalem_id: 1, bolum_id: 1, sira: 1, plan_gun: null, siparis_id: 9, adet: 5 },
    { kalem_id: 1, bolum_id: 6, sira: 2, plan_gun: null, siparis_id: 9, adet: 5 },
    { kalem_id: 2, bolum_id: 1, sira: 1, plan_gun: "2026-12-28", siparis_id: 8, adet: 2 }, // başka sipariş, yük
  ];
  const L = yerlestir(K, 9, "2026-12-28", (b) => (b === 1 ? 4 : 10));
  assert.deepEqual(L, [
    { kalem: 1, bolum: 1, sira: 1, kaynak: null, hedef: "2026-12-28", adet: 2 },
    { kalem: 1, bolum: 1, sira: 1, kaynak: null, hedef: "2026-12-29", adet: 3 },
    { kalem: 1, bolum: 6, sira: 2, kaynak: null, hedef: "2026-12-29", adet: 5 },
  ]);
});

test("çubuk kaydırma ve havuza alma", () => {
  const K = [{ kalem_id: 1, bolum_id: 1, sira: 1, plan_gun: "2026-12-26", siparis_id: 9, adet: 3 }];
  assert.equal(cubukTasi(K, 1)[0].hedef, "2026-12-28");
  assert.equal(cubukTasi(K, null)[0].hedef, null);
  assert.equal(cubukTasi(K, 0).length, 0);
});

test("şeritler çakışmaz", () => {
  assert.deepEqual(seritle([[0, 2], [1, 3], [3, 4], [5, 5]]), [0, 1, 0, 0]);
});

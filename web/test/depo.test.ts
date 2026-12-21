import { test } from "node:test";
import assert from "node:assert";
import { durumu } from "../src/lib/depo.ts";
test("depo durumu", () => {
  assert.strictEqual(durumu(3, 0, 10).ad, "Kritik");
  assert.strictEqual(durumu(6, 6, 10).ad, "Üretimle yetişiyor");
  assert.strictEqual(durumu(12, 0, 10).ad, "Azalıyor");
  assert.strictEqual(durumu(28, 0, 10).ad, "Yeterli");
  assert.strictEqual(durumu(5, 0, null).ad, "Takipte değil");
});

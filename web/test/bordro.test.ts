import { test } from "node:test";
import assert from "node:assert";
import { bruttenNete, nettenBrute, bordroToplam } from "../src/lib/bordro.ts";

const yakin = (a: number, b: number, pay = 0.02) => assert.ok(Math.abs(a - b) <= pay, `${a} ≠ ${b}`);

test("asgari ücret: brüt 33.030 → net 28.075,50, vergi yok, her ay aynı", () => {
  const a = bruttenNete(2026, 33030)!;
  for (const m of a) {
    yakin(m.net, 28075.5);
    yakin(m.gelirVergisi, 0);
    yakin(m.damgaVergisi, 0);
    yakin(m.sgk, 4624.2);
    yakin(m.issizlik, 330.3);
  }
  yakin(a[0].isverenMaliyet, 40874.63);
});

test("asgari ücret neti → brüt 33.030", () => {
  for (const m of nettenBrute(2026, 28075.5)!) yakin(m.brut, 33030);
});

test("brüt 50.000 Ocak: matrah 42.500, vergi 6.375 − 4.211,33; damga (50.000 − 33.030) × 0,00759", () => {
  const o = bruttenNete(2026, 50000)![0];
  yakin(o.gelirVergisi, 2163.68);
  yakin(o.damgaVergisi, 128.8);
  yakin(o.net, 50000 - 7500 - 2163.68 - 128.8);
});

test("ilk dilimde net → brüt kapalı formülle aynı: (net − 4.462,03) / 0,71491", () => {
  const o = nettenBrute(2026, 40000)![0];
  yakin(o.brut, (40000 - 4462.03) / 0.71491, 0.5);
});

test("nettenBrute ile bruttenNete birbirinin tersi", () => {
  for (const net of [30000, 45000, 80000, 150000, 260000]) {
    const a = nettenBrute(2026, net)!;
    let kum = 0;
    for (let i = 0; i < 12; i++) {
      yakin(a[i].brut - a[i].sgk - a[i].issizlik - a[i].gelirVergisi - a[i].damgaVergisi, net, 0.05);
      kum += a[i].brut;
    }
    yakin(bordroToplam(a).brut, kum, 0.1);
    yakin(bordroToplam(a).net, net * 12, 0.1);
    assert.ok(a[11].brut > a[0].brut, "dilim yükselince brüt artmalı");
  }
});

test("SGK tavanı: tavanın üstünde prim sabit kalır", () => {
  const o = bruttenNete(2026, 400000)![0];
  yakin(o.sgk, 297270 * 0.14);
  yakin(o.issizlik, 297270 * 0.01);
});

test("parametresi olmayan yıl için hesap yapılmaz", () => {
  assert.strictEqual(nettenBrute(2031, 50000), null);
  assert.strictEqual(bruttenNete(2026, 0), null);
});

test("2027 asgari ücret: brüt 42.966 → net 36.521,10; tavan asgari ücretin 9 katı", () => {
  for (const m of bruttenNete(2027, 42966)!) { yakin(m.net, 36521.1); yakin(m.gelirVergisi, 0); }
  yakin(bruttenNete(2027, 500000)![0].sgk, 386694 * 0.14);
  assert.equal(42966 * 9, 386694);
});

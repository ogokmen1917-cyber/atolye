// Haftalık Masa: yönetici karar ekler, gündemden karar yazar, durum değiştirir; satış salt okur. Plan'da stoktan karşılama.
// Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email: 'a@b.c' } })).toString('base64');
async function sayfa(b, rol, gen = 1440) {
  await fetch(`http://localhost:9999/__rol?rol=${rol}&kisi=1`);
  const ctx = await b.newContext({ viewport: { width: gen, height: 950 } });
  await ctx.addCookies([{ name: 'duz', value: '1', domain: 'localhost', path: '/' }, { name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); p.kon = [];
  p.on('pageerror', (e) => p.kon.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') p.kon.push(m.text()); });
  p.on('dialog', (d) => d.accept());
  return p;
}
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  let p = await sayfa(b, 'yonetici');
  await p.goto('http://localhost:3111/uretim/masa', { waitUntil: 'networkidle' });
  const kr = p.locator('#kararlar');
  assert.match(await kr.innerText(), /Ahşap tezgahlarına cumartesi mesaisi[\s\S]*Gecikti/);
  await p.getByRole('button', { name: 'Karar Yaz' }).first().click();
  await p.waitForTimeout(500);
  const v = await p.locator('#karar-metin').inputValue();
  assert.ok(v.length > 5, 'gündemden karar kutusu dolmalı');
  await p.locator('#karar-metin').fill(v + 'müşteriyi ara');
  await p.locator('#karar-sorumlu').fill('Şeyma');
  await p.getByRole('button', { name: 'Karar Ekle' }).click();
  await p.waitForTimeout(1500);
  assert.match(await kr.innerText(), /müşteriyi ara[\s\S]*Şeyma/);
  await kr.locator('select').first().selectOption('yapildi');
  await p.waitForTimeout(1500);
  assert.match(await kr.innerText(), /Yapıldı/);
  await p.screenshot({ path: '/tmp/tara/masa_karar.jpg', type: 'jpeg', quality: 70, fullPage: true });
  assert.deepStrictEqual(p.kon, []);
  // Stoktan karşılama (plan)
  await p.goto('http://localhost:3111/uretim/plan', { waitUntil: 'networkidle' });
  assert.ok(await p.locator('aside li').filter({ hasText: 'depoda 2' }).count() >= 1);
  await p.locator('aside li').filter({ hasText: 'SIP-15493' }).locator('button').first().click();
  await p.getByRole('dialog').getByRole('button', { name: /Stoktan Karşıla \(2\)/ }).click();
  await p.waitForTimeout(1500);
  const kalan = await p.locator('aside li').filter({ hasText: 'SIP-15493' }).first().innerText();
  assert.match(kalan, /8\s*adım/);
  assert.deepStrictEqual(p.kon, []);
  await p.context().close();
  // Satış: görür ama yazamaz
  p = await sayfa(b, 'satis', 390);
  await p.goto('http://localhost:3111/uretim/masa', { waitUntil: 'networkidle' });
  assert.strictEqual(await p.getByRole('button', { name: 'Karar Ekle' }).count(), 0);
  assert.strictEqual(await p.getByRole('button', { name: 'Karar Yaz' }).count(), 0);
  const tasma = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  assert.strictEqual(tasma, false, 'telefonda yatay taşma olmamalı');
  await p.screenshot({ path: '/tmp/tara/masa_telefon.jpg', type: 'jpeg', quality: 70, fullPage: true });
  assert.deepStrictEqual(p.kon, []);
  console.log('GEÇTİ: haftalık masa, kararlar, stoktan karşılama, satış salt okur, telefon');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

// Depo: ürün stoğu, kritik takip, takibe alma, stok girişi, kritikten stok işi, hareketler. Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email: 'a@b.c' } })).toString('base64');
  await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  await ctx.addCookies([{ name: 'duz', value: '1', domain: 'localhost', path: '/' }, { name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); const kon = [];
  p.on('pageerror', (e) => kon.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') kon.push(m.text()); });
  await p.goto('http://localhost:3111/depo', { waitUntil: 'networkidle' });
  const ana = p.getByRole('main');
  assert.match(await ana.innerText(), /Kritik Stok/);
  const panel = p.getByRole('region', { name: 'Kritik takip' });
  const pt = await panel.innerText();
  assert.ok(pt.indexOf('FİYAT PANOSU') < pt.indexOf('İNCE GONDOL'), 'kritik üstte olmalı: ' + pt);
  assert.match(pt, /Üretimle yetişiyor/);
  await p.screenshot({ path: '/tmp/tara/depo_ilk.jpg', type: 'jpeg', quality: 70, fullPage: true });
  // Takibe al
  await p.getByRole('button', { name: 'OP0003 kritik takibe al' }).click();
  await p.getByRole('dialog').getByLabel('En Az Adet').fill('5');
  await p.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
  await p.waitForTimeout(1500);
  assert.match(await panel.innerText(), /SERGİ STANDI 3/);
  // Stok girişi
  await p.getByRole('button', { name: 'KK0101 stok girişi' }).click();
  await p.getByRole('dialog').getByLabel('Gelen Adet').fill('10');
  await p.getByRole('dialog').getByRole('button', { name: 'Kaydet' }).click();
  await p.waitForTimeout(1500);
  const satir = p.getByRole('region', { name: 'Ürün stoğu' }).getByRole('listitem').filter({ hasText: 'KK0101' });
  assert.match(await satir.innerText(), /Yeterli/);
  // Kritikten stok işi (OP0003: 3 < 5 kritik → 2 adet)
  await panel.getByRole('button', { name: /2 adet stok işi/ }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Stok İşini Aç' }).click();
  await p.waitForTimeout(1200);
  // Süzgeç
  await p.getByRole('button', { name: /^Kritik/ }).click();
  assert.strictEqual(await p.getByRole('region', { name: 'Ürün stoğu' }).getByRole('listitem').count(), 1);
  // Hareketler
  await p.getByRole('link', { name: /Hareketler/ }).click(); await p.waitForURL(/g=hareket/); await p.waitForTimeout(1500); await p.screenshot({ path: '/tmp/tara/depo_hareket.jpg', type: 'jpeg', quality: 70 });
  assert.match(await ana.innerText(), /Ürün stoğu/);
  // Telefon
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto('http://localhost:3111/depo', { waitUntil: 'networkidle' });
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(sw <= 392, 'telefonda taşma: ' + sw);
  await p.screenshot({ path: '/tmp/tara/depo_tel.jpg', type: 'jpeg', quality: 70, fullPage: true });
  assert.deepStrictEqual(kon, []);
  console.log('GEÇTİ: depo');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

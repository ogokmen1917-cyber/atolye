// Müşteriler: istasyon listesi aktarma ve Yeni Kayıt'ta aranabilir istasyon seçimi. Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const DOSYA = process.env.DOSYA || require('path').join(__dirname, 'istasyon-ornek.xlsx');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email: 'a@b.c' } })).toString('base64');
  await fetch('http://localhost:9999/__rol?rol=satis&kisi=1');
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  await ctx.addCookies([{ name: 'duz', value: '1', domain: 'localhost', path: '/' }, { name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); const kon = [];
  p.on('pageerror', (e) => kon.push(String(e)));
  await p.goto('http://localhost:3111/musteri', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'İstasyon Listesi Aktar' }).click();
  await p.getByLabel('İstasyon listesi dosyası').setInputFiles(DOSYA);
  await p.waitForTimeout(2500);
  const d = p.getByRole('dialog');
  assert.match(await d.innerText(), /5 istasyon okundu · Opet 2 · Sunpet 2 · Tey 1/);
  assert.match(await d.innerText(), /YAYLA ÖRNEK PETROL/);
  await p.screenshot({ path: '/tmp/ist/aktar.jpg', type: 'jpeg', quality: 80 });
  await d.getByRole('button', { name: /5 İstasyonu Aktar/ }).click();
  await p.waitForTimeout(2500);
  assert.match(await p.locator('[data-sonner-toast]').first().innerText(), /yeni istasyon eklendi/);
  // Yeni Kayıt: UHK koduyla ara
  await p.goto('http://localhost:3111/yeni', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: 'Opet Petrolcülük A.Ş.' }).click();
  await p.locator('#ist').fill('8100000001');
  await p.waitForTimeout(300);
  assert.match(await p.getByRole('listbox').innerText(), /YAYLA ÖRNEK/i);
  await p.keyboard.press('Enter');
  await p.waitForTimeout(300);
  assert.equal(await p.inputValue('#il'), 'BOLU');
  assert.equal(await p.inputValue('#ilce'), 'YENİÇAĞA');
  assert.deepStrictEqual(kon, []);
  console.log('GEÇTİ: istasyon listesi aktarma, UHK ile arama');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

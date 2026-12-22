// İnsan Kaynakları ve SEÇ-G: ekranlar açılır, taşma ve hata yok; mesai yazılır ve onaylanır; roller yalnız kendi ekranını görür; KVKK kilidi.
// Sahte sunucu (9999) ve uygulama (3111) açık olmalı. RESIM=klasör verilirse ekran görüntüsü alır.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated', email: 'x@x' } })).toString('base64');
const KOK = 'http://localhost:3111', hata = [];
async function sayfa(b, rol, gen = 1240, ek = '') {
  await fetch(`http://localhost:9999/__rol?rol=${rol}&kisi=1${ek}`);
  const ctx = await b.newContext({ viewport: { width: gen, height: gen < 500 ? 844 : 780 }, deviceScaleFactor: 1.5 });
  await ctx.addCookies([{ name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => hata.push(rol + ' ' + p.url() + ' ' + e)); p.on('console', (m) => { if (m.type() === 'error') hata.push(rol + ' ' + p.url() + ' ' + m.text()); });
  return p;
}
const YOL = { bugun: '/ik', personel: '/ik/personel?s=2', dosya: '/ik/personel/2', izin: '/ik/izin?s=2', mesai: '/ik/mesai', resmi: '/ik/resmi', maliyet: '/ik/maliyet', belge: '/secg', saha: '/secg/saha', olay: '/secg/olay', plan: '/secg/plan', dokuman: '/secg/dokuman' };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const gen of [1240, 390]) {
    const p = await sayfa(b, 'yonetici', gen);
    for (const [k, y] of Object.entries(YOL)) {
      await p.goto(KOK + y, { waitUntil: 'networkidle' });
      assert.equal(new URL(p.url()).pathname, y.split('?')[0]);
      const tasma = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(tasma <= 0, `${k} ${gen}: ${tasma} px yana taşıyor`);
      if (process.env.RESIM) await p.screenshot({ path: `${process.env.RESIM}/${gen}-${k}.png`, fullPage: true });
    }
  }
  // Kalan ekranlarda renk yalnız bu modülde değişir.
  const p = await sayfa(b, 'yonetici');
  await p.goto(KOK + '/ik/mesai', { waitUntil: 'networkidle' });
  const zemin = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--navy').trim());
  assert.equal((await zemin()).toUpperCase(), '#2F2A25');
  // Mesai: geçersiz saat kaydettirmez, geçerli saat gönderilir.
  const kutu = p.locator('table input:not([disabled])').first(), kaydet = p.locator('section button', { hasText: 'Kaydet' });
  await kutu.fill('2,3'); assert.ok(await kaydet.isDisabled());
  await kutu.fill('2,5'); await kaydet.click(); await p.getByText('Mesai kaydedildi').waitFor();
  await p.getByRole('button', { name: 'Onayla' }).first().click(); await p.getByText('Mesai onaylandı').waitFor();
  // Menü düğmesi yalnız kendi ekranında durur; modülden çıkınca bordo tema döner.
  await p.getByRole('link', { name: 'Personel', exact: true }).click(); await p.getByRole('button', { name: 'Yeni Personel' }).waitFor();
  await p.getByRole('link', { name: 'İzin Takvimi' }).click(); await p.getByRole('button', { name: 'İzin Ekle' }).waitFor();
  assert.equal(await p.getByRole('button', { name: 'Yeni Personel' }).count(), 0);
  await p.getByRole('link', { name: 'Depo', exact: true }).click(); await p.waitForURL('**/depo');
  assert.equal((await zemin()).toUpperCase(), '#7A1F33');
  for (const [rol, y, git] of [['usta', '/ik/personel', '/oku'], ['usta', '/ik/mesai', null], ['montaj', '/ik/maliyet', '/montaj'], ['satis', '/ik', '/ana'], ['satis', '/secg/dokuman', '/ana'], ['uretim_mudur', '/secg', '/uretim'], ['montaj', '/secg/olay', null], ['ik', '/ik/personel', null], ['ik', '/ik/maliyet', null]]) {
    const q = await sayfa(b, rol); await q.goto(KOK + y, { waitUntil: 'networkidle' });
    assert.equal(new URL(q.url()).pathname, git ?? y, `${rol} ${y}`);
    if (rol === 'ik' && y.endsWith('maliyet')) assert.match(await q.locator('main').innerText(), /Tutarları Yalnız Yönetici Görür/);
    await q.context().close();
  }
  const k = await sayfa(b, 'yonetici', 1240, '&bos=1');
  for (const [ad, y] of Object.entries(YOL)) { if (ad === 'dosya') continue; await k.goto(KOK + y, { waitUntil: 'networkidle' }); if (process.env.RESIM) await k.screenshot({ path: `${process.env.RESIM}/bos-${ad}.png` }); }
  await k.goto(KOK + '/ik/personel', { waitUntil: 'networkidle' });
  assert.match(await k.locator('main').innerText(), /KVKK Adımını Bekliyor/); assert.equal(await k.getByRole('button', { name: 'Yeni Personel' }).count(), 0);
  assert.deepEqual(hata, []);
  console.log('ik akışı tamam'); await b.close();
})().catch((e) => { console.error(e, hata.slice(0, 8)); process.exit(1); });

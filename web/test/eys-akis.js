// Saha dosyasının tamamı: temsilci doldurur, gönderir; İK müdürü geri gönderir, sonra onaylar; ekip telefonda risk kartı ve imzalarla başlatıp kapatır.
// Ayrıca makine arızası, bakım bitirme, bakım sürükleme ve kalite kaydı. Sahte sunucu (9999) yeni açılmış olmalı.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated', email: 'x@x' } })).toString('base64');
const KOK = 'http://localhost:3111', hata = [], PNG = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
async function sayfa(b, rol, gen = 1366) {
  await fetch(`http://localhost:9999/__rol?rol=${rol}&kisi=1`);
  const ctx = await b.newContext({ viewport: { width: gen, height: gen < 500 ? 844 : 820 }, deviceScaleFactor: 1.5 });
  await ctx.addCookies([{ name: 'duz', value: '1', domain: 'localhost', path: '/' }, { name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => hata.push(rol + ' ' + p.url() + ' ' + e)); p.on('console', (m) => { if (m.type() === 'error') hata.push(rol + ' ' + p.url() + ' ' + m.text()); });
  return p;
}
const resim = (p, ad) => process.env.RESIM && p.screenshot({ path: `${process.env.RESIM}/akis-${ad}.png`, fullPage: true });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  // 1. Temsilci formu doldurur. Ekipte belgesi dolan kişi varken gönder düğmesi kapalıdır.
  let p = await sayfa(b, 'satis');
  await p.goto(KOK + '/saha/1/form', { waitUntil: 'networkidle' });
  const gonder = p.getByRole('button', { name: 'İK Müdürünün Onayına Gönder' });
  await p.getByLabel('Çalışma Yöntemi').selectOption('SEÇ-EÇYB-03');
  for (const s of ['1,8 metreden', 'Sepetli']) await p.locator('fieldset', { hasText: s }).getByRole('button', { name: 'Evet' }).click();
  for (const s of ['Vinçle', '24 voltun', 'Pompa ya da', 'Kaynak, spiral', 'Kapalı alana', '50 cm', 'Eski malzeme']) await p.locator('fieldset', { hasText: s }).getByRole('button', { name: 'Hayır' }).click();
  for (const [a, v] of [['Toplanma Yeri', 'İstasyon girişi'], ['En Yakın Hastane', 'Devlet Hastanesi'], ['Acil Stop', 'Kasa yanı'], ['İzin Onay Yetkilisi', 'Onay Kişisi']]) await p.getByLabel(a, { exact: true }).fill(v);
  await p.getByText('Kaydedildi').waitFor();
  assert.ok(await gonder.isDisabled()); await p.getByText('Emre Kavcı: OPET Belgesi').waitFor();
  await p.locator('input[type=file]').setInputFiles(PNG); await p.getByText('Platform Raporu Yüklendi').waitFor();
  await resim(p, '1-form');
  await fetch('http://localhost:9999/rest/v1/__belge', { method: 'POST' });
  await p.reload({ waitUntil: 'networkidle' });
  assert.equal(await p.getByLabel('Toplanma Yeri').inputValue(), 'İstasyon girişi'); // otomatik kayıt tuttu
  assert.ok(await gonder.isEnabled()); await gonder.click(); await p.waitForURL('**/saha/1');
  await p.getByText('Onay bekliyor').first().waitFor(); assert.equal(await p.getByRole('button', { name: 'Onayla' }).count(), 0); await p.context().close();
  // 2. Onaysız ekip telefonda ilerleyemez.
  p = await sayfa(b, 'montaj', 390); await p.goto(KOK + '/saha/1/telefon', { waitUntil: 'networkidle' }); await p.getByText('Ekip Sahaya Çıkamaz').waitFor(); await p.context().close();
  // 3. İK müdürü önce geri gönderir; temsilci yeniden gönderir; İK onaylar.
  p = await sayfa(b, 'ik'); await p.goto(KOK + '/saha/1', { waitUntil: 'networkidle' }); await resim(p, '2-onay');
  await p.getByRole('button', { name: 'Geri Gönder' }).click(); await p.getByLabel('Neyi Düzeltsin').fill('Hastane adresi eksik'); await p.locator('[role=dialog]').getByRole('button', { name: 'Geri Gönder' }).click(); await p.getByText('Form temsilciye geri gönderildi').waitFor(); await p.context().close();
  p = await sayfa(b, 'satis'); await p.goto(KOK + '/saha/1/form', { waitUntil: 'networkidle' }); await p.getByText('Hastane adresi eksik').waitFor(); await p.getByRole('button', { name: 'İK Müdürünün Onayına Gönder' }).click(); await p.waitForURL('**/saha/1'); await p.context().close();
  p = await sayfa(b, 'ik'); await p.goto(KOK + '/saha/1', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Onayla' }).click(); await p.getByText('Onaylandı. Ekip sahaya çıkabilir').waitFor();
  await p.goto(KOK + '/saha/1/yazdir', { waitUntil: 'networkidle' }); assert.equal(await p.locator('article').count(), 5); await resim(p, '3-yazdir'); if (process.env.RESIM) await p.pdf({ path: `${process.env.RESIM}/kagit.pdf`, format: 'A4', margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } }); await p.context().close();
  // 4. Ekip telefonda: Hayır varken başlamaz; hepsi Evet ve üç imzalı kâğıtla başlar.
  p = await sayfa(b, 'montaj', 390); await p.goto(KOK + '/saha/1/telefon', { waitUntil: 'networkidle' });
  const basla = p.getByRole('button', { name: 'İşi Başlat' }); assert.ok(await basla.isDisabled());
  const S = p.locator('section', { hasText: 'Anlık Risk Kartı' }).locator('li'), n = await S.count(); assert.equal(n, 6);
  for (let i = 0; i < n; i++) await S.nth(i).getByRole('button').nth(i === 1 ? 1 : 0).click();
  await p.getByText('İş Başlamaz').waitFor(); await resim(p, '4-risk'); await p.getByRole('button', { name: 'Kartı Kaydet' }).click(); await p.getByText('Kart kaydedildi. İş başlamaz').waitFor(); assert.ok(await basla.isDisabled());
  await S.nth(1).getByRole('button').nth(0).click(); await p.getByRole('button', { name: 'Kartı Kaydet' }).click(); await p.getByText('Risk kartı tamam').waitFor(); assert.ok(await basla.isDisabled());
  for (const ad of ['Proje Başlangıç Formu', 'Genel Çalışma İzni', 'Yüksekte Çalışma Formu']) { const li = p.locator('li', { hasText: ad }); await li.locator('input[type=file]').setInputFiles(PNG); await li.getByRole('button', { name: ad }).filter({ hasText: 'Yeniden' }).waitFor(); }
  await resim(p, '5-imza'); await basla.click(); await p.getByText('İş Devam Ediyor').waitFor();
  await p.getByRole('button', { name: 'Teslim ve Kapanış' }).click(); await p.getByLabel('Teslim Alan Kişi').fill('Yetkili Kişi'); await p.locator('[role=dialog]').getByRole('button', { name: 'İşi Kapat' }).click(); await p.getByText('Kazasız Bitti mi gerekli').waitFor(); // hazır "Evet" yok
  for (const a of ['Kazasız Bitti mi', 'Alan Temizlendi, Atıklar Alındı mı', 'Bütün İzinler Kapatıldı mı', 'Müşteriden Şikâyet Gelmedi mi']) await p.getByLabel(a).selectOption('evet');
  await p.locator('[role=dialog]').getByRole('button', { name: 'İşi Kapat' }).click(); await p.getByRole('heading', { name: 'İş Kapandı' }).waitFor(); await p.context().close();
  // 5. Usta koruyucusu bozuk makineyi bildirir: makine durdu demese de kart Arızalı olur.
  p = await sayfa(b, 'usta', 390); await p.goto(KOK + '/makine/2', { waitUntil: 'networkidle' }); assert.equal(await p.getByRole('button', { name: 'Bakım Ekle' }).count(), 0);
  await p.getByRole('button', { name: 'Arıza Bildir' }).click(); await p.getByLabel('Makine Durdu mu').selectOption('hayir'); await p.getByLabel('Ne Tür Arıza').selectOption('koruma'); await p.locator('[role=dialog]').getByRole('button', { name: 'Bildir' }).click(); await p.getByText('Makine çalıştırılmayacak').waitFor(); await p.getByText('Arızalı', { exact: true }).waitFor(); await resim(p, '6-usta'); await p.context().close();
  // 6. Üretim müdürü bakımı bitirir, takvimde sürükler, üretim planında görür; kalite kaydına karar verir.
  p = await sayfa(b, 'uretim_mudur'); await p.goto(KOK + '/makine?s=5', { waitUntil: 'networkidle' }); await p.getByRole('button', { name: 'Bitir' }).click(); await p.locator('[role=dialog]').getByRole('button', { name: 'Kaydet' }).click(); await p.getByText('Bakım kaydedildi').waitFor();
  await p.goto(KOK + '/uretim/plan', { waitUntil: 'networkidle' }); /* bakım yarına yazılı; plan tahtasında Pazar sütunu yok */ if (new Date(Date.now() + 27 * 36e5).getUTCDay() !== 0) await p.getByTitle('CNC router: Filtre değişimi').first().waitFor(); await resim(p, '7-plan');
  await p.goto(KOK + '/makine?t=takvim', { waitUntil: 'networkidle' }); await resim(p, '8-takvim'); const k = p.locator('[draggable=true]').first(), hucre = k.locator('xpath=ancestor::tr/td').nth(4); await k.dragTo(hucre); await p.locator('[data-sonner-toast]').first().waitFor();
  await p.goto(KOK + '/ik/olay', { waitUntil: 'networkidle' }); await p.getByRole('link', { name: /U-003/ }).first().click({ position: { x: 20, y: 20 } }); await p.getByRole('button', { name: 'Yeniden Üret' }).click(); await p.getByText('Karar kaydedildi').waitFor();
  await p.getByRole('button', { name: 'Kayıt Aç' }).click(); await p.getByLabel('Ne Oldu').selectOption('kontrol'); await p.getByLabel('Anlat').fill('İlk parça ölçüsü'); await p.locator('[role=dialog]').getByRole('button', { name: 'Kaydet' }).click(); await p.getByText('Kayıt açıldı').waitFor();
  assert.deepEqual(hata, []); console.log('eys akışı tamam'); await b.close();
})().catch((e) => { console.error(e, hata.slice(0, 8)); process.exit(1); });

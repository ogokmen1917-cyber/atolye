// Ayarlar > Kullanıcılar ve giriş ekranındaki Hesap İste. Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert = require('assert');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const GORSEL = process.env.GORSEL || '/tmp/ayar';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ses = Buffer.from(JSON.stringify({ access_token: 'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x', refresh_token: 'r', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email: 'a@b.c' } })).toString('base64');
  await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([{ name: 'duz', value: '1', domain: 'localhost', path: '/' }, { name: 'sb-localhost-auth-token', value: 'base64-' + ses, domain: 'localhost', path: '/' }]);
  const p = await ctx.newPage(); const kon = [];
  p.on('pageerror', (e) => kon.push(String(e)));

  // Ana ekranda onay kartı: yalnız e-postası doğrulanmış istek sayılır.
  await p.goto('http://localhost:3111/ana', { waitUntil: 'networkidle' });
  assert.match(await p.getByRole('link', { name: /hesap onay bekliyor/ }).innerText(), /1 hesap onay bekliyor/);
  await p.getByRole('link', { name: /hesap onay bekliyor/ }).click();
  await p.waitForURL('**/ayarlar');
  await p.waitForLoadState('networkidle');
  const istek = p.getByRole('region', { name: 'Onay Bekleyen Hesaplar' });
  assert.match(await istek.innerText(), /Ayşe Demir/);
  assert.match(await istek.innerText(), /E-posta doğrulanmadı/);
  // 1.0 hesabı e-postadan kişiye eşleşir.
  const eski = p.getByRole('region', { name: "1.0 Hesabı Olup 2.0'a Bağlanmamış" });
  assert.equal(await eski.getByLabel('derya@ornek.com: hangi kişi').inputValue(), '2');
  await p.screenshot({ path: `${GORSEL}/ayarlar.jpg`, type: 'jpeg', quality: 82, fullPage: true });

  // Rol seçilmeden Onayla kapalı; doğrulanmamış hesap rol seçilse de onaylanamaz.
  const ayse = istek.getByRole('row').filter({ hasText: 'Ayşe Demir' });
  assert.equal(await ayse.getByRole('button', { name: 'Onayla' }).isDisabled(), true);
  await ayse.getByLabel('Ayşe Demir: rol').selectOption('ik');
  await ayse.getByLabel('Ayşe Demir: SEÇ-G').check();
  const murat = istek.getByRole('row').filter({ hasText: 'Murat Kaya' });
  await murat.getByLabel('Murat Kaya: rol').selectOption('ik');
  assert.equal(await murat.getByRole('button', { name: 'Onayla' }).isDisabled(), true);
  await ayse.getByRole('button', { name: 'Onayla' }).click();
  await p.waitForTimeout(1500);
  assert.match(await p.locator('[data-sonner-toast]').first().innerText(), /Hesap onaylandı/);
  const log = await (await fetch('http://localhost:9999/__log')).json();
  const onay = JSON.parse(log.filter((x) => x.includes('rpc/hesap_onayla')).pop().split(' ').slice(2).join(' '));
  assert.equal(onay.p_rol, 'ik'); assert.deepStrictEqual(onay.p_yetki, ['secg']); assert.equal(onay.p_kisi_id, null); assert.equal(onay.p_ad, 'Ayşe Demir');
  await p.waitForLoadState('networkidle');
  assert.match(await p.getByRole('region', { name: 'Kullanıcılar' }).innerText(), /Ayşe Demir/);

  // 1.0 hesabını önerilen kişiye bağla.
  await eski.getByRole('row').filter({ hasText: 'derya@ornek.com' }).getByRole('button', { name: 'Onayla' }).click();
  await p.waitForTimeout(1500);
  const log2 = await (await fetch('http://localhost:9999/__log')).json();
  const onay2 = JSON.parse(log2.filter((x) => x.includes('rpc/hesap_onayla')).pop().split(' ').slice(2).join(' '));
  assert.equal(onay2.p_kisi_id, 2); assert.equal(onay2.p_rol, 'satis');

  // Rol değiştir, kendini değiştiremez.
  await p.goto('http://localhost:3111/ayarlar', { waitUntil: 'networkidle' });
  const liste = p.getByRole('region', { name: 'Kullanıcılar' });
  assert.match(await liste.getByRole('row').filter({ hasText: '(sen)' }).innerText(), /Kendi rolünü değiştiremezsin/);
  await liste.getByLabel('DERYA: rol').selectOption('montaj');
  await p.waitForTimeout(1500);
  const log3 = await (await fetch('http://localhost:9999/__log')).json();
  assert.match(log3.filter((x) => x.includes('rpc/kullanici_guncelle')).pop(), /"p_rol":"montaj"/);

  // Bu rolle bak: menü İK rolünün gözünden, şerit görünür, çıkınca geri döner.
  await p.goto('http://localhost:3111/ayarlar', { waitUntil: 'networkidle' });
  await p.getByRole('region', { name: 'Kullanıcılar' }).getByRole('row').filter({ hasText: 'Ayşe Demir' }).getByRole('button', { name: 'Bu rolle bak' }).click();
  await p.waitForURL('**/ik');
  await p.waitForLoadState('networkidle');
  assert.match(await p.locator('form', { hasText: 'rolüyle bakıyorsun' }).innerText(), /İK rolüyle bakıyorsun/);
  await p.getByRole('navigation', { name: 'Modüller' }).getByText('İnsan Kaynakları').waitFor();  // menü rol değişince adları yeniden ölçer
  const moduller = await p.getByRole('navigation', { name: 'Modüller' }).innerText();
  assert.doesNotMatch(moduller, /Depo|Sevkiyat|Ayarlar/); assert.match(moduller, /İnsan Kaynakları/);
  await p.getByRole('button', { name: 'Önizlemeden Çık' }).click();
  await p.waitForURL('**/ayarlar');
  assert.match(await p.getByRole('navigation', { name: 'Modüller' }).innerText(), /Ayarlar/);

  // Giriş ekranı: Hesap İste (oturumsuz).
  const ctx2 = await b.newContext({ viewport: { width: 420, height: 900 } });
  const g = await ctx2.newPage();
  g.on('pageerror', (e) => kon.push(String(e)));
  await g.goto('http://localhost:3111/giris?sekme=iste', { waitUntil: 'networkidle' });
  await g.getByLabel('Ad Soyad').fill('Ali');
  await g.getByLabel('E-posta').fill('ali.v@ornek.com');
  await g.locator('#password').fill('cokgizli123');
  await g.getByRole('button', { name: 'Hesap İste' }).click();
  await g.waitForTimeout(800);
  assert.match(await g.locator('p[role=alert]').innerText(), /Adını ve soyadını yaz/);
  await g.getByLabel('Ad Soyad').fill('Ali Veli');
  await g.getByLabel(/Ne için/).fill('Montaj takibi');
  await g.getByRole('button', { name: 'Hesap İste' }).click();
  await g.waitForTimeout(1500);
  assert.match(await g.locator('main [role=status]').innerText(), /E-postanı Kontrol Et|E-POSTANI KONTROL ET/);
  const kayit = await (await fetch('http://localhost:9999/__kayit')).json();
  assert.equal(kayit.email, 'ali.v@ornek.com'); assert.equal(kayit.data.atolye2_istek, true); assert.equal(kayit.data.ad, 'Ali Veli'); assert.equal(kayit.data.neden, 'Montaj takibi');
  await g.goto('http://localhost:3111/giris?sekme=iste', { waitUntil: 'networkidle' });
  await g.screenshot({ path: `${GORSEL}/hesap-iste.jpg`, type: 'jpeg', quality: 82 });
  await g.goto('http://localhost:3111/giris?dogrulama=tamam', { waitUntil: 'networkidle' });
  assert.match(await g.locator('main [role=status]').innerText(), /E-postan doğrulandı/);

  assert.deepStrictEqual(kon, []);
  console.log('GEÇTİ: hesap onayı, 1.0 hesabı bağlama, rol değişikliği, rolle bak, Hesap İste');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });

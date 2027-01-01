// Raporlar, komut paleti, QR parça sayfası ve canlı güncelleme: ana akışlar, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');const {execFileSync}=require('child_process');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111',S='http://localhost:9999';const log=async()=>(await (await fetch(S+'/__log')).json());const son=async(re)=>(await log()).filter(x=>re.test(x)).pop();
const p=await ac(1440,900);const gor=(l)=>l.locator('visible=true'); // gezinince önceki sayfa gizli olarak DOM'da kalır; yalnız görünen alınır
const ozet=(ad)=>p.getByRole('group',{name:new RegExp('^'+ad+':')});
// ── Satış raporu: özet, döküm, alta inme, grup, dönem
await p.goto(U+'/rapor',{waitUntil:'networkidle'});await p.waitForURL('**/rapor/satis');await p.getByRole('heading',{name:'Satış Raporu'}).waitFor();await p.goto(U+'/rapor/satis?donem=tum',{waitUntil:'networkidle'}); // sahte veri 2026'da; varsayılan dönem bu yıl
assert.equal(await p.getByRole('navigation',{name:'Raporlar ekranları'}).getByRole('link',{name:'Satış'}).getAttribute('aria-current'),'page');
assert.match(await ozet('Açılan Sipariş').getAttribute('aria-label'),/: \d+$/);
const dk=p.getByRole('table',{name:'Döküm'});assert.match(await dk.innerText(),/OPET Market[\s\S]*Toplam/);assert.match(await dk.innerText(),/Sipariş Tutarı ₺/);
await dk.getByRole('link',{name:'OPET Market siparişleri'}).click();await p.waitForURL(/\/rapor\/liste\?.*kat=OPET\+Market/);
const sl=p.getByRole('table',{name:'Siparişler'});await sl.waitFor();assert.match(await sl.innerText(),/SIP-15826[\s\S]*Kızılay/);
await sl.getByRole('link',{name:/SIP-15826 sipariş sayfası/}).click();await p.waitForURL('**/siparis/1');await p.goBack();
await p.getByRole('link',{name:'Satış Raporu'}).click();await p.waitForURL(/\/rapor\/satis/);
await p.getByRole('navigation',{name:'Döküm grubu'}).getByRole('link',{name:'İl',exact:true}).click();await p.waitForURL(/grup=il/);assert.match(await p.getByRole('table',{name:'Döküm'}).innerText(),/Ankara/);
await p.getByRole('navigation',{name:'Döküm grubu'}).getByRole('link',{name:'Ay',exact:true}).click();await p.waitForURL(/grup=ay/);assert.match(await p.getByRole('table',{name:'Döküm'}).innerText(),/Kas 2026/);
await p.getByRole('navigation',{name:'Dönem'}).getByRole('link',{name:'Geçen Yıl'}).click();await p.waitForURL(/donem=gecenyil/);await p.goto(U+'/rapor/satis?bas=2020-01-01&bit=2020-12-31',{waitUntil:'networkidle'});await p.getByText('Bu dönemde açılan sipariş yok.').waitFor();
// özel tarih aralığı
await p.locator('summary:visible',{hasText:'Tarih'}).click();await gor(p.getByLabel('Başlangıç tarihi')).fill('2026-11-01');await gor(p.getByLabel('Bitiş tarihi')).fill('2026-11-30');await gor(p.getByRole('button',{name:'Uygula'})).click();
await p.waitForURL(/bas=2026-11-01&bit=2026-11-30/);assert.match(await p.locator('main header').innerText(),/01\.11\.2026 – 30\.11\.2026/);assert.match(await ozet('Açılan Sipariş').getAttribute('aria-label'),/: \d+$/);
// ── Termin: gecikenler en çok gecikenden başlar, başlığa tıklayınca sıra döner
await p.goto(U+'/rapor/termin',{waitUntil:'networkidle'});{const L=await (await fetch('http://localhost:9999/rest/v1/satis_liste?select=no,termin,asama')).json();const b=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});const G=L.filter(x=>!['tamam','iptal','hakedis'].includes(x.asama)&&x.termin&&x.termin<b),bek=G.length;globalThis.enAz=G.sort((x,y)=>y.termin.localeCompare(x.termin))[0];assert.match(await ozet('Termini Geçen Açık Sipariş').getAttribute('aria-label'),new RegExp(': '+bek+'$'));}
const tt=p.getByRole('table',{name:'Termini Geçen Açık Siparişler'});assert.match(await tt.getByRole('row').nth(1).innerText(),/SIP-15826[\s\S]*Montaj[\s\S]*\n\d+\n/);
await tt.getByRole('link',{name:'Gecikme Gün'}).click();await p.waitForURL(/sira=gun&yon=artan/);assert.match(await p.getByRole('table',{name:'Termini Geçen Açık Siparişler'}).getByRole('row').nth(1).innerText(),new RegExp(globalThis.enAz.no));
await p.getByRole('region',{name:'Gecikme Hangi Aşamada'}).getByRole('link',{name:/Montaj/}).click();await p.waitForURL(/\/rapor\/liste\?.*asama=montaj.*gec=1/);await p.getByRole('heading',{name:'Sipariş Listesi'}).waitFor();await gor(p.locator("main [role=table] a[href^='/siparis/']")).first().waitFor();assert.equal(await gor(p.locator("main [role=table] a[href^='/siparis/']")).count(),1);
// müşteri süzgeci
await p.goto(U+'/rapor/termin',{waitUntil:'networkidle'});await p.locator('summary:visible',{hasText:'Müşteri'}).click();await gor(p.getByRole('link',{name:'OPET Market',exact:true})).click();await p.waitForURL(/kat=OPET\+Market/);
assert.match(await ozet('Termini Geçen Açık Sipariş').getAttribute('aria-label'),/: \d+$/);
// ── Üretim Durumu, Kapasite, Sevk, Parçalı, Montaj, Hakediş
await p.goto(U+'/rapor/uretim',{waitUntil:'networkidle'});const ut=p.getByRole('table',{name:'Üretimdeki Siparişler'});assert.match(await ut.innerText(),/SIP-15834[\s\S]*Mobilya Kesim Merkezi \+2[\s\S]*9 \/ 14[\s\S]*\d+ Gün Gecikti/);
await ut.getByRole('link',{name:'SIP-15834 iş kartı'}).click();await p.waitForURL('**/uretim/is/3');
await p.goto(U+'/rapor/kapasite',{waitUntil:'networkidle'});assert.match(await p.getByRole('note').innerText(),/işlem süreleri/);assert.match(await p.getByRole('table',{name:'Bölümler'}).innerText(),/Bu Hafta[\s\S]*Sonrası[\s\S]*Metal Kesim Merkezi/);
assert.match(await ozet('Süresi Girilmemiş Adım').getAttribute('aria-label'),/: 5$/);
await p.goto(U+'/rapor/sevk?donem=tum',{waitUntil:'networkidle'});assert.match(await p.getByRole('table',{name:'Sevkler'}).innerText(),/SIP-15826[\s\S]*1 \/ 1[\s\S]*06 ABC 123[\s\S]*Tamamı Gitti/);
await p.goto(U+'/rapor/parcali',{waitUntil:'networkidle'});await p.getByText('Parçalı giden, kalanı bekleyen sipariş yok.').waitFor();
await p.goto(U+'/rapor/montaj?donem=tum',{waitUntil:'networkidle'});assert.match(await p.getByRole('table',{name:'Döküm'}).innerText(),/Ekip 1[\s\S]*Toplam/);
await p.goto(U+'/rapor/hakedis',{waitUntil:'networkidle'});assert.match(await ozet('Hazırlanacak Hakediş').getAttribute('aria-label'),/: \d+$/);assert.match(await p.getByRole('table',{name:'Döküm'}).innerText(),/Ödeme Bekleyen ₺/);
await p.goto(U+'/rapor/yok',{waitUntil:'networkidle'});assert.equal(await p.getByRole('table').count(),0,'tanımsız rapor açılmaz');
// ── Excel: dökümün tamamı gerçek .xlsx olarak iner
await p.goto(U+'/rapor/termin',{waitUntil:'networkidle'});const [inen]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:"Excel'e Aktar"}).click()]);
assert.match(inen.suggestedFilename(),/^Termin Raporu \d{4}-\d{2}-\d{2}\.xlsx$/);const dosya=await inen.path();
const xml=execFileSync('unzip',['-p',dosya,'xl/worksheets/sheet1.xml','xl/sharedStrings.xml']).toString();assert.match(xml,/SIP-15826/);assert.match(xml,/Gecikme Gün/);{const L=await (await fetch('http://localhost:9999/rest/v1/satis_liste?select=termin,asama')).json();const b=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});const n=L.filter(x=>!['tamam','iptal','hakedis'].includes(x.asama)&&x.termin&&x.termin<b).length;assert.equal((xml.match(/<row /g)||[]).length,n+1,'başlık ve geciken satırlar');}
// ── Görünümü kaydet: bu tarayıcıda kalır
await p.goto(U+'/rapor/satis?donem=ay&grup=il',{waitUntil:'networkidle'});await p.locator('summary:visible',{hasText:'Görünümler'}).click();await gor(p.getByLabel('Bu Görünümü Kaydet')).fill('Pazartesi Toplantısı');await gor(p.getByRole('button',{name:'Kaydet'})).click();
await p.getByText('"Pazartesi Toplantısı" kaydedildi').waitFor();await p.goto(U+'/rapor/termin',{waitUntil:'networkidle'});await p.locator('summary:visible',{hasText:'Görünümler'}).click();
await gor(p.getByRole('link',{name:'Pazartesi Toplantısı'})).click();await p.waitForURL(/\/rapor\/satis\?donem=ay&grup=il/);
// ── Fiyat yetkisi olmayan tutar görmez
await fetch(S+'/__rol?rol=usta&kisi=1');await p.goto(U+'/rapor/satis',{waitUntil:'networkidle'});assert.doesNotMatch(await p.getByRole('table',{name:'Döküm'}).innerText(),/₺/);assert.equal(await ozet('Sipariş Tutarı').count(),0);
await p.goto(U+'/rapor/hakedis',{waitUntil:'networkidle'});assert.match(await p.getByRole('note').innerText(),/yetkin yok/);assert.doesNotMatch(await p.getByRole('table',{name:'Döküm'}).innerText(),/₺/);
await fetch(S+'/__rol?rol=yonetici&kisi=1');
// ── Komut paleti: Ctrl K, cümleden rapor, sipariş, ekran
await p.goto(U+'/ana',{waitUntil:'networkidle'});await p.keyboard.press('Control+k');const pl=p.getByRole('dialog',{name:'Komut paleti'});await pl.waitFor();const kutu=pl.getByRole('combobox');
await pl.getByText(/\d+ sipariş$/).waitFor();await kutu.fill('bu ay ankara geciken');assert.match(await pl.getByRole('option').first().innerText(),/Termin Raporu · Ankara · Bu Ay/);
await p.keyboard.press('Enter');await p.waitForURL(/\/rapor\/termin\?il=ANKARA&donem=ay/);assert.equal(await pl.count(),0);
await p.getByRole('link',{name:'Ara ya da komut yaz'}).click();await pl.waitFor();await kutu.fill('15834');assert.match(await pl.getByRole('option').first().innerText(),/Kartal[\s\S]*SIP-15834/);await p.keyboard.press('Enter');await p.waitForURL('**/siparis/3');
await p.keyboard.press('Control+k');await kutu.fill('fiyat');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowUp');assert.match(await pl.getByRole('option',{selected:true}).innerText(),/Satış › Fiyatlar/);await p.keyboard.press('Enter');await p.waitForURL('**/fiyat');
await p.keyboard.press('Control+k');await kutu.fill('zzqq');assert.match(await pl.getByRole('option').last().innerText(),/"zzqq" için bütün kayıtlarda ara/);await p.keyboard.press('Escape');assert.equal(await pl.count(),0);
// ── QR: parça sayfası, tek dokunuşla bitti, tanınmayan kod, etiketler
await p.goto(U+'/oku/00000000-0000-4000-8000-000000000105',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Teşhir Standı'}).waitFor();
assert.match(await p.getByRole('region',{name:'Rota'}).locator('[aria-current=step]').innerText(),/Ahşap Tezgahları/);
await p.getByRole('button',{name:'Ahşap Tezgahları bitti, sonraki bölüme geç'}).click();await p.getByText('1 bildirildi').waitFor();
assert.match(await son(/rpc\/adim_miktar_bildir/),/"p_adim":1051,"p_miktar":1/);
await p.goto(U+'/oku/00000000-0000-4000-8000-000000000101',{waitUntil:'networkidle'});await p.getByText('Hazır · Sevk Bekliyor').first().waitFor();assert.equal(await p.getByRole('button',{name:/bitti/}).count(),0);
await p.goto(U+'/oku/00000000-0000-4000-8000-999999999999',{waitUntil:'networkidle'});await p.getByText('Parça bulunamadı').waitFor();
await p.goto(U+'/oku/abc',{waitUntil:'networkidle'});await p.getByText('Bu kod bir parça etiketi değil').waitFor();
await p.goto(U+'/oku',{waitUntil:'networkidle'});await p.getByLabel(/Etiketteki Kısa Kod/).fill('kod: 00000000-0000-4000-8000-000000000301');await p.getByRole('button',{name:'Aç',exact:true}).click();await p.waitForURL('**/oku/00000000-0000-4000-8000-000000000301');await p.getByRole('heading',{name:'Kasa Bankosu'}).waitFor();
await p.goto(U+'/oku',{waitUntil:'networkidle'});await p.getByLabel(/Etiketteki Kısa Kod/).fill(' p301 ');await p.getByRole('button',{name:'Aç',exact:true}).click();await p.waitForURL('**/oku/00000000-0000-4000-8000-000000000301');await p.getByRole('heading',{name:'Kasa Bankosu'}).waitFor();
await p.goto(U+'/oku',{waitUntil:'networkidle'});await p.getByLabel(/Etiketteki Kısa Kod/).fill('P999999');await p.getByRole('button',{name:'Aç',exact:true}).click();await p.getByRole('alert').filter({hasText:'Bu koda ait parça bulunamadı'}).waitFor();
await p.goto(U+'/uretim/is/3',{waitUntil:'networkidle'});await p.getByRole('link',{name:'QR Etiketleri'}).click();await p.waitForURL('**/uretim/is/3/etiket');
const et=p.getByRole('list',{name:'Etiketler'}).getByRole('listitem');await et.first().waitFor();assert.equal(await et.count(),15);assert.match(await et.first().innerText(),/SIP-15834[\s\S]*SM0101[\s\S]*Parça 1 \/ 6/);assert.equal(await et.first().locator('svg').count(),1);
// ── Canlı güncelleme: başka biri işlem yapınca ekran kendiliğinden yenilenir
await p.goto(U+'/uretim',{waitUntil:'networkidle'});await p.waitForTimeout(600);await fetch(S+'/__olay?ad='+encodeURIComponent('CANLI DENEME PETROL'));
await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await p.getByText('Canlı Deneme Petrol').first().waitFor({timeout:8000});
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/rapor/satis','/rapor/satis?grup=urun','/rapor/uretim','/rapor/kapasite','/rapor/sevk','/rapor/parcali','/rapor/montaj','/rapor/hakedis','/rapor/termin','/rapor/liste?donem=tum','/oku','/oku/00000000-0000-4000-8000-000000000106','/uretim/is/3/etiket'];
const SET=[11,13,15,20];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' masaüstünde taşmamalı');
 await p.screenshot({path:'/tmp/rp'+yol.replace(/\W+/g,'_').slice(0,40)+'.jpg',type:'jpeg',quality:70});}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);await t.screenshot({path:'/tmp/rt'+yol.replace(/\W+/g,'_').slice(0,40)+'.jpg',type:'jpeg',quality:70});await t.context().close()}
// telefonda palet
const t=await ac(390,844);await t.goto(U+'/ana',{waitUntil:'networkidle'});await t.getByRole('navigation',{name:'Hızlı erişim'}).getByRole('link',{name:'Ara',exact:true}).click();await t.getByRole('dialog',{name:'Komut paleti'}).waitFor();assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
console.log('GEÇTİ: raporlar, palet, QR, canlı güncelleme');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,900));process.exit(1)})

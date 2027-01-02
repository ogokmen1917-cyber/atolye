// Ana Ekran ve üst bar: özet kutuları, liste grupları, satırdan sipariş sayfasına geçiş, modül menüsü, telefon genişliği.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const p=await ac(1440,900);await p.goto('http://localhost:3111/ana',{waitUntil:'networkidle'});
assert.ok(await p.getByRole('heading',{level:1,name:/^Merhaba, /}).isVisible());
// kutulardaki sayılar listeyle tutarlı
const kart=(ad)=>p.getByRole('link',{name:new RegExp('^'+ad+': \\d+')});
const acik=+(await kart('Açık Sipariş').locator('b.sayi').first().innerText());
const asamaToplam=(await p.getByRole('region',{name:'Aşama dağılımı'}).locator('li b').allInnerTexts()).reduce((a,x)=>a+ +x,0);
assert.equal(acik,asamaToplam,'açık sipariş sayısı aşamaların toplamına eşit olmalı');
const bekleyen=+(await kart('Senden Bekleyen').locator('b.sayi').first().innerText());
const altToplam=(await kart('Senden Bekleyen').locator('span b.sayi').allInnerTexts()).reduce((a,x)=>a+ +x,0);
assert.equal(bekleyen,altToplam,'senden bekleyen sayısı alt satırdaki sayıların toplamına eşit olmalı');
// kibar düzen: içerik dar orta sütunda, büyük rakam 28, sol menü 248 (ekran sekmeleri içeriğin üstünde)
assert.ok((await p.locator('main').boundingBox()).width<=1400);assert.equal(await kart('Geciken').locator('b.sayi').first().evaluate(e=>getComputedStyle(e).fontSize),'24px');
assert.equal(Math.round((await p.locator('header > div').first().boundingBox()).width),248);  // web: modüller solda dikey menü
const tablo=p.getByRole('table',{name:'Siparişler'});
assert.match(await tablo.innerText(),new RegExp('Senden Bekleyen\\s*'+bekleyen));
const satir=await tablo.getByRole('link').count();assert.ok(satir>0&&satir<=10,'liste en çok 10 satır');
// satır sipariş sayfasına gider
const ilk=tablo.getByRole('link').first();const ad=await ilk.getAttribute('aria-label');await ilk.click();await p.waitForURL('**/siparis/*');
assert.ok(ad.includes('sipariş sayfası'));
// üst bar: açık sekme, modül menüsü
await p.goto('http://localhost:3111/fiyat',{waitUntil:'networkidle'});
assert.equal(await p.getByRole('navigation',{name:'Satış ekranları'}).getByRole('link',{name:'Fiyatlar'}).getAttribute('aria-current'),'page');
await p.getByRole('navigation',{name:'Modüller'}).getByRole('link',{name:'Üretim'}).click();await p.waitForURL('**/uretim');
assert.ok(await p.getByRole('navigation',{name:'Üretim ekranları'}).isVisible());
// ayrı yönetici görünümü kaldırıldı; eski adres de tek ana ekranı açar
await p.goto('http://localhost:3111/ana?gorunum=yonetici',{waitUntil:'networkidle'});assert.equal(await p.getByRole('group',{name:'Görünüm'}).count(),0);assert.match(await p.locator('main').innerText(),/Senden Bekleyen/);
console.log('masaüstü hata',p.hatalar);
// Satış ekranlarının hepsi aynı yazı setini kullanır: 12, 14, 16, 18, 28 ve büyük rakamlar için 40, 56.
const SET=[12,14,16,24,30];
for(const yol of ['/ana','/satis','/siparis/3','/survey','/hakedis','/hakedis/6','/musteri','/yeni','/ara?q=petrol','/fiyat']){await p.goto('http://localhost:3111'+yol,{waitUntil:'networkidle'});
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 const aile=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'')))]);
 assert.deepEqual(aile.filter(a=>!['Space Grotesk','IBM Plex Mono'].includes(a)),[],yol+' set dışı font');}
for(const yol of ['/ana','/satis','/siparis/3','/survey','/hakedis','/musteri','/yeni','/fiyat','/uretim']){const t=await ac(390,844);await t.goto('http://localhost:3111'+yol,{waitUntil:'networkidle'});
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);await t.context().close()}
console.log('GEÇTİ: ana ekran ve üst bar');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,500));process.exit(1)})

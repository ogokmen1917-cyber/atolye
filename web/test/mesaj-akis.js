// Mesajlar: sohbet listesi, okunmamış sayısı, mesaj gönderme, yeni özel mesaj, siparişten sohbet açma, telefon düzeni, Geciken süzgeci.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});const U='http://localhost:3111';
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const p=await ac(1440,900);await p.goto(U+'/mesaj',{waitUntil:'networkidle'});
await p.getByRole('heading',{level:1,name:'Mesajlar'}).waitFor();
// okunmamış bir mesaj var; kanal açılınca sayı kalkar
const derya=p.getByRole('link',{name:/Derya/});assert.ok(await derya.getByLabel('1 okunmamış').isVisible());
await derya.click();await p.getByRole('log').getByText('Kızılay işinin çizimi geldi mi?').waitFor();
await p.getByLabel('Mesaj',{exact:true}).fill('Geldi, yarın üretime veriyorum.');await p.getByRole('button',{name:'Gönder'}).click();
await p.getByRole('log').getByText('Geldi, yarın üretime veriyorum.').waitFor();
assert.equal(await p.getByLabel('Mesaj',{exact:true}).inputValue(),'');
await p.waitForFunction(()=>!document.querySelector('[aria-label="1 okunmamış"]'));
// boş mesaj gönderilmez
assert.ok(await p.getByRole('button',{name:'Gönder'}).isDisabled());
// yeni özel mesaj: kişi seçilir, sohbet açılır
await p.getByRole('link',{name:'Yeni Mesaj'}).click();await p.getByRole('heading',{name:'Kime Yazacaksın'}).waitFor();
await p.getByRole('link',{name:/Kemal Arslan/}).click();await p.waitForURL(/\/mesaj\?k=\d+/);await p.getByText('Henüz mesaj yok. İlk mesajı sen yaz.').waitFor();
// sipariş sayfasından o siparişin sohbeti açılır
await p.goto(U+'/siparis/3',{waitUntil:'networkidle'});await p.getByRole('link',{name:'Mesajlar',exact:true}).last().click();await p.waitForURL(/\/mesaj\?k=\d+/);
await p.getByRole('link',{name:'Siparişi Aç'}).waitFor();
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
// yazı boyları ortak setten
const SET=[12,14,16,24,30];const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
assert.deepEqual(boy.filter(x=>!SET.includes(x)),[],'set dışı yazı boyu');
// Geciken: Ana Ekran kartı süzülmüş listeye gider
await p.goto(U+'/ana',{waitUntil:'networkidle'});const n=+(await p.getByRole('link',{name:/^Geciken: \d+/}).locator('b.sayi').first().innerText());
await p.getByRole('link',{name:/^Geciken: \d+/}).click();await p.waitForURL(/gecik=1/);await p.waitForLoadState('networkidle');
assert.equal(await p.locator('main [role=row] a[aria-label^="SIP-"], main [role=row] a[href^="/siparis/"]').count()>0,true);
await p.getByRole('navigation',{name:'Aşama'}).waitFor();const gc=p.getByRole('link',{name:/Termini geçen/});assert.match(await gc.innerText(),new RegExp('Termini geçen\\s*'+n+'$'),'sayısı kartla aynı');assert.equal(await gc.getAttribute('aria-current'),'true');
// telefon: liste ve sohbet ayrı ekran, taşma yok, dokunma hedefleri en az 40px
const t=await ac(390,800);await t.goto(U+'/mesaj',{waitUntil:'networkidle'});
assert.ok(await t.getByRole('heading',{level:1,name:'Mesajlar'}).isVisible());assert.equal(await t.getByRole('log').count(),0);
await t.getByRole('link',{name:/Derya/}).click();await t.getByRole('log').waitFor();
assert.equal(await t.getByRole('heading',{level:1,name:'Mesajlar'}).isVisible(),false);
assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'telefonda yana taşmamalı');
for(const ad of ['Gönder','Sohbetlere dön']){const k=await t.getByLabel(ad).boundingBox();assert.ok(k.width>=40&&k.height>=40,ad+' dokunma hedefi küçük');}
await t.getByLabel('Sohbetlere dön').click();await t.getByRole('heading',{level:1,name:'Mesajlar'}).waitFor();
console.log('telefon hata',t.hatalar);assert.deepEqual(t.hatalar,[]);
await b.close();console.log('GEÇTİ: mesajlar')})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

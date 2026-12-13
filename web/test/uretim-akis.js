// Üretim: Siparişe Göre (kart yerinde açılır, tek dokunuş, miktar, elle ilerletme, geri alma yetkisi), Bölüme Göre, Usta Ekranı, İş Kartı, Rapor, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111';const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/adim_')).map(x=>JSON.parse(x.slice(x.indexOf('{'))));
const p=await ac(1440,900);await p.goto(U+'/uretim',{waitUntil:'networkidle'});
const nav=p.getByRole('navigation',{name:'Görünüm'});assert.equal(await nav.getByRole('link',{name:'Siparişe Göre'}).getAttribute('aria-current'),'page');
const kart=p.locator('#s3');await kart.waitFor();assert.match(await kart.innerText(),/Gürbüz DTM Cevahir AVM/i);assert.match(await kart.innerText(),/Mobilya Kesim Merkezi\s*4/);assert.match(await kart.innerText(),/9 \/ 14/);
assert.equal(await p.getByRole('table').count(),0,'kart kapalıyken kalemler yüklenmez');
// kart yerinde açılır: adres değişir, sayfa değişmez; hizmet kalemi üretimde görünmez
await kart.getByRole('link',{name:/kalemleri aç/}).click();await p.waitForURL('**ac=3**');
const T=p.getByRole('table',{name:/üretim kalemleri/});await T.waitFor();assert.equal(await T.getByRole('row').count(),4);assert.equal(await T.getByText('MONTAJ BEDELİ').count(),0);
const satir=(ad)=>T.getByRole('row').filter({hasText:ad});
assert.match(await satir('TEŞHİR STANDI').innerText(),/Ahşap Tezgahları\s*4 \/ 6/);assert.match(await satir('DUVAR PANELİ').innerText(),/Mobilya Kesim Merkezi\s*5 \/ 8/);
// 1 adetlik kalem: tek dokunuş, pencere açılmaz
await satir('KASA BANKOSU').getByRole('button',{name:/bitti, sonraki bölüme geç/}).click();await p.getByText('1 bildirildi').waitFor();
let L=await log();assert.deepEqual(L.map(x=>[x.p_adim,x.p_miktar]),[[3010,1]]);assert.equal(await p.getByRole('dialog').count(),0);
// çok adetli kalem: Miktar Gir, kalan miktar hazır gelir, parçalara dağıtılır
await satir('TEŞHİR STANDI').getByRole('button',{name:/Miktar Gir/}).click();const d=p.getByRole('dialog');assert.equal(await d.getByRole('textbox').inputValue(),'2');
await d.getByRole('textbox').fill('3');await d.getByRole('button',{name:'Bildir'}).click();await d.getByText('Şu an en çok 2 bildirilebilir.').waitFor();
await d.getByRole('textbox').fill('2');await d.getByRole('button',{name:'Bildir'}).click();await d.waitFor({state:'hidden'});
L=await log();assert.deepEqual(L.slice(1).map(x=>[x.p_adim,x.p_miktar]),[[1051,1],[1061,1]]);
// elle ilerletme: Hazır seçilince kalan üç parçanın iki adımı da sırayla bitirilir
await satir('DUVAR PANELİ').getByRole('button',{name:/elle ilerlet/}).click();await d.getByRole('combobox').selectOption('son');
await d.getByRole('button',{name:'İlerlet'}).click();await d.waitFor({state:'hidden'});
L=await log();assert.deepEqual(L.slice(3).map(x=>x.p_adim),[2060,2061,2070,2071,2080,2081]);assert.equal(new Set(L.map(x=>x.p_islem)).size,L.length,'her adımın kendi işlem numarası');
assert.ok(await satir('TEŞHİR STANDI').getByRole('button',{name:/geri al/}).isVisible());
// İş Kartı: üretim sayfası, fiyat ve hakediş yok
await p.getByRole('link',{name:/İş Kartı/}).click();await p.waitForURL('**/uretim/is/3');await p.getByRole('heading',{name:/Gürbüz/i}).waitFor();
const govde=await p.locator('main').innerText();assert.doesNotMatch(govde,/Hakediş|Fatura|₺/);assert.match(govde,/İç Termin/);assert.equal(await p.getByRole('table',{name:/üretim kalemleri/}).getByRole('row').count(),4);
// usta: geri alma ve elle ilerletme yok
await fetch('http://localhost:9999/__rol?rol=usta&kisi=1');
const u=await ac(1280,800);await u.goto(U+'/uretim?ac=3',{waitUntil:'networkidle'});await u.getByRole('table').waitFor();
assert.equal(await u.getByRole('button',{name:/geri al|elle ilerlet/}).count(),0);assert.ok(await u.getByRole('button',{name:/Miktar Gir/}).first().isVisible());
await u.goto(U+'/uretim/bolum',{waitUntil:'networkidle'});await u.waitForURL('**/uretim/bolum/0');assert.equal(await u.getByRole('navigation',{name:'Bölüm'}).count(),0,'usta yalnız kendi bölümünü görür');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
// Bölüme Göre
await p.goto(U+'/uretim?g=bolum',{waitUntil:'networkidle'});const mb=p.getByRole('region',{name:'Mobilya Kesim Merkezi'});await mb.waitFor();assert.match(await mb.innerText(),/Gürbüz/i);assert.match(await mb.innerText(),/4 adım/);
assert.match(await p.locator('main').innerText(),/Boş bölümler:.*Folyo ve Baskı/);
await mb.getByRole('link',{name:/Mobilya Kesim Merkezi/}).click();await p.waitForURL('**/uretim/bolum/1');
// Usta Ekranı (Metal Kesim): miktar bildirme
await p.goto(U+'/uretim/bolum/0',{waitUntil:'networkidle'});const it=p.getByRole('table',{name:/işleri/});await it.waitFor();assert.equal(await it.getByRole('row').count(),3);
assert.equal(await p.getByRole('navigation',{name:'Bölüm'}).getByRole('link').count(),5);
await it.getByRole('button',{name:/KANOPİ ALIN KAPLAMA/}).last().click();await d.getByRole('textbox').fill('1,25');await d.getByRole('button',{name:'Bildir'}).click();await d.waitFor({state:'hidden'});
L=await log();assert.deepEqual([L.at(-1).p_adim,L.at(-1).p_miktar],[503,1.25]);
assert.equal(await it.getByRole('link',{name:/iş kartı/}).first().getAttribute('href'),'/uretim/is/3');
await p.goto(U+'/uretim/rapor',{waitUntil:'networkidle'});assert.match(await p.getByRole('region',{name:'İç Termini Geçenler'}).innerText(),/Gürbüz/i);assert.match(await p.getByRole('table',{name:'Bölümler'}).innerText(),/Bu Hafta Biten/);
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/uretim','/uretim?ac=3','/uretim?g=bolum','/uretim/bolum/0','/uretim/is/3','/uretim/rapor'];
const SET=[12,14,16,18,20,28,40,56];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 const aile=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'').trim()))]);
 assert.deepEqual(aile.filter(a=>!['Outfit Variable','Geist Mono Variable'].includes(a)),[],yol+' set dışı font');
 await p.screenshot({path:'/tmp/ur'+yol.replace(/\W+/g,'_')+'.jpg',type:'jpeg',quality:70,fullPage:true});}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);
 if(yol=='/uretim?ac=3')await t.screenshot({path:'/tmp/ur_tel.jpg',type:'jpeg',quality:70});await t.context().close()}
console.log('GEÇTİ: üretim');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,500));process.exit(1)})

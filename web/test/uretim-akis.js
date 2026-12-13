// Üretim: Bölümler özeti, Bölüm Ekranı (miktar bildirme, kalemin parçalarına dağıtma, sınır), geri alma yetkisi, Malzeme, Rapor, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111';const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/adim_'));
const p=await ac(1440,900);await p.goto(U+'/uretim/bolumler',{waitUntil:'networkidle'});
const nav=p.getByRole('navigation',{name:'Üretim ekranları'});
assert.equal(await nav.getByRole('link',{name:'Bölümler'}).getAttribute('aria-current'),'page');
assert.equal(await nav.getByRole('link',{name:'İşler'}).getAttribute('aria-current'),null,'İşler sekmesi alt sayfalarda açık görünmemeli');
const bt=p.getByRole('table',{name:'Bölümler'});const ilkSatir=await bt.getByRole('row').nth(1).innerText();
assert.match(ilkSatir,/Metal Kesim Merkezi/,'en çok yapılabilir işi olan bölüm üstte');assert.match(ilkSatir,/Muhammed Enes Göktaş/);
assert.match(await bt.innerText(),/Yetkili atanmadı/);assert.match(await bt.innerText(),/Folyo ve Baskı/);
assert.equal((await p.getByRole('region',{name:'Şimdi Yapılabilir'}).locator('.sayi').innerText()).trim(),'3');
await bt.getByRole('link',{name:/Metal Kesim Merkezi bölüm ekranı/}).click();await p.waitForURL('**/uretim/bolum/0');
// Bölüm Ekranı: iki kalem yapılabilir, biri önceki bölümde
const it=p.getByRole('table',{name:/işleri/});await it.waitFor();assert.equal(await it.getByRole('row').count(),3);
const t1=await it.getByRole('row').nth(1).innerText();assert.match(t1,/TOTEM GÖVDE SACI/);assert.match(t1,/0 \/ 2/);
assert.match(await it.getByRole('row').nth(2).innerText(),/2,5 \/ 6,2/);
assert.equal(await it.getByRole('link',{name:/sipariş sayfası/}).first().getAttribute('href'),'/siparis/3');
// iki parçalı kaleme 2 bildir: her adıma 1'er, ayrı işlem numarasıyla
await it.getByRole('button',{name:/TOTEM GÖVDE SACI/}).last().click();const d=p.getByRole('dialog');
assert.equal(await d.getByRole('textbox').inputValue(),'2');await d.getByRole('button',{name:'Bildir'}).click();await d.waitFor({state:'hidden'});
let L=await log();assert.equal(L.length,2);const g=L.map(x=>JSON.parse(x.slice(x.indexOf('{'))));
assert.deepEqual(g.map(x=>[x.p_adim,x.p_miktar]),[[501,1],[502,1]]);assert.notEqual(g[0].p_islem,g[1].p_islem);assert.match(g[0].p_islem,/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
// sınırın üstü ve yanlış yazım reddedilir, veritabanına gitmez
await it.getByRole('button',{name:/KANOPİ ALIN KAPLAMA/}).last().click();
assert.equal(await d.getByRole('textbox').inputValue(),'3,7');
await d.getByRole('textbox').fill('4');await d.getByRole('button',{name:'Bildir'}).click();await d.getByText('Şu an en çok 3,7 bildirilebilir.').waitFor();assert.equal(await d.getByRole('textbox').inputValue(),'4','hata sonrası yazılan silinmemeli');
await d.getByRole('textbox').fill('1.5');await d.getByRole('button',{name:'Bildir'}).click();await d.getByText(/virgül kullan/).waitFor();
assert.equal((await log()).length,2);
await d.getByRole('textbox').fill('1,25');await d.getByRole('button',{name:'Bildir'}).click();await d.waitFor({state:'hidden'});
L=await log();assert.equal(L.length,3);assert.match(L[2],/"p_adim":503,"p_miktar":1.25/);
// geri alma: yönetici görür, neden zorunlu
await it.getByRole('button',{name:/KANOPİ ALIN KAPLAMA miktarını geri al/}).click();
await d.getByRole('textbox').first().fill('1');await d.getByRole('button',{name:'Geri Al'}).click();assert.equal((await log()).length,3,'neden yazılmadan gitmemeli');
await d.getByRole('textbox').nth(1).fill('Yanlış sayıldı');await d.getByRole('button',{name:'Geri Al'}).click();await d.waitFor({state:'hidden'});L=await log();assert.match(L[3],/adim_miktar_geri_al.*"p_adim":503,"p_miktar":1,"p_neden":"Yanlış sayıldı"/);
// önceki bölümü bekleyenler ve arama
await p.getByRole('link',{name:/Önceki Bölümde 1/}).click();await p.waitForURL('**g=bekleyen');
await it.getByText('RAF AYAĞI').waitFor();assert.match(await it.innerText(),/Önceki bölüm bekleniyor/);assert.equal(await it.getByRole('button',{name:/Miktar Gir|Bitti/}).count(),0);
await p.goto(U+'/uretim/bolum/0?q=kanopi',{waitUntil:'networkidle'});assert.equal(await it.getByRole('row').count(),2);
// usta geri al düğmesini görmez
await fetch('http://localhost:9999/__rol?rol=usta&kisi=1');
const u=await ac(1280,800);await u.goto(U+'/uretim/bolum/0',{waitUntil:'networkidle'});await u.getByRole('table').waitFor();
assert.equal(await u.getByRole('button',{name:/geri al/}).count(),0);
await u.goto(U+'/uretim/bolumler',{waitUntil:'networkidle'});await u.waitForURL('**/uretim/bolum/0');// usta kendi bölümüne düşer
assert.ok(await u.getByRole('table').getByRole('button',{name:/Miktar Gir/}).first().isVisible());
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
// Malzeme boş durumu, Rapor, İşler araç çubuğu
await p.goto(U+'/uretim/malzeme',{waitUntil:'networkidle'});assert.ok(await p.getByText('Malzeme kartı girilmemiş').isVisible());
await p.goto(U+'/uretim/rapor',{waitUntil:'networkidle'});assert.match(await p.getByRole('table').innerText(),/Kalan Açık Adım/);
await p.goto(U+'/uretim',{waitUntil:'networkidle'});assert.equal(await nav.getByRole('link',{name:'İşler'}).getAttribute('aria-current'),'page');
await p.getByText('Sıra',{exact:false}).first().click();
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/uretim','/uretim/bolumler','/uretim/bolum/0','/uretim/malzeme','/uretim/rapor'];
const SET=[12,14,16,18,20,28,40,56];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 const aile=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'').trim()))]);
 assert.deepEqual(aile.filter(a=>!['Outfit Variable','Geist Mono Variable'].includes(a)),[],yol+' set dışı font');
 await p.screenshot({path:'/tmp/ur'+yol.replace(/\W+/g,'_')+'.jpg',type:'jpeg',quality:70});}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);
 if(yol=='/uretim/bolum/0'){assert.equal(await t.getByRole('table').isVisible(),false);const k=t.getByRole('list',{name:/işleri/});assert.equal(await k.getByRole('listitem').count(),2);assert.ok(await k.getByRole('button',{name:/Miktar Gir/}).first().isVisible());}
 if(yol=='/uretim/bolum/0')await t.screenshot({path:'/tmp/ur_tel.jpg',type:'jpeg',quality:70});await t.context().close()}
console.log('GEÇTİ: üretim');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,300));process.exit(1)})

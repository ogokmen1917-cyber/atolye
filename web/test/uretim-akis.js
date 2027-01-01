// Üretim: Siparişe Göre (tablo; her bölüm bir sütun; satır yerinde açılır, tek dokunuş, miktar, elle ilerletme, geri alma yetkisi), Bölüme Göre, Usta Ekranı, İş Kartı, Rapor, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111';const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/adim_')).map(x=>JSON.parse(x.slice(x.indexOf('{'))));
const p=await ac(1440,900);p.on('dialog',d=>d.accept());await p.goto(U+'/uretim',{waitUntil:'networkidle'});
// Atölye: sade liste. Satır: sipariş, rota noktaları, şu anki bölüm, termin, bölümü bitir düğmesi.
await p.getByRole('heading',{name:'Atölyede Şu An'}).waitFor();
const nav=p.getByRole('navigation',{name:'Sıralama'});assert.equal(await nav.getByRole('link',{name:'Kategoriye Göre'}).getAttribute('aria-current'),'page');assert.equal(await nav.getByRole('link',{name:'Termine Göre'}).getAttribute('aria-current'),null);
const kart=p.locator('#s3');await kart.waitFor();const ki=await kart.innerText();
assert.match(ki,/SIP-15834[\s\S]*Kartal Dtm Merkez Avm[\s\S]*İstanbul/i);assert.match(ki,/Mobilya Kesim Merkezi: iş burada[\s\S]*Ahşap Tezgahları: iş burada/);assert.match(ki,/4 adım bekliyor[\s\S]*gün geçti/);
assert.equal(await p.getByRole('cell',{name:'TEŞHİR STANDI SM0101'}).count(),0,'satır kapalıyken kalemler görünmez');
// satır yerinde açılır: kalemler, çizim, iş kartı bağlantısı; hizmet kalemi görünmez
await kart.getByRole('link',{expanded:false}).click();await p.waitForURL('**ac=3**');await p.getByRole('cell',{name:'TEŞHİR STANDI SM0101'}).waitFor();
assert.equal(await p.getByText('MONTAJ BEDELİ').count(),0);assert.match(await kart.innerText(),/Üretim Çizimi[\s\S]*cizim\.pdf/);
// kalemde tek dokunuş: kalan 1 bitti
await p.getByRole('button',{name:'KASA BANKOSU: Mobilya Kesim Merkezi bölümünde kalan 1 bitti'}).click();await p.waitForTimeout(1200);
let L=await log();assert.deepEqual(L.map(x=>[x.p_adim,x.p_miktar]),[[3010,1]]);
// +1: tek parça bildirilir
await p.getByRole('button',{name:'TEŞHİR STANDI: Ahşap Tezgahları bölümünde 1 adet bitti'}).click();await p.waitForTimeout(1200);
L=await log();assert.equal(L.length,2);assert.equal(L[1].p_miktar,1);
// bölümü bitir: onay penceresi, bölümdeki tüm kalemlerin kalanı bildirilir, her adımın kendi işlem numarası
await p.getByRole('button',{name:'SIP-15834: Mobilya Kesim Merkezi bitti, sıradaki bölüme geçir'}).click();const d=p.getByRole('dialog');await d.waitFor();
console.log('onay:',(await d.innerText()).replace(/\s+/g,' ').slice(0,160));await d.getByRole('button',{name:/Geçir|Bitir|Onayla/}).last().click();await d.waitFor({state:'hidden'});await p.waitForTimeout(800);
L=await log();assert.ok(L.length>2,'bölüm bitirme bildirmeli');assert.equal(new Set(L.map(x=>x.p_islem)).size,L.length,'her adımın kendi işlem numarası');
// İş Kartı: üretim sayfası, fiyat ve hakediş yok
await p.goto(U+'/uretim/is/3',{waitUntil:'networkidle'});await p.getByRole('heading',{name:/Kartal/i}).waitFor();
const govde=await p.locator('main').innerText();assert.doesNotMatch(govde,/Hakediş|Fatura|₺/);assert.match(govde,/İç Termin/);assert.equal(await p.getByRole('table',{name:/üretim kalemleri/}).getByRole('row').count(),4);
// usta: geri alma ve elle ilerletme bilgisi yok, kalem düğmeleri var
await fetch('http://localhost:9999/__rol?rol=usta&kisi=1');
const u=await ac(1280,800);await u.goto(U+'/uretim?ac=3',{waitUntil:'networkidle'});await u.getByRole('cell',{name:'TEŞHİR STANDI SM0101'}).waitFor();
assert.equal(await u.getByText(/Geri alma ve elle ilerletme/).count(),0);assert.ok(await u.getByRole('button',{name:/1 adet bitti/}).first().isVisible());
await u.goto(U+'/uretim/bolum',{waitUntil:'networkidle'});await u.waitForURL('**/uretim/bolum/0');assert.equal(await u.getByRole('navigation',{name:'Bölüm'}).count(),0,'usta yalnız kendi bölümünü görür');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
// süzgeçler: yalnız geciken, arama, TV modu
await p.goto(U+'/uretim',{waitUntil:'networkidle'});await p.getByRole('link',{name:'Yalnız Geciken'}).click();await p.waitForURL(/gec=1/);await p.locator('#s3').waitFor();
await p.getByLabel('Sipariş ara').fill('yokboyle');await p.keyboard.press('Enter');await p.getByText('Bu süzgece uyan sipariş yok.').waitFor();
await p.goto(U+'/uretim?tv=1',{waitUntil:'networkidle'});assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('tv')),true);assert.equal(await p.locator('header.sticky').isVisible(),false,'TV modunda menü gizli');
// Bölüme Göre
await p.goto(U+'/uretim?g=bolum',{waitUntil:'networkidle'});const mb=p.getByRole('region',{name:'Mobilya Kesim Merkezi'});await mb.waitFor();assert.match(await mb.innerText(),/Kartal/i);assert.match(await mb.innerText(),/4 adım/);
assert.match(await p.locator('main').innerText(),/Boş bölümler:.*Folyo ve Baskı/);
await mb.getByRole('link',{name:/Mobilya Kesim Merkezi/}).click();await p.waitForURL('**/uretim/bolum/1');const d2=p.getByRole('dialog');
// Usta Ekranı (Metal Kesim): miktar bildirme
await p.goto(U+'/uretim/bolum/0',{waitUntil:'networkidle'});const it=p.getByRole('table',{name:/işleri/});await it.waitFor();assert.equal(await it.getByRole('row').count(),3);
assert.ok(await p.getByRole('navigation',{name:'Bölüm'}).getByRole('link').count()>=5);
await it.getByRole('button',{name:/KANOPİ ALIN KAPLAMA/}).last().click();await d2.getByRole('textbox').fill('1,25');await d2.getByRole('button',{name:'Bildir'}).click();await d2.waitFor({state:'hidden'});
L=await log();assert.deepEqual([L.at(-1).p_adim,L.at(-1).p_miktar],[503,1.25]);
assert.equal(await it.getByRole('link',{name:/iş kartı/}).first().getAttribute('href'),'/uretim/is/3');
await p.goto(U+'/uretim/rapor',{waitUntil:'networkidle'});assert.match(await p.getByRole('region',{name:'Bu Hafta Bitmesi Gerekenler'}).innerText(),/Kartal/i);assert.match(await p.getByRole('region',{name:'Bölümler'}).innerText(),/açık adım/);
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/uretim','/uretim?ac=3','/uretim?g=bolum','/uretim/bolum/0','/uretim/is/3','/uretim/rapor'];
const SET=[12,14,16,24,30];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 const aile=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'').trim()))]);
 assert.deepEqual(aile.filter(a=>!['Space Grotesk','IBM Plex Mono'].includes(a)),[],yol+' set dışı font');
 await p.screenshot({path:'/tmp/ur'+yol.replace(/\W+/g,'_')+'.jpg',type:'jpeg',quality:70,fullPage:true});}
// telefonda Üretim: yönetici kalemi ve bölümü ilerletir, usta yalnız izler. Kart, şu anki bölüm, dokununca kalem rotası ve Durumu Paylaş; Bölüme Göre
{const t=await ac(390,844);await t.goto(U+'/uretim',{waitUntil:'networkidle'});const tel=t.getByRole('region',{name:'Üretim, telefon görünümü'});await tel.waitFor();assert.equal(await t.getByRole('table',{name:'Üretimdeki siparişler'}).isVisible(),false);
 assert.match(await tel.innerText(),/SIP-15834[\s\S]*KARTAL DTM MERKEZ AVM[\s\S]*\d+\/\d+\s*parça[\s\S]*Mobilya Kesim Merkezi/);
 await tel.getByRole('link',{name:/SIP-15834/}).click();await t.waitForURL(/ac=3/);await tel.getByRole('button',{name:'Durumu Paylaş'}).waitFor();
 assert.match(await tel.innerText(),/Teşhir Standı[\s\S]*Şimdi:[\s\S]*Siparişi Aç/);assert.ok(await tel.getByRole('list',{name:'Teşhir Standı rotası'}).isVisible());
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'açık kart telefonda taşmamalı');
 const on=(await log()).length;await tel.getByRole('button',{name:'Kasa Bankosu: Mobilya Kesim Merkezi bitti, Yarı Montaj ve Paketleme olarak ilerlet'}).click();await t.waitForTimeout(1200);
 let G=await log();assert.equal(G.length,on+1,'kalem telefondan ilerler');assert.deepEqual([G.at(-1).p_adim,G.at(-1).p_miktar],[3010,1]);
 const hep=tel.getByRole('button',{name:/Mobilya Kesim Merkezi bitti, sıradaki bölüme geçir/});assert.match(await hep.innerText(),/^2 Kalemi İlerlet: Yarı Montaj ve Paketleme$/);await hep.click();await t.getByRole('button',{name:'Sıradakine Geçir'}).click();await t.getByRole('dialog').waitFor({state:'hidden'});
 assert.ok((await log()).length>on+1,'bölüm telefondan ilerler');
 await t.goto(U+'/siparis/3',{waitUntil:'networkidle'});await t.getByRole('link',{name:'Üretimi İlerlet'}).click();await t.waitForURL(/uretim\?ac=3/);
 await fetch('http://localhost:9999/__rol?rol=satis&kisi=1');await t.goto(U+'/uretim?ac=3',{waitUntil:'networkidle'});await tel.getByRole('button',{name:'Durumu Paylaş'}).waitFor();assert.equal(await tel.getByRole('button',{name:/ilerlet|sıradaki bölüme/}).count(),0,'yetkisi olmayan ilerletemez');
 await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');await t.goto(U+'/uretim?ac=3',{waitUntil:'networkidle'});
 await tel.getByRole('link',{name:'Bölüme Göre'}).click();await t.waitForURL(/g=bolum/);assert.match(await t.getByRole('region',{name:'Üretim, telefon görünümü'}).innerText(),/Ahşap Tezgahları[\s\S]*SIP-15834/i);
 await tel.getByRole('link',{name:'Usta Ekranı'}).count();await t.context().close()}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);
 if(yol=='/uretim?ac=3')await t.screenshot({path:'/tmp/ur_tel.jpg',type:'jpeg',quality:70});await t.context().close()}
console.log('GEÇTİ: üretim');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,500),e.stack.split('\n').slice(1,3).join(' '));process.exit(1)})

// Üretim: Siparişe Göre (tablo; her bölüm bir sütun; satır yerinde açılır, tek dokunuş, miktar, elle ilerletme, geri alma yetkisi), Bölüme Göre, Usta Ekranı, İş Kartı, Rapor, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111';const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/adim_')).map(x=>JSON.parse(x.slice(x.indexOf('{'))));
const p=await ac(1440,900);await p.goto(U+'/uretim',{waitUntil:'networkidle'});
const nav=p.getByRole('navigation',{name:'Görünüm'});assert.equal(await nav.getByRole('link',{name:'Siparişe Göre'}).getAttribute('aria-current'),'page');
const T=p.getByRole('table',{name:'Üretimdeki siparişler'});const kart=p.locator('#s3');await kart.waitFor();assert.match(await kart.innerText(),/SIP-15834[\s\S]*Kartal DTM Merkez AVM[\s\S]*İstanbul/i);assert.match(await kart.innerText(),/9 \/ 14/);
// her bölüm bir sütun: iş Mobilya Kesim, Ahşap ve Yarı Montaj'da bekliyor; iç termin geçtiği için kırmızı
assert.match(await kart.innerText(),/Mobilya Kesim Merkezi: 4 adım burada, gecikmiş[\s\S]*Ahşap Tezgahları: 2 adım burada, gecikmiş[\s\S]*Yarı Montaj ve Paketleme: 1 adım burada, gecikmiş/);{const g=Math.round((Date.UTC(...new Date().toLocaleDateString("en-CA",{timeZone:"Europe/Istanbul"}).split("-").map((x,i)=>i===1?x-1:+x))-Date.UTC(2026,11,4))/864e5);assert.match(await kart.innerText(),new RegExp("4 Ara[\\s\\S]*"+g+" gün gecikti"));}
assert.match(await T.getByRole('columnheader',{name:/Metal Kesim/}).innerText(),/MK\s*4/,'başlıkta bölümün açık adım sayısı');
assert.match(await T.getByRole('rowheader').first().innerText(),/Siemens\s*1 sipariş · 1 gecikti/);
assert.equal(await T.getByRole('cell',{name:'TEŞHİR STANDI',exact:true}).count(),0,'satır kapalıyken kalemler yüklenmez');
// satır yerinde açılır: adres değişir, sayfa değişmez; hizmet kalemi üretimde görünmez
await kart.getByRole('link',{name:/kalemleri aç/}).click();await p.waitForURL('**ac=3**');await T.getByRole('cell',{name:'TEŞHİR STANDI',exact:true}).waitFor();
const satir=(ad)=>T.getByRole('row').filter({has:p.getByRole('cell',{name:ad,exact:true})});assert.equal(await T.getByText('MONTAJ BEDELİ').count(),0);assert.equal(await T.getByRole('row').count(),7,'başlık, grup, sipariş, bilgi ve üç kalem');
assert.match(await satir('TEŞHİR STANDI').innerText(),/Mobilya Kesim Merkezi: bitti[\s\S]*Ahşap Tezgahları: burada[\s\S]*Yarı Montaj ve Paketleme: sırada[\s\S]*4 \/ 6/);assert.match(await satir('DUVAR PANELİ').innerText(),/5 \/ 8/);
assert.match(await T.innerText(),/Dosyalar[\s\S]*cizim\.pdf/);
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
await p.getByRole('link',{name:'SIP-15834 iş kartı'}).click();await p.waitForURL('**/uretim/is/3');await p.getByRole('heading',{name:/Kartal/i}).waitFor();
const govde=await p.locator('main').innerText();assert.doesNotMatch(govde,/Hakediş|Fatura|₺/);assert.match(govde,/İç Termin/);assert.equal(await p.getByRole('table',{name:/üretim kalemleri/}).getByRole('row').count(),4);
// usta: geri alma ve elle ilerletme yok
await fetch('http://localhost:9999/__rol?rol=usta&kisi=1');
const u=await ac(1280,800);await u.goto(U+'/uretim?ac=3',{waitUntil:'networkidle'});await u.getByRole('table',{name:'Üretimdeki siparişler'}).getByRole('cell',{name:'TEŞHİR STANDI',exact:true}).waitFor();
assert.equal(await u.getByRole('button',{name:/geri al|elle ilerlet/}).count(),0);assert.ok(await u.getByRole('button',{name:/Miktar Gir/}).first().isVisible());
await u.goto(U+'/uretim/bolum',{waitUntil:'networkidle'});await u.waitForURL('**/uretim/bolum/0');assert.equal(await u.getByRole('navigation',{name:'Bölüm'}).count(),0,'usta yalnız kendi bölümünü görür');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
// süzgeçler: yalnız geciken, gruplamayı kapatma, arama; Excel tablonun tamamını verir
await p.goto(U+'/uretim',{waitUntil:'networkidle'});await p.getByRole('button',{name:'Yalnız Geciken'}).click();await p.waitForURL(/gec=1/);assert.equal(await p.getByRole('button',{name:'Yalnız Geciken'}).getAttribute('aria-pressed'),'true');await p.locator('#s3').waitFor();
await p.getByRole('button',{name:'Müşteriye Göre'}).click();await p.waitForURL(/grup=yok/);await p.locator('#s3').waitFor();assert.equal(await p.getByRole('table',{name:'Üretimdeki siparişler'}).getByRole('rowheader').count(),0);
await p.getByLabel('Sipariş ara').fill('yokboyle');await p.keyboard.press('Enter');await p.getByText('Bu süzgece uyan sipariş yok.').waitFor();
await p.goto(U+'/uretim',{waitUntil:'networkidle'});const [inen]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'Excel'}).click()]);const xml=require('child_process').execFileSync('unzip',['-p',await inen.path(),'xl/worksheets/sheet1.xml','xl/sharedStrings.xml']).toString();assert.match(xml,/SIP-15834/);assert.match(xml,/Mobilya Kesim Merkezi/);
// Bölüme Göre
await p.goto(U+'/uretim?g=bolum',{waitUntil:'networkidle'});const mb=p.getByRole('region',{name:'Mobilya Kesim Merkezi'});await mb.waitFor();assert.match(await mb.innerText(),/Kartal/i);assert.match(await mb.innerText(),/4 adım/);
assert.match(await p.locator('main').innerText(),/Boş bölümler:.*Folyo ve Baskı/);
await mb.getByRole('link',{name:/Mobilya Kesim Merkezi/}).click();await p.waitForURL('**/uretim/bolum/1');
// Usta Ekranı (Metal Kesim): miktar bildirme
await p.goto(U+'/uretim/bolum/0',{waitUntil:'networkidle'});const it=p.getByRole('table',{name:/işleri/});await it.waitFor();assert.equal(await it.getByRole('row').count(),3);
assert.equal(await p.getByRole('navigation',{name:'Bölüm'}).getByRole('link').count(),5);
await it.getByRole('button',{name:/KANOPİ ALIN KAPLAMA/}).last().click();await d.getByRole('textbox').fill('1,25');await d.getByRole('button',{name:'Bildir'}).click();await d.waitFor({state:'hidden'});
L=await log();assert.deepEqual([L.at(-1).p_adim,L.at(-1).p_miktar],[503,1.25]);
assert.equal(await it.getByRole('link',{name:/iş kartı/}).first().getAttribute('href'),'/uretim/is/3');
await p.goto(U+'/uretim/rapor',{waitUntil:'networkidle'});assert.match(await p.getByRole('region',{name:'Bu Hafta Bitmesi Gerekenler'}).innerText(),/Kartal/i);assert.match(await p.getByRole('region',{name:'Bölümler'}).innerText(),/açık adım/);
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/uretim','/uretim?ac=3','/uretim?g=bolum','/uretim/bolum/0','/uretim/is/3','/uretim/rapor'];
const SET=[12,14,16,18,20,28];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 const aile=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'').trim()))]);
 assert.deepEqual(aile.filter(a=>!['Inter Tight Variable','IBM Plex Mono'].includes(a)),[],yol+' set dışı font');
 await p.screenshot({path:'/tmp/ur'+yol.replace(/\W+/g,'_')+'.jpg',type:'jpeg',quality:70,fullPage:true});}
// telefonda yoğun tablo açılmaz: not ve telefona uygun ekranların bağlantısı görünür
{const t=await ac(390,844);await t.goto(U+'/uretim',{waitUntil:'networkidle'});const not=t.getByRole('region',{name:'Üretim bilgisayarda kullanılır'});await not.waitFor();assert.equal(await t.getByRole('table',{name:'Üretimdeki siparişler'}).isVisible(),false);
 await not.getByRole('link',{name:'Usta Ekranı'}).click();await t.waitForURL('**/uretim/bolum/**');assert.equal(await t.getByRole('region',{name:/bilgisayarda kullanılır/}).count(),0,'Usta Ekranı telefonda açılır');await t.context().close()}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);
 if(yol=='/uretim?ac=3')await t.screenshot({path:'/tmp/ur_tel.jpg',type:'jpeg',quality:70});await t.context().close()}
console.log('GEÇTİ: üretim');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,500));process.exit(1)})

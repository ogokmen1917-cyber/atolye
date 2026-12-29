// Montaj ziyareti: telefonda kalem kalem adet yazılır, hasarlı için yedek parça uyarısı çıkar, sipariş sayfasında özet görünür.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});const U='http://localhost:3111';
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ctx=await b.newContext({viewport:{width:390,height:800}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();const hatalar=[];p.on('console',m=>{if(m.type()==='error')hatalar.push(m.text().slice(0,200))});
await p.goto(U+'/montaj/ziyaret/3',{waitUntil:'networkidle'});await p.getByRole('heading',{level:1,name:'Montaj Ziyareti'}).waitFor();
// hizmet kalemi listede yok; üç kalem var
assert.equal(await p.getByText('Montaj Bedeli').count(),0);assert.equal(await p.locator('form li').count(),3);
// boşken kaydedilemez
assert.ok(await p.getByRole('button',{name:'Ziyareti Kaydet'}).isDisabled());
const kart=(ad)=>p.locator('form li').filter({hasText:ad});
// Teşhir Standı: 4 takıldı, 1 hasarlı; sınır kalan adet (6)
for(let i=0;i<4;i++)await kart('Teşhir Standı').getByLabel('Takıldı artır').click();
await kart('Teşhir Standı').getByLabel('Hasarlı artır').click();
await kart('Teşhir Standı').getByText('Hasarlı 1 adet için yedek parça üretime düşer.').waitFor();
for(let i=0;i<10;i++){const d=kart('Duvar Paneli').getByLabel('Takıldı artır');if(await d.isDisabled())break;await d.click();}
assert.equal(await kart('Duvar Paneli').getByLabel('Takıldı adedi').innerText(),'8','takılan, kalan adedi geçemez');
// dokunma hedefleri ve taşma
const k=await kart('Teşhir Standı').getByLabel('Takıldı artır').boundingBox();assert.ok(k.width>=44&&k.height>=44);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'telefonda yana taşmamalı');
await p.getByRole('textbox',{name:'Not'}).fill('Bir stant nakliyede çizilmiş.');
// araç, kişi ve saatler: isteğe bağlı; bitiş başlamadan önceyse kayıt reddedilir
await p.locator('form select').selectOption({label:'06 ABC 123 · Örnek Panelvan'});for(let i=0;i<3;i++)await p.getByLabel('Kaç Kişi artır').click();
await p.getByLabel('Yola Çıkış',{exact:true}).fill('07:30');await p.getByLabel('İşe Başlama',{exact:true}).fill('09:35');await p.getByLabel('Bitiş',{exact:true}).fill('16:50');await p.getByLabel('Dönüş',{exact:true}).fill('18:55');
await p.getByLabel('İşe Başlama: şimdiki saati yaz').waitFor();
await p.getByRole('button',{name:'Ziyareti Kaydet'}).click();await p.waitForURL(/\/siparis\/3/);
await p.locator('#ziyaret').getByText('12 / 15').waitFor();await p.locator('#ziyaret').getByText('Bir stant nakliyede çizilmiş.').waitFor();
assert.ok(await p.locator('#ziyaret').getByText('1 hasarlı').first().isVisible());
const log=await (await fetch('http://localhost:9999/__log')).json();const z=log.find(x=>x.includes('rpc/montaj_ziyaret_kaydet'));assert.ok(z,'ziyaret kaydı gönderilmeli');
const g=JSON.parse(z.slice(z.indexOf('{')));assert.deepEqual(g.p_kalemler,[{kalem:31,takilan:4,hasarli:1,gelmeyen:0},{kalem:32,takilan:8,hasarli:0,gelmeyen:0}]);assert.ok(/^[0-9a-f-]{36}$/.test(g.p_islem));assert.deepEqual(g.p_ek,{bos_sebep:'',arac:'1',kisi:'3',cikis:'07:30',baslama:'09:35',bitis:'16:50',donus:'18:55'});
// İş Özeti: siparişten açılır; süreler, araç ve aksama görünür
await p.locator('#ziyaret').getByRole('link',{name:'İş Özeti'}).click();await p.waitForURL(/\/siparis\/3\/ozet/);await p.getByRole('heading',{name:'Ziyaretler'}).waitFor();
const oz=await p.locator('article').innerText();for(const t of ['06 ABC 123','7 sa 15 dk','4 sa 10 dk','21 sa 45 dk','1 hasarlı','12/','3 kişi','Bir stant nakliyede çizilmiş.','07:30 çıkış','16:50 bitiş'])assert.ok(oz.includes(t),'özette yok: '+t);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'özet telefonda yana taşmamalı');
await p.goBack();await p.waitForURL(/\/siparis\/3$|\/siparis\/3#/);
// ikinci ziyaret: biten kalem listede yok
await p.getByRole('link',{name:'Ziyaret Yaz'}).click();await p.getByText('1 kalem önceki ziyaretlerde tamamlandı').waitFor();assert.equal(await p.locator('form li').count(),2);
console.log('hata',hatalar);assert.deepEqual(hatalar,[]);
await b.close();console.log('GEÇTİ: montaj ziyareti')})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

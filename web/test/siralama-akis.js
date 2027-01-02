// Tablo başlığından A-Z sıralama, Müşteriler'de il ve ilçe süzgeci, Atölye'de kategori sırası. Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert=require('assert');const {chromium}=require(process.env.PLAYWRIGHT);
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-sandbox']});const U='http://localhost:3111';
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64');await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ac=async(w,h)=>{const c=await b.newContext({viewport:{width:w,height:h}});await c.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);return c.newPage();};
const p=await ac(1440,900);
await p.goto(U+'/musteri',{waitUntil:'networkidle'});const t=p.getByRole('table');await t.waitFor();
const adlar=async()=>(await t.getByRole('row').allInnerTexts()).slice(1).map(x=>x.split('\n')[0]);
const once=await adlar();
await t.getByRole('columnheader',{name:/İstasyon/}).getByRole('link').click();await p.waitForURL(/sira=ad/);const a=await adlar();
assert.deepEqual(a,[...a].sort((x,y)=>x.localeCompare(y,'tr',{sensitivity:'base'})),'A-Z');assert.equal(await t.getByRole('columnheader',{name:/İstasyon/}).getAttribute('aria-sort'),'ascending');
await t.getByRole('columnheader',{name:/İstasyon/}).getByRole('link').click();await p.waitForURL(/sira=-ad/);const z=await adlar();assert.deepEqual(z,[...a].reverse(),'Z-A');
await t.getByRole('columnheader',{name:/İstasyon/}).getByRole('link').click();await p.waitForURL(u=>!u.search.includes('sira'));assert.deepEqual(await adlar(),once,'sıralama kalkınca eski düzen');
const il=p.getByLabel('İl',{exact:true}),ilce=p.getByLabel('İlçe',{exact:true});assert.equal(await ilce.locator('option').first().innerText(),'Önce il seç');
const ilk=await il.locator('option').nth(1).getAttribute('value');await il.selectOption(ilk);await p.waitForURL(/il=/);await p.waitForLoadState('networkidle');await t.waitFor();
for(const r of (await t.getByRole('row').allInnerTexts()).slice(1))assert.ok(r.toLocaleLowerCase('tr').includes(ilk.toLocaleLowerCase('tr')),'il süzgeci: '+r);
const n=await p.getByLabel('İlçe',{exact:true}).locator('option').count();console.log('il',ilk,'ilçe seçeneği',n-1,'satır',(await adlar()).length);
if(n>1){const v=await p.getByLabel('İlçe',{exact:true}).locator('option').nth(1).getAttribute('value');await p.getByLabel('İlçe',{exact:true}).selectOption(v);await p.waitForURL(/ilce=/);await p.waitForLoadState('networkidle');await p.waitForTimeout(800);for(const r of (await t.getByRole('row').allInnerTexts()).slice(1))assert.ok(r.toLocaleLowerCase('tr').includes(v.toLocaleLowerCase('tr')),'ilçe süzgeci');console.log('ilçe',v);}
const m=await ac(390,800);await m.goto(U+'/musteri',{waitUntil:'networkidle'});assert.ok(await m.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'telefonda taşma');
await p.goto(U+'/uretim',{waitUntil:'networkidle'});await p.waitForTimeout(800);const bas=await p.locator('section[aria-label="Üretimdeki siparişler"] li > p').allInnerTexts();console.log('kategori başlıkları',bas.map(x=>x.replace(/\n/g,' ')));assert.ok(bas.length>=1);assert.deepEqual(bas.map(x=>x.split('\n')[0]),[...bas.map(x=>x.split('\n')[0])].sort((x,y)=>x.localeCompare(y,'tr')));
await p.goto(U+'/montaj',{waitUntil:'networkidle'});await p.getByText('Ekip Bekleyen Sipariş').first().waitFor();
// Öteki tablolar: sıralanabilir ilk başlığa tıklanınca adres değişir, satır sayısı aynı kalır, sayfa hata vermez.
const hata=[];p.on('pageerror',e=>hata.push(String(e)));
for(const yol of ['/satis','/kargo','/hakedis','/sevk?g=kargo','/montaj?g=biten','/depo','/depo?g=hareket','/urun']){
  await p.goto(U+yol,{waitUntil:'networkidle'});const tb=p.getByRole('table').first();
  if(!await tb.count()){console.log(yol,'tablo yok (boş liste)');continue;}
  const VERI='[role=row]:has([role=cell] + [role=cell])';const n=await tb.locator(VERI).count(),bas=tb.getByRole('columnheader').getByRole('link');const kac=await bas.count();
  assert.ok(kac>0,yol+': sıralanabilir başlık yok');await bas.first().click();await p.waitForURL(/sira=/);await p.waitForLoadState('networkidle');await p.waitForTimeout(500);
  assert.equal(await p.getByRole('table').first().locator(VERI).count(),n,yol+': satır sayısı değişti');
  assert.ok(await p.getByRole('table').first().locator('[aria-sort]').count()>=1,yol+': sıralı başlık işaretlenmedi');
  console.log(yol,'başlık',kac,'satır',n);
}
for(const yol of ['/satis','/kargo','/hakedis','/survey']){
  await p.goto(U+yol,{waitUntil:'networkidle'});const il=p.getByLabel('İl',{exact:true});
  if(!await il.count()){console.log(yol,'il süzgeci yok (tek il ya da boş)');continue;}
  if(!await il.isVisible())await p.locator('summary',{hasText:'Süzgeç'}).click();
  const v=await il.locator('option').nth(1).getAttribute('value');await il.selectOption(v);await p.waitForURL(/il=/);await p.waitForLoadState('networkidle');await p.waitForTimeout(500);
  const ilce=p.getByLabel('İlçe',{exact:true});if(!await ilce.isVisible())await p.locator('summary',{hasText:'Süzgeç'}).click();const k=await ilce.locator('option').count();
  if(k>1){const w=await ilce.locator('option').nth(1).getAttribute('value');await ilce.selectOption(w);await p.waitForURL(/ilce=/);await p.waitForLoadState('networkidle');await p.waitForTimeout(700);}
  console.log(yol,'il',v,'ilçe seçeneği',k-1);
}
assert.deepEqual(hata,[]);
console.log('GEÇTİ');await b.close();})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

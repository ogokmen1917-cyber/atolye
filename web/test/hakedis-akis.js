// Hakediş kalemleri: fiyat ve miktar düzeltme, kalem çıkarma, ek iş ekleme ve silme, bedelsiz kapatma.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).join('\n');
for(const [ad,w,h] of [['m',1440,900],['t',390,844]]){const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();const e=[];p.on('console',m=>{if(m.type()==='error')e.push(m.text().slice(0,160))});
 const r=await p.goto('http://localhost:3111/hakedis/6',{waitUntil:'networkidle'});
 const satir=()=>p.locator('main ul.divide-y > li:not([aria-hidden])').count();
 console.log(ad,r.status(),'satır',await satir(),'toplam',await p.locator('.fixed b').first().innerText(),'taşma',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),e);
  if(ad==='m'){
  assert.equal(await satir(),4);
  assert.match(await p.locator('.fixed b').first().innerText(),/19\.080/); // 2*1500 + 480*33.5 = 19.080
  assert.ok(await p.getByRole('button',{name:/Gönderildi/}).isVisible(),'değişiklik yokken Gönderildi görünür');
  // fiyat gir (virgüllü), miktar düzelt
  await p.getByLabel('OPET Kanopi Alın Arka Düz Alın birim fiyatı').fill('12,5');
  await p.getByLabel('OPET Kanopi Alın Arka Düz Alın miktarı').fill('70');
  assert.match(await p.locator('.fixed b').first().innerText(),/19\.955/); // + 70*12.5 = 875
  // çıkarılmış kalemi geri al, sonra bir kalemi çıkar
  await p.getByRole('button',{name:'OPET YENİ Hava-su Panosu kalemini hakedişe geri al'}).click();
  await p.getByRole('button',{name:'OPET YENİ Kanopi Alın Kaplaması kalemini hakedişten çıkar'}).click();
  // ek işi sil
  await p.getByRole('button',{name:'OPET Nakliye (tek yön) ek işini sil'}).click();
  assert.equal(await satir(),3);
  // kalem ekle: iki ürün birden
  await p.getByRole('button',{name:'Kalem Ekle'}).click();
  const d=p.getByRole('dialog');await d.waitFor();
  const kutu=d.locator('input[type=checkbox]');console.log('penceredeki ürün',await kutu.count());
  await kutu.nth(0).check();
  await d.getByRole('button',{name:'Hakedişe Ekle'}).click();
  assert.equal(await satir(),4);
  await p.getByRole('button',{name:'Kaydet',exact:true}).click();
  await p.waitForTimeout(1200);
  const L=await log();const m=L.split('\n').filter(x=>x.includes('rpc/hakedis_kalem_kaydet')).pop();console.log('RPC uzunluk',m.length);
  const sat=JSON.parse(m.slice(m.indexOf('{'))).p_satirlar;
  assert.equal(sat.length,5);
  assert.deepEqual(sat.find(x=>x.id===2),{id:2,miktar:70,birim_fiyat:12.5,dahil:true,aciklama:''});
  assert.equal(sat.find(x=>x.id===3).dahil,true);assert.equal(sat.find(x=>x.id===1).dahil,false);assert.equal(sat.find(x=>x.id===4).sil,true);
  assert.equal(sat.filter(x=>x.urun_id).length,1);
  // bedelsiz kapat
  await p.goto('http://localhost:3111/hakedis/6',{waitUntil:'networkidle'});
  await p.getByRole('button',{name:'Bedelsiz Kapat'}).first().click();const d2=p.getByRole('dialog');await d2.waitFor();
  await d2.locator('textarea').fill('Garanti kapsamında LED değişimi');await d2.getByRole('button',{name:'Bedelsiz Kapat'}).click();await p.waitForTimeout(1000);
  assert.match(await log(),/rpc\/hakedis_bedelsiz .*"p_neden":"garanti".*LED/);
  // gönderilmiş hakediş salt okunur
  await p.goto('http://localhost:3111/hakedis/8',{waitUntil:'networkidle'});
  console.log('gönderilmiş: düğme sayısı',await p.getByRole('button',{name:/Kaydet|Kalem Ekle|Bedelsiz/}).count());
  assert.equal(await p.getByRole('button',{name:/Kaydet|Kalem Ekle|Bedelsiz/}).count(),0);
  // liste
  await p.goto('http://localhost:3111/hakedis',{waitUntil:'networkidle'});assert.ok(await p.getByRole('link',{name:'Kalemler'}).first().isVisible());
  console.log('GEÇTİ: hakediş kalemleri');
 }
 await ctx.close()}
await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,400));process.exit(1)})

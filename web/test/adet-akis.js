// Onaylı siparişte kalem adedini azaltma. Sahte sunucu (9999) ve dev (3111) açık olmalı. Veriler uydurmadır.
const assert=require('assert');const {chromium}=require(process.env.PLAYWRIGHT||'/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ctx=await b.newContext({viewport:{width:1440,height:1000}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const p=await ctx.newPage();const kon=[];p.on('pageerror',e=>kon.push(String(e)));p.on('console',m=>{if(m.type()==='error')kon.push(m.text())});
let bulundu=0;
for(const id of [1,3,5,6,7,8]){await p.goto('http://localhost:3111/siparis/'+id,{waitUntil:'networkidle'});const d=p.getByRole('button',{name:/adedini azalt/});if(!(await d.count()))continue;bulundu=id;
  await d.first().click();const g=p.getByRole('dialog');await g.waitFor();assert.match(await g.innerText(),/stoğa alınmaz/);
  await g.getByLabel(/Yeni Adet/).fill('1');await g.getByRole('button',{name:'Azalt'}).click();await p.getByText('Nedenini yaz.').first().waitFor().catch(async()=>{assert.ok(await g.isVisible(),'neden zorunlu olmalı')});
  await g.getByLabel(/Neden/).fill('Bayi vazgeçti');await g.getByRole('button',{name:'Azalt'}).click();await p.getByText(/Adet 1 oldu/).first().waitFor();await p.screenshot({path:'/tmp/gor/Adet.jpg',type:'jpeg',quality:80});break;}
assert.ok(bulundu,'onaylı siparişte adet azaltma düğmesi bulunamadı');
// taslak siparişte düğme yok
await p.goto('http://localhost:3111/siparis/2',{waitUntil:'networkidle'});assert.equal(await p.getByRole('button',{name:/adedini azalt/}).count(),0);
assert.deepStrictEqual(kon,[]);console.log('GEÇTİ: adet azaltma, sipariş',bulundu);await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,700));process.exit(1)});

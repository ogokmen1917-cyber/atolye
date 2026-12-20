// Üretim planı: sürükle-bırak + adet, telefon (takvim düğmesi), Geri Al. Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert=require('assert');
const {chromium}=require(process.env.PLAYWRIGHT||'/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ctx=await b.newContext({viewport:{width:1440,height:950}});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const p=await ctx.newPage();const kon=[];p.on('pageerror',e=>kon.push(String(e)));p.on('console',m=>{if(m.type()==='error')kon.push(m.text())});
await p.goto('http://localhost:3111/uretim/plan',{waitUntil:'networkidle'});
const kart=p.locator('aside li').filter({hasText:'Mobilya kesim merkezi'}).first();
const hucre=p.locator('[role=cell][aria-label^="Mobilya kesim merkezi, 22"]');
await kart.dragTo(hucre);await p.waitForTimeout(400);
const dlg=p.getByRole('dialog');console.log('pencere:',await dlg.locator('h2').innerText());
await dlg.getByLabel('Parça adedi').fill('4');await p.waitForTimeout(150);
await dlg.getByRole('button',{name:'Planla'}).click();await p.waitForTimeout(1500);
assert.match(await hucre.getAttribute('aria-label'),/: 4 \/ 10/);
console.log('hücre:',await hucre.getAttribute('aria-label'), '| havuz:', (await p.locator('aside li').allInnerTexts()).map(t=>t.replace(/\s+/g,' ').slice(0,60)));
// telefon/klavye yolu: kartın takvim düğmesi
await p.getByRole('button',{name:/^Taşı: SIP-15500 Fiyat Panosu Paneli, Metal/}).click();await p.waitForTimeout(300);
await p.getByRole('dialog').locator('select').selectOption({index:3});await p.getByRole('dialog').getByRole('button',{name:'Yarısı'}).click();
await p.getByRole('dialog').getByRole('button',{name:'Planla'}).click();await p.waitForTimeout(1500);
console.log('metal:',await p.locator('[role=cell][aria-label^="Metal kesim merkezi"]').evaluateAll(e=>e.map(x=>x.getAttribute('aria-label').split(': ')[1])));
await p.getByRole('button',{name:'Geri Al'}).click();await p.waitForTimeout(1500);
console.log('geri al sonrası metal:',await p.locator('[role=cell][aria-label^="Metal kesim merkezi"]').evaluateAll(e=>e.map(x=>x.getAttribute('aria-label').split(': ')[1])));
assert.match(await p.locator('[role=cell][aria-label^="Metal kesim merkezi"]').first().getAttribute('aria-label'),/: 12 \/ 20/);
assert.deepStrictEqual(kon,[]);console.log('GEÇTİ: üretim planı');await b.close()})();

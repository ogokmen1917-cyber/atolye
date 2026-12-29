// Montaj: planı onaylı siparişte sahaya çıkış günü, üretimin hazır olacağı günden önce seçilemez; pencere bunu söyler.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ctx=await b.newContext({viewport:{width:1440,height:800}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();
await p.goto('http://localhost:3111/montaj',{waitUntil:'networkidle',timeout:120000});
await p.getByRole('button',{name:'Ekip Ata'}).first().click();
const dg=p.getByRole('dialog');await dg.waitFor();const t=await dg.innerText();
const gun=new Date(Date.now()+2*86400000+3*3600000).toISOString().slice(0,10);
assert.equal(await dg.locator('input[type=date]').getAttribute('min'),gun,'tarih kutusunun alt sınırı hazır günü olmalı');
assert.ok(t.includes('daha erken bir gün seçilemez'),'pencere hazır gününü söylemeli');
assert.equal(t.split('İsteğe Bağlı').length-1,1,'"İsteğe Bağlı" etikette bir kez yazmalı');
// Menü: yönetici menüsü 1440 genişlikte yana kaymadan sığar, kısalan adın tam adı okunur
await p.keyboard.press('Escape');await dg.waitFor({state:'hidden'});const nav=p.getByRole('navigation',{name:'Modüller'});
assert.ok(await nav.evaluate(n=>n.scrollWidth<=n.clientWidth+1),'modül satırı sığmalı');
assert.equal(await nav.getByRole('link',{name:'İnsan Kaynakları'}).count(),1);
console.log('montaj hazır günü ve menü: tamam');await b.close();})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

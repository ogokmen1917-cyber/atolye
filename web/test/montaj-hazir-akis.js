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
// Bitti: ekip kartında ziyaret ve tutanak istemeden kapatır; montaj ve yönetici görür, saha görmez
const kart=p.getByRole('article',{name:'Ekip 1'}),cagri=async()=>(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/montaj_bitti'));
const eb=kart.getByRole('button',{expanded:false});if(await eb.count())await eb.click();assert.match(await kart.innerText(),/SIP-15826/);await kart.getByRole('button',{name:/^Bitti\s*: SIP-15826/}).click();await dg.waitFor();assert.equal(await dg.locator('input').count(),0,'hiçbir alan istemez');
await dg.getByRole('button',{name:'Evet, Bitti'}).click();await dg.waitFor({state:'hidden'});assert.equal((await cagri()).length,1);assert.match((await cagri())[0],/"p_siparis":1/);
// Seç ve Kapat: üretimdeki iş seçilemez; seçim kapanınca satır eski haline döner
const bek=p.getByRole('region',{name:'Ekip bekleyen işler'});assert.match(await bek.innerText(),/Siemens/,'satırın altında işin ne olduğu yazar');
await bek.getByRole('button',{name:'Seç ve Kapat'}).click();assert.ok(await bek.getByLabel('SIP-15834 seç').isDisabled(),'üretimi süren iş toplu kapatılmaz');assert.equal(await bek.getByRole('button',{name:'Ekip Ata'}).count(),0);assert.equal(await bek.getByRole('button',{name:'Hepsi Bitti'}).count(),0,'seçim yokken kapatılamaz');
await bek.getByRole('button',{name:'Vazgeç'}).click();await bek.getByRole('button',{name:'Ekip Ata'}).first().waitFor();
for(const [rol,n] of [['montaj',1],['saha',0]]){await fetch('http://localhost:9999/__rol?rol='+rol+'&kisi=1');const c2=await b.newContext({viewport:{width:390,height:844}});await c2.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const t2=await c2.newPage();await t2.goto('http://localhost:3111/montaj',{waitUntil:'networkidle'});assert.equal(await t2.getByRole('button',{name:/^Bitti\s*: SIP-15826/}).locator('visible=true').count(),n,rol+' telefonda Bitti');assert.equal(await t2.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await c2.close()}
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
console.log('montaj hazır günü ve menü: tamam');await b.close();})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

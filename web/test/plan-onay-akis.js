// Plan onay akışı, montajdaki Üretimden Gelecek sekmesi ve Ürün Durumu raporu.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const log=async()=>(await (await fetch('http://localhost:9999/__log')).json()).join('\n');
const ac=async(rol)=>{await fetch(`http://localhost:9999/__rol?rol=${rol}&kisi=1`);const c=await b.newContext({viewport:{width:1440,height:900}});await c.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);return c.newPage();};
// Sevkiyat: onay bekleyen planı onaylar, sebep yazmadan geri çeviremez
let p=await ac('sevkiyat');
await p.goto('http://localhost:3111/sevk/plan?g=tum',{waitUntil:'networkidle'});
assert.ok(await p.getByText('Onay Bekliyor').first().isVisible());assert.ok(await p.getByText('Planlanmadı').first().isVisible());
await p.getByRole('button',{name:'Geri Çevir'}).click();let d=p.getByRole('dialog');await d.waitFor();
await d.getByRole('button',{name:'Geri Çevir'}).click();await p.waitForTimeout(600);
assert.ok(!(await log()).includes('"p_adim":"geri"'),'sebepsiz geri çevrilmez');
await d.locator('textarea').fill('Araç yok, 29 Aralık olsun');await d.getByRole('button',{name:'Geri Çevir'}).click();await p.waitForTimeout(1000);
assert.match(await log(),/rpc\/plan_durum_degis .*"p_siparis":1,"p_adim":"geri","p_not":"Araç yok, 29 Aralık olsun"/);
await p.goto('http://localhost:3111/sevk/plan?g=tum',{waitUntil:'networkidle'});
await p.getByRole('button',{name:'Onayla'}).click();d=p.getByRole('dialog');await d.waitFor();await d.getByRole('button',{name:'Onayla'}).click();await p.waitForTimeout(1000);
assert.match(await log(),/rpc\/plan_durum_degis .*"p_adim":"onayla","p_not":null/);
console.log('sevkiyat: onay ve geri çevirme tamam');
// Montaj: onay düğmesi görmez; üretimden gelecek işleri görür
p=await ac('montaj');
await p.goto('http://localhost:3111/sevk/plan?g=tum',{waitUntil:'networkidle'});
assert.equal(await p.getByRole('button',{name:/^Onayla$|Geri Çevir/}).count(),0);
await p.goto('http://localhost:3111/montaj?g=uretim',{waitUntil:'networkidle'});
const satir=p.locator('main [role=table] [role=row]').filter({hasText:'SIP-15834'});
assert.match(await satir.innerText(),/9 \/ 14/);assert.match(await satir.innerText(),/Mobilya Kesim Merkezi · 4/);assert.match(await satir.innerText(),/Planlanmadı/);
assert.equal(await satir.getByRole('link',{name:'Plana Al'}).getAttribute('href'),'/sevk/plan?g=tum&q=SIP-15834');
console.log('montaj: üretimden gelecek tamam');
// Ürün Durumu raporu
p=await ac('satis');
await p.goto('http://localhost:3111/rapor/urun-durum',{waitUntil:'networkidle'});
await p.getByRole('link',{name:'OP0003 ürün durumu'}).click();await p.waitForURL(/u=100/);
const kutu=async ad=>(await p.locator('dl div').filter({hasText:ad}).locator('dd').first().innerText()).trim();
assert.equal(await kutu('Sipariş Edilen'),'10');assert.equal(await kutu('Üretimde'),'2');assert.equal(await kutu('Hazır, Sevk Bekliyor'),'4');
assert.match(await p.locator('main [role=table]').innerText(),/SIP-15834[\s\S]*Üretimde/);
assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await p.goto('http://localhost:3111/rapor/urun-durum?q=duvar',{waitUntil:'networkidle'});assert.ok(await p.getByRole('link',{name:'OP0011 ürün durumu'}).isVisible());
console.log('GEÇTİ: plan onay, üretimden gelecek, ürün durumu');
await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,400));process.exit(1)})

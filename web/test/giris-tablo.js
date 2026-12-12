// Giriş tablosu: klavyeyle gezme, Excel'den yapıştırma, yazım hatası, geri alma, biçim düzeltme. Hakediş kalemleri ekranında denenir.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ctx=await b.newContext({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write']});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const p=await ctx.newPage();await p.goto('http://localhost:3111/hakedis/6',{waitUntil:'networkidle'});
const m1=p.getByLabel('OPET YENİ Kanopi Alın Kaplaması miktarı'),f1=p.getByLabel('OPET YENİ Kanopi Alın Kaplaması birim fiyatı');
const m2=p.getByLabel('OPET Kanopi Alın Arka Düz Alın miktarı'),f2=p.getByLabel('OPET Kanopi Alın Arka Düz Alın birim fiyatı');
const f4=p.getByLabel('OPET Nakliye (tek yön) birim fiyatı');
const toplam=()=>p.locator('.fixed b').first().innerText();
// kayıtlı değerler kutuda tek biçimde durur
assert.equal(await f1.inputValue(),'1500,00');assert.equal(await m2.inputValue(),'74,5');assert.equal(await f4.inputValue(),'33,50');
// Enter alt satırın aynı sütununa geçer; çıkarılmış (kilitli) satır atlanır
await f1.focus();await p.keyboard.press('Enter');assert.ok(await f2.evaluate(e=>e===document.activeElement),'Enter alt hücreye geçmeli');
await p.keyboard.press('Enter');assert.ok(await f4.evaluate(e=>e===document.activeElement),'kilitli satır atlanmalı');
await p.keyboard.press('ArrowUp');assert.ok(await f2.evaluate(e=>e===document.activeElement),'yukarı ok üst hücreye geçmeli');
// yazım: biçim düzeltme ve değişmedi sayılma
await f1.fill('1500');await m1.focus();assert.equal(await f1.inputValue(),'1500,00');
assert.ok(await p.getByRole('button',{name:/Gönderildi/}).isVisible(),'aynı değer değişiklik sayılmaz');
// belirsiz yazım hata verir, toplamdan düşer, kaydetmeyi durdurur
await f1.fill('1500.5');await m1.focus();
assert.equal(await f1.getAttribute('aria-invalid'),'true');assert.ok(await p.getByText('Ondalık için virgül kullan: 1500,5').isVisible());
assert.match(await toplam(),/16\.080,00/); // yalnız 480 × 33,50
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForTimeout(300);
assert.ok(await p.getByText(/satırda miktar ya da fiyat okunamıyor/).isVisible(),'hatalı hücreyle kaydedilmemeli');
assert.ok(!(await (await fetch('http://localhost:9999/__log')).json()).join('\n').includes('rpc/hakedis_kalem_kaydet'),'RPC çağrılmamalı');
// Esc kayıtlı değere döndürür
await f1.focus();await p.keyboard.press('Escape');assert.equal(await f1.inputValue(),'1500,00');assert.match(await toplam(),/19\.080,00/);
// Excel'den iki satır iki sütun yapıştırma: miktar ve fiyat, bulunulan hücreden başlar
await p.evaluate(()=>navigator.clipboard.writeText('3\t1.250,75\r\n80\t12,5\r\n'));
await m1.focus();await p.keyboard.press('Control+V');await p.waitForTimeout(200);
assert.equal(await m1.inputValue(),'3');assert.equal(await f1.inputValue(),'1.250,75');assert.equal(await m2.inputValue(),'80');assert.equal(await f2.inputValue(),'12,5');
assert.match(await toplam(),/20\.832,25/); // 3 × 1.250,75 + 80 × 12,50 + 480 × 33,50 = 3.752,25 + 1.000 + 16.080
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForTimeout(1200);
const L=(await (await fetch('http://localhost:9999/__log')).json()).filter(x=>x.includes('rpc/hakedis_kalem_kaydet')).pop();
const sat=JSON.parse(L.slice(L.indexOf('{'))).p_satirlar;
assert.deepEqual(sat,[{id:1,miktar:3,birim_fiyat:1250.75,dahil:true,aciklama:''},{id:2,miktar:80,birim_fiyat:12.5,dahil:true,aciklama:''}]);
await p.screenshot({path:'/tmp/hk-m.png',fullPage:true});
console.log('GEÇTİ: giriş tablosu');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,500));process.exit(1)})

// Personel kartında maaş bölümü: net ve brüt açılımı, sabit tutulanı değiştirme. Sahte sunucu (9999) ve dev (3111) açık olmalı. Veriler uydurmadır.
const assert=require('assert');const {chromium}=require(process.env.PLAYWRIGHT||'/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ctx=await b.newContext({viewport:{width:1440,height:1000}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const p=await ctx.newPage();const kon=[];p.on('pageerror',e=>kon.push(String(e)));p.on('console',m=>{if(m.type()==='error')kon.push(m.text())});
await p.goto('http://localhost:3111/ik/personel/2',{waitUntil:'networkidle'});const m=p.getByRole('region',{name:'Maaş'});await m.waitFor();
// net 45.000 sabit: tutarlar içinde bulunulan yılın oranlarıyla bordro.ts'ten gelir; yıl neti 540.000
const {nettenBrute}=await import('../src/lib/bordro.ts');const ocak=nettenBrute(+new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}).slice(0,4),45000)[0];const yaz=(x)=>x.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});const BRUT=yaz(ocak.brut),VERGI=yaz(ocak.gelirVergisi);
// döküm kapalı gelir: özet satırında yıl toplamı okunur, tablo tıklanınca açılır
assert.equal(await m.getByRole('row').count(),0,'tablo kapalı gelmeli');assert.match(await m.innerText(),/540\.000,00/);await m.getByText('12 Ayın Dökümü').click();
const t=await m.innerText();assert.match(t,/45\.000,00/);assert.ok(t.includes(BRUT),BRUT);assert.ok(t.includes(VERGI),VERGI);assert.match(t,/540\.000,00/);assert.match(t,/%15[\s\S]*%20[\s\S]*%27/);
assert.equal(await m.getByRole('row').count(),14,'başlık, 12 ay ve yıl satırı');
// brüt sabit: her ay brüt 56.703,61, net aşağı iner
await m.getByRole('navigation',{name:'Sabit tutulan'}).getByRole('link',{name:'Brüt'}).click();await p.waitForURL(/m=brut/);await p.waitForTimeout(300);
const r=await m.getByRole('row').nth(12).innerText();assert.match(r,new RegExp(BRUT.replace('.','\\.')));assert.doesNotMatch(r,/45\.000,00/,'Aralıkta net 45.000 olmamalı');
// Maaşı Değiştir: net ve geçerlilik tarihi ister
await m.getByRole('button',{name:'Maaşı Değiştir'}).click();const d=p.getByRole('dialog');await d.waitFor();assert.equal(await d.getByLabel(/Net Maaş/).inputValue(),'45000');assert.ok(await d.getByLabel(/Geçerlilik Tarihi/).inputValue());
await d.getByLabel(/Net Maaş/).fill('abc');await d.getByRole('button',{name:/Kaydet|Onayla|Tamam/}).last().click();await p.getByText('Net maaşı sayı olarak yaz.').first().waitFor();await p.keyboard.press('Escape');
await m.scrollIntoViewIfNeeded();await p.screenshot({path:'/tmp/gor/Maas.jpg',type:'jpeg',quality:82});
assert.deepStrictEqual(kon,[]);console.log('GEÇTİ: maaş');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,700));process.exit(1)});

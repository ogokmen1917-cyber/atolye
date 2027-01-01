// Sevk ve Montaj Planı: tablo, hücreye yazma (proje türü, açıklama, ekip, sevk ve montaj günleri), Excel'den yapıştırma,
// e-posta için kopyalama, salt okuma rolü, Sevkiyat ve Takvim'e yansıma, telefon notu, yazı seti.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h},permissions:['clipboard-read','clipboard-write']});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});p.on('pageerror',e=>p.hatalar.push(String(e)));return p};
const U='http://localhost:3111',S='http://localhost:9999';const log=async()=>(await (await fetch(S+'/__log')).json());
const plan=async()=>(await log()).filter(x=>/rpc\/plan_yaz/.test(x)).map(x=>JSON.parse(x.slice(x.indexOf('{'))));
await fetch(S+'/__rol?rol=yonetici&kisi=1');
const p=await ac(1440,900);
// ── Tablo: Tümü görünümünde iki açık montaj işi; günü verilmemiş olan üstte, malzemesi gitmiş montaj işi en sonda
await p.goto(U+'/sevk/plan?v=tablo&g=tum',{waitUntil:'networkidle'});const T=p.getByRole('table',{name:'Sevk ve montaj planı'});
const t=await T.innerText();assert.match(t,/Sevk Tarihi Verilmemiş[\s\S]*SIP-15834[\s\S]*Malzemesi Gitti, Montajda[\s\S]*SIP-15826/);
assert.equal(await p.getByRole('navigation',{name:/Sevkiyat ekranları/}).getByRole('link',{name:'Plan'}).getAttribute('aria-current'),'page');
// ── Hücreye yazma: çıkınca kaydedilir, aynı değer tekrar gönderilmez
const aci=p.getByLabel('SIP-15834 açıklama');await aci.fill('Kahve kolonları kurulumu');await aci.press('Enter');
await p.waitForFunction(async()=>true);await p.waitForTimeout(800);
let P=await plan();assert.deepEqual(P.map(x=>[x.p_siparis,x.p_alan,x.p_deger]),[[3,'aciklama','Kahve kolonları kurulumu']]);assert.ok(P[0].p_islem);
await p.getByLabel('SIP-15834 açıklama').click();await p.getByLabel('SIP-15834 ekip').focus();assert.equal(await p.getByLabel('SIP-15834 proje türü').count(),0,'proje türü sütunu ekranda olmamalı');await p.waitForTimeout(400);assert.equal((await plan()).length,1,'değişmeyen hücre gönderilmez');
await p.getByLabel('SIP-15834 ekip').selectOption({label:'Ekip 2'});await p.waitForTimeout(600);
await p.getByLabel('SIP-15834 sevk tarihi').fill('2026-12-16');/* takvimden seçim: Enter'a basmadan ve kutudan çıkmadan kaydedilir */await p.getByText(/SIP-15834: sevk günü 16 Aralık Çarşamba/).waitFor();await p.waitForTimeout(900);
P=await plan();assert.deepEqual(P.slice(1).map(x=>[x.p_alan,x.p_deger]),[['ekip','2'],['sevk_plan','2026-12-16']],'tarih bir kez gider');
// sayfa yenilenince yazılan görünür; sevk günü verilen iş kendi gününe geçer
await p.reload({waitUntil:'networkidle'});assert.match(await T.innerText(),/16 Aralık Çarşamba[\s\S]*SIP-15834/);assert.equal(await p.getByLabel('SIP-15834 açıklama').inputValue(),'Kahve kolonları kurulumu');
assert.equal(await p.getByLabel('SIP-15834 ekip').inputValue(),'2');
// ── Excel'den Yapıştır: önizleme, sonra yalnız değişen alanlar yazılır
await p.getByRole('button',{name:'Yapıştır'}).click();const d=p.getByRole('dialog');await d.waitFor();
await d.getByLabel('Excel satırları').fill('SIPNO\tBAYİ\tİL\tPROJE TÜRÜ\tDURUM\tAÇIKLAMA\tEKİP\tSEVK TARİHİ\tMONTAJ BAŞLAMA\n'
 +'sip-15826\tKızılay\tAnkara\tBakım\tPlanlama\t\tEkip 1\t07.12.2026\t08.12.2026\n'
 +'SIP-99999\tYok\tKonya\tBakım\t\t\tEkip 1\t07.12.2026\t\n'
 +'SIP-15834\tX\tİzmir\t\t\t\tMurat Ekibi\t\t\n'
 +'SIP-15834\tX\tİzmir\t\t\t\t\t31.02.2026\t');
const on=await d.getByRole('table',{name:'Aktarım önizlemesi'}).innerText();
assert.match(on,/SIP-15826[\s\S]*Yazılacak: proje türü, sevk 7 Ara, montaj 8 Ara/);assert.match(on,/SIP-99999[\s\S]*Planda yok/);assert.match(on,/"Murat Ekibi" ekip listesinde yok/);assert.match(on,/Sevk tarihi okunamadı/);
await d.getByRole('button',{name:'1 Satırı Aktar'}).click();await d.waitFor({state:'hidden'});
P=await plan();assert.deepEqual(P.slice(3).map(x=>[x.p_siparis,x.p_alan,x.p_deger]),[[1,'proje_turu','Bakım'],[1,'sevk_plan','2026-12-07'],[1,'randevu','2026-12-08']]);
// ── E-posta için kopyala: tablo sütunlarıyla panoya
await p.getByRole('button',{name:'E-posta İçin Kopyala'}).click();await p.waitForTimeout(400);
const pano=await p.evaluate(()=>navigator.clipboard.readText());assert.match(pano,/^Sevk ve Montaj Planı · [\s\S]*No\tBayi\tİl \/ İlçe\tProje Türü[\s\S]*SIP-15826/);
// ── Yazı seti ve taşma
const yazi=await p.evaluate(()=>[...new Set([...document.querySelectorAll('main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>getComputedStyle(e).fontFamily.split(',')[0].replace(/"/g,'')))]);
assert.deepEqual(yazi.filter(a=>!['Space Grotesk','IBM Plex Mono'].includes(a)),[]);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'sayfa yana taşmamalı');
// ── Sevkiyat: plan günü sütunu
await p.goto(U+'/sevk',{waitUntil:'networkidle'});assert.match(await p.locator('main').innerText(),/Sevk Planı/);
// ── Takvim: sevk günü türü
await p.goto(U+'/takvim?t=2026-12-13',{waitUntil:'networkidle'});assert.ok(await p.getByRole('link',{name:/^Sevk/}).or(p.getByRole('button',{name:/^Sevk/})).count()>=1,'takvimde Sevk süzgeci olmalı');
assert.deepEqual(p.hatalar,[]);console.log('masaüstü hata',p.hatalar);
// ── Satış rolü: okur, yazamaz
await fetch(S+'/__rol?rol=satis&kisi=1');const r=await ac(1440,900);await r.goto(U+'/sevk/plan?v=tablo&g=tum',{waitUntil:'networkidle'});
assert.equal(await r.locator('main table input, main table select').count(),0);assert.equal(await r.getByRole('button',{name:'Yapıştır'}).count(),0);assert.match(await r.locator('main').innerText(),/Planı sevkiyat ve montaj sorumluları yazar/);
// ── Telefon: pano telefonda da açılır, günler alt alta dizilir
await fetch(S+'/__rol?rol=montaj&kisi=1');const m=await ac(390,844);await m.goto(U+'/sevk/plan',{waitUntil:'networkidle'});assert.ok(!/bilgisayarda ya da tablette/i.test(await m.locator('main').innerText()));assert.ok(await m.getByRole('region',{name:'Haftanın sevkleri'}).isVisible());assert.ok(await m.getByRole('region',{name:'Sevke hazır, günü olmayan işler'}).isVisible());
assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
console.log('GEÇTİ: plan tablosu, hücreye yazma, yapıştırma, e-posta, yetki, sevkiyat, takvim, telefon');await b.close();
})().catch(e=>{console.log('KALDI',e.message.slice(0,1500));process.exit(1)});

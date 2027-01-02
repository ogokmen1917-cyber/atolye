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
// Mock'ta sevk günü geçmişte kalmasın diye gün bugüne göre hesaplanır.
const bug=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});const ek=(n)=>new Date(Date.parse(bug+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const gunAy=g=>new Date(g+'T00:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'long',timeZone:'UTC'}),gunAdi=g=>new Date(g+'T00:00:00Z').toLocaleDateString('tr-TR',{weekday:'long',timeZone:'UTC'});
// ── Bütün günler: günü olmayan iş açık listede; malzemesi gitmiş iş planda yer tutmaz, aranınca bulunur
await p.goto(U+'/sevk/plan?v=tablo&g=tum',{waitUntil:'networkidle'});const T=p.getByRole('table',{name:'Sevk planı'}),Y=p.getByRole('list',{name:'Günü olmayan işler'});
assert.match(await Y.innerText(),/Kartal Dtm Merkez Avm/i);assert.doesNotMatch(await p.locator('main').innerText(),/Kızılay/);
assert.equal(await p.getByRole('navigation',{name:/Sevkiyat ekranları/}).getByRole('link',{name:'Plan'}).getAttribute('aria-current'),'page');
await p.getByLabel('Planda ara').fill('15826');await p.getByLabel('Planda ara').press('Enter');await p.waitForURL(/q=15826/);await p.getByRole('region',{name:'Malzemesi gitmiş işler'}).waitFor();assert.match(await p.getByRole('region',{name:'Malzemesi gitmiş işler'}).innerText(),/Kızılay/);
await p.goto(U+'/sevk/plan?v=tablo&g=tum',{waitUntil:'networkidle'});
// ── İşe dokununca pencere: eksikler, ekip, günler; yalnız değişen alan kaydedilir
const ac15=async()=>{await p.getByRole('button',{name:/Kartal Dtm/i}).first().click();await p.getByRole('dialog').waitFor()};await ac15();
assert.match(await p.getByRole('dialog').innerText(),/14 parçadan 9 hazır[\s\S]*Eksikler[\s\S]*Teşhir Standı/);assert.ok(await p.getByRole('button',{name:'Planı kaydet'}).isDisabled());
await p.getByLabel('SIP-15834 açıklama').fill('Kahve kolonları kurulumu');await p.getByLabel('SIP-15834 ekip').selectOption({label:'Ekip 2'});
await p.getByLabel('SIP-15834 sevk günü').fill(ek(3));await p.getByLabel('SIP-15834 montaj hedefi').fill(ek(1));await p.getByRole('button',{name:'Planı kaydet'}).click();
await p.getByText('Montaj hedefi sevk gününden önce olamaz.').waitFor();assert.equal((await plan()).length,0,'yanlış gün kaydedilmez');
await p.getByLabel('SIP-15834 montaj hedefi').fill('');await p.getByRole('button',{name:'Planı kaydet'}).click();await p.getByText('SIP-15834: sevk günü '+gunAy(ek(3))).waitFor();await p.getByRole('dialog').waitFor({state:'hidden'});
let P=await plan();assert.deepEqual(P.map(x=>[x.p_siparis,x.p_alan,x.p_deger]),[[3,'aciklama','Kahve kolonları kurulumu'],[3,'ekip','2'],[3,'sevk_plan',ek(3)]]);assert.ok(P[0].p_islem);
// kaydedilen iş kendi gününün altına geçer
await p.reload({waitUntil:'networkidle'});const t=await T.innerText();assert.ok(t.includes(gunAdi(ek(3)))&&t.includes(gunAy(ek(3))),t);assert.match(t,/Kahve Kolonları Kurulumu[\s\S]*Ekip 2[\s\S]*5 parça eksik/);
// ── PDF iner, gerçek PDF'tir; yazdırınca menü ve düğmeler kağıda girmez
const [ind]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'PDF'}).click()]);assert.match(ind.suggestedFilename(),/^Sevk Plani .*\.pdf$/);
const pdf=require('fs').readFileSync(await ind.path());assert.equal(pdf.subarray(0,5).toString(),'%PDF-');assert.ok(pdf.length>10000);
await p.emulateMedia({media:'print'});assert.ok(await T.isVisible());assert.equal(await p.getByRole('button',{name:'PDF'}).isVisible(),false);assert.equal(await p.getByLabel('Planda ara').isVisible(),false);await p.emulateMedia({media:'screen'});
// ── Excel'den Yapıştır: önizleme, sonra yalnız değişen alanlar yazılır
await p.getByRole('button',{name:'Paylaş'}).click();await p.getByRole('button',{name:"Excel'den yapıştır"}).click();const d=p.getByRole('dialog');await d.waitFor();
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
await p.getByRole('button',{name:'Paylaş'}).click();await p.getByRole('button',{name:'E-posta için kopyala'}).click();await p.waitForTimeout(400);
const pano=await p.evaluate(()=>navigator.clipboard.readText());assert.match(pano,/^Sevk Planı · Bütün günler[\s\S]*Sevk günü\tİstasyon\tSipariş[\s\S]*SIP-15834/);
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
await r.getByRole('button',{name:/Kartal Dtm/i}).first().click();await r.getByRole('dialog').waitFor();assert.equal(await r.getByRole('dialog').locator('input,select,textarea').count(),0);assert.equal(await r.getByRole('button',{name:'Planı kaydet'}).count(),0);await r.keyboard.press('Escape');
await r.getByRole('button',{name:'Paylaş'}).click();assert.equal(await r.getByRole('button',{name:"Excel'den yapıştır"}).count(),0);
// ── Telefon: pano telefonda da açılır, günler alt alta dizilir
await fetch(S+'/__rol?rol=montaj&kisi=1');const m=await ac(390,844);await m.goto(U+'/sevk/plan',{waitUntil:'networkidle'});assert.ok(!/bilgisayarda ya da tablette/i.test(await m.locator('main').innerText()));assert.ok(await m.getByRole('region',{name:'Haftanın sevkleri'}).isVisible());assert.ok(await m.getByRole('region',{name:'Sevke hazır, günü olmayan işler'}).isVisible());
assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
await m.goto(U+'/sevk/plan?v=tablo&g=tum',{waitUntil:'networkidle'});assert.equal(await m.getByRole('table',{name:'Sevk planı'}).isVisible(),false);assert.ok(await m.getByRole('region',{name:gunAdi(ek(3))+' '+gunAy(ek(3))}).isVisible());assert.equal(await m.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
console.log('GEÇTİ: plan tablosu, hücreye yazma, yapıştırma, e-posta, yetki, sevkiyat, takvim, telefon');await b.close();
})().catch(e=>{console.log('KALDI',e.message.slice(0,1500));process.exit(1)});

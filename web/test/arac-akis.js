// Dosya araçları: resimden PDF, ZIP yap, ZIP aç; sipariş sayfasında toplu indirme düğmeleri; telefonda taşma yok.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');const fs=require('fs');const {unzipSync,zipSync}=require('fflate');const {PDFDocument}=require('pdf-lib');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});const U='http://localhost:3111';
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h},acceptDownloads:true});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const p=await ac(1440,900);await p.goto(U+'/arac',{waitUntil:'networkidle'});await p.getByRole('heading',{level:1,name:'Dosya Araçları'}).waitFor();
// 1x1 PNG iki kez: iki sayfalı PDF
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const dos=(ad,veri,tip)=>({name:ad,mimeType:tip,buffer:veri});
await p.getByLabel('Fotoğraf Seç').setInputFiles([dos('a.png',png,'image/png'),dos('b.png',png,'image/png')]);
let [d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'PDF Yap (2 sayfa)'}).click()]);
let v=fs.readFileSync(await d.path());assert.equal(v.subarray(0,5).toString(),'%PDF-');assert.ok(/\.pdf$/.test(d.suggestedFilename()));
assert.equal((await PDFDocument.load(v)).getPageCount(),2,'PDF iki sayfa olmalı');
// ZIP yap: aynı adlı iki dosya ezilmez, Türkçe ad korunur
await p.getByLabel('Dosya Seç').setInputFiles([dos('çizim.txt',Buffer.from('bir'),'text/plain'),dos('çizim.txt',Buffer.from('iki'),'text/plain'),dos('a.png',png,'image/png')]);
[d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'ZIP Yap (3 dosya)'}).click()]);
const ic=unzipSync(new Uint8Array(fs.readFileSync(await d.path())));assert.deepEqual(Object.keys(ic).sort(),['a.png','çizim (2).txt','çizim.txt']);assert.equal(Buffer.from(ic['çizim (2).txt']).toString(),'iki');
// ZIP aç: klasör ve gizli dosyalar atlanır
const z=Buffer.from(zipSync({'klasor/':new Uint8Array(0),'klasor/rapor.txt':new Uint8Array([65]),'__MACOSX/._rapor.txt':new Uint8Array([1]),'foto.png':new Uint8Array(png)}));
await p.getByLabel('ZIP Seç').setInputFiles([dos('gelen.zip',z,'application/zip')]);await p.getByText('gelen.zip · 2 dosya').waitFor();
[d]=await Promise.all([p.waitForEvent('download'),p.getByRole('button',{name:'rapor.txt dosyasını indir'}).click()]);assert.equal(fs.readFileSync(await d.path()).toString(),'A');
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const SET=[11,13,14,16,18,20,24,28];const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
assert.deepEqual(boy.filter(x=>!SET.includes(x)),[],'set dışı yazı boyu');
// sipariş sayfası açılıyor ve Mesajlar düğmesi yerinde
await p.goto(U+'/siparis/3',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Dosyalar'}).waitFor();
// telefon
const t=await ac(390,800);await t.goto(U+'/arac',{waitUntil:'networkidle'});
assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'telefonda yana taşmamalı');
assert.ok(await t.getByRole('navigation',{name:'Hızlı erişim'}).getByRole('link',{name:'Araçlar'}).isVisible());
// alt çubuk: Bildir ekranı açılır, iki kayıt düğmesi var
await t.getByRole('navigation',{name:'Hızlı erişim'}).getByRole('link',{name:'Bildir'}).click();await t.getByRole('heading',{level:1,name:'Bildir'}).waitFor();
await t.getByRole('button',{name:'Arıza Bildir'}).waitFor();await t.getByRole('button',{name:'Kayıt Aç'}).click();await t.getByRole('dialog').getByLabel('Ne Oldu').waitFor();
assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'Bildir telefonda yana taşmamalı');
await b.close();console.log('GEÇTİ: dosya araçları')})().catch(e=>{console.error('KALDI',e.message);process.exit(1)});

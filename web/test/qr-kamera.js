// QR okutma uçtan uca: tarayıcıya sahte kamera olarak bir etiket görüntüsü verilir; ekran kodu okuyup parça sayfasını açmalıdır.
// Etiket, uygulamanın bastığı adresle aynı biçimde üretilir. Tarayıcının kendi okuyucusu kapatılarak jsQR yolu da denenir.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');const {execFileSync}=require('child_process');const QRCode=require('qrcode');const fs=require('fs');
(async()=>{
const KOD='00000000-0000-4000-8000-000000000105';
await QRCode.toFile('/tmp/qr-etiket.png','https://atolye2-next.netlify.app/oku/'+KOD,{width:300,margin:4});
// 640x480 beyaz zemine etiketi ortalar; kamera görüntüsü gibi 2 saniyelik döngü.
execFileSync('ffmpeg',['-y','-loglevel','error','-loop','1','-i','/tmp/qr-etiket.png','-t','2','-r','10','-vf','pad=640:480:(ow-iw)/2:(oh-ih)/2:white','-pix_fmt','yuv420p','/tmp/qr-etiket.y4m']);
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const b=await chromium.launch({executablePath:process.env.CHROME,args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/tmp/qr-etiket.y4m']});
for(const yol of ['tarayıcının okuyucusu ya da jsQR','yalnız jsQR']){
 const ctx=await b.newContext({viewport:{width:390,height:844},permissions:['camera']});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
 if(yol==='yalnız jsQR')await ctx.addInitScript(()=>{delete window.BarcodeDetector});
 const p=await ctx.newPage();const hata=[];p.on('console',m=>{if(m.type()==='error')hata.push(m.text().slice(0,200))});
 await p.goto('http://localhost:3111/oku',{waitUntil:'networkidle'});const yerli=await p.evaluate(()=>'BarcodeDetector' in window);
 await p.getByRole('button',{name:'Kamerayı Aç'}).click();await p.waitForURL('**/oku/'+KOD,{timeout:15000});await p.getByRole('heading',{name:'Teşhir Standı'}).waitFor();
 assert.deepEqual(hata,[]);console.log('okundu:',yol,'· BarcodeDetector',yerli?'var':'yok');await ctx.close();}
// kamera izni verilmezse ne yapılacağı söylenir
const c2=await (await chromium.launch({executablePath:process.env.CHROME,args:['--use-fake-device-for-media-stream']})).newContext({viewport:{width:390,height:844},permissions:[]});await c2.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const q=await c2.newPage();await q.goto('http://localhost:3111/oku',{waitUntil:'networkidle'});await q.getByRole('button',{name:'Kamerayı Aç'}).click();await q.getByText(/Kamera izni verilmedi|kamera açılamadı/).waitFor({timeout:10000});await q.getByRole('button',{name:'Tekrar Dene'}).waitFor();
console.log('GEÇTİ: QR kamera');process.exit(0)})().catch(e=>{console.error('KALDI',e.message.slice(0,700));process.exit(1)})

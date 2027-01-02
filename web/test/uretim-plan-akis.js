// Plan Tahtası: bekleyen siparişi güne sürükle (rota kapasiteyle yerleşir), çubuğu pencereden kaydır, çubuğu havuza sürükle.
// Sahte sunucu (9999) ve dev (3111) açık olmalı.
const assert=require('assert');
const {chromium}=require(process.env.PLAYWRIGHT||'/opt/npm-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome'});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64');
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
const ctx=await b.newContext({viewport:{width:1440,height:950}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);
const p=await ctx.newPage();const kon=[];p.on('pageerror',e=>kon.push(String(e)));p.on('console',m=>{if(m.type()==='error')kon.push(m.text())});
await p.goto('http://localhost:3111/uretim/plan',{waitUntil:'networkidle'});
const cubuk=(re)=>p.locator(`section[aria-label="Plan tahtası"] button[aria-label*="${re}"]`);
assert.equal(await cubuk('SIP-15500 · Metal kesim merkezi: 12 parça').count(),1,'planlı çubuk görünmeli');
console.log('bekleyen:',(await p.locator('aside li').allInnerTexts()).map(t=>t.replace(/\s+/g,' ')));
// 0) Karttaki Planla: gün seçici kartın içinde açılır, tahmini bitişi gösterir; bölüm yükü tek satır, istenince açılır
const k93=p.locator('aside li').filter({hasText:'SIP-15493'});assert.match(await k93.innerText(),/adım · \d+ bölüm/);
await k93.getByRole('button',{name:'SIP-15493 planla'}).click();assert.match(await k93.innerText(),/Hangi gün başlasın\?[\s\S]*Tahmini bitiş/);
assert.ok(await k93.getByRole('combobox',{name:'SIP-15493 başlangıç günü'}).isVisible());await k93.getByRole('button',{name:'Vazgeç'}).click();
const tahta=p.locator('section[aria-label="Plan tahtası"]');assert.match(await tahta.innerText(),/Bölüm Yükü[\s\S]*Kapasiteyi/i);assert.ok(!/\/gün/.test(await tahta.innerText()),'bölüm yükü kapalı gelir');
await tahta.getByRole('button',{name:/bölümü göster/}).click();assert.match(await tahta.innerText(),/\/gün/);await tahta.getByRole('button',{name:'Gizle'}).click();
// 1) Bekleyen siparişi Salı sütununa bırak
const sali=p.locator('section[aria-label="Plan tahtası"] .sticky.top-0 > div').nth(5);
await p.locator('aside li').filter({hasText:'SIP-15493'}).locator('button').first().dragTo(sali);await p.waitForTimeout(1800);
const yeni=await p.locator('[aria-label^="SIP-15493 · "]').evaluateAll(e=>e.map(x=>x.getAttribute('aria-label')));
console.log('yerleşen:',yeni);
assert.ok(yeni.some(x=>/Mobilya kesim merkezi: 6 parça, \d+ \S+/.test(x))&&yeni.some(x=>/Ahşap tezgahları: 6 parça/.test(x)));
assert.equal(await p.locator('aside li').filter({hasText:'SIP-15493'}).count(),0,'bekleyenden çıkmalı');
// 2) Çubuğa dokun, 1 gün sonraya kaydır
await cubuk('SIP-15500 · Metal kesim merkezi').click();await p.getByRole('dialog').getByRole('button',{name:/1 Gün Sonraya/}).click();await p.waitForTimeout(1800);
const metal=await cubuk('SIP-15500 · Metal kesim merkezi').getAttribute('aria-label');console.log('kaydırılan:',metal);
// 3) Çubuğu havuza sürükle
await cubuk('SIP-15500 · Metal kesim merkezi').dragTo(p.locator('aside'));await p.waitForTimeout(1800);
assert.equal(await cubuk('SIP-15500 · Metal kesim merkezi').count(),0,'havuza dönmeli');
console.log('isi haritası:',(await p.locator('[title^="Mobilya kesim merkezi"]').allInnerTexts()).join(' '));
await p.screenshot({path:'/tmp/plan-tahtasi.png',fullPage:true});
// 4) Usta sürükleyemez, pencerede düğme yok
await fetch('http://localhost:9999/__rol?rol=usta&kisi=1');await p.reload({waitUntil:'networkidle'});
if(await p.locator('[aria-label^="SIP-15493 · "]').count()){await p.locator('[aria-label^="SIP-15493 · "]').first().click();assert.equal(await p.getByRole('dialog').getByRole('button',{name:/Gün/}).count(),0);}
await fetch('http://localhost:9999/__rol?rol=yonetici&kisi=1');
assert.deepStrictEqual(kon,[]);// ── Planı Onayla: pencere planlı siparişleri hazır günü ve terminiyle listeler; onay Sevkiyat'a gider
await p.goto('http://localhost:3111/uretim/plan',{waitUntil:'networkidle'});await p.getByRole('button',{name:'Planı Onayla'}).click();const od=p.getByRole('dialog');await od.waitFor();
assert.match(await od.innerText(),/hazır olacağı gün[\s\S]*SIP-/);assert.ok(await od.getByRole('checkbox').count()>=1);await p.screenshot({path:'/tmp/gor/Plan_onay.jpg',type:'jpeg',quality:82});
const ob=od.getByRole('button',{name:/Siparişi Onayla|Sipariş Seç/});if(await ob.isEnabled()){await ob.click();await p.getByText(/planı onaylandı/).first().waitFor();}else{await p.keyboard.press('Escape');}
await p.goto('http://localhost:3111/sevk?g=hazirlanan',{waitUntil:'networkidle'});assert.equal(await p.getByRole('button',{name:/^Üretimde/}).getAttribute('aria-pressed'),'true');
console.log('GEÇTİ: plan tahtası');await b.close()})();

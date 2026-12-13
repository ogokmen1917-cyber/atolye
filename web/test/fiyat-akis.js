// Fiyat listeleri: taslağa fiyat girme, fark, toplu zam, hatalı yazım, ürün çıkarma, sayfalama, kaydetme, yürürlüğe alma, zam listesi açma, yetki.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const log=async()=>(await (await fetch('http://localhost:9999/__log')).json());
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const p=await ac(1440,900);
await p.goto('http://localhost:3111/fiyat',{waitUntil:'networkidle'});
const satir=()=>p.locator('main [role=table] [data-satir]').count();
const kutu=(kod)=>p.getByLabel(new RegExp('^'+kod+' .* fiyatı$'));
const sat=(kod)=>p.locator('main [role=table] [data-satir]',{hasText:kod});
const cip=(ad)=>p.getByRole('button',{name:new RegExp('^'+ad+' \\d+$')});
// taslak önce seçilir; 26 üründen 20'si ilk sayfada
assert.ok(await p.getByRole('heading',{name:/2027 Zam Listesi/}).isVisible());
assert.equal(await satir(),20);assert.match(await cip('Fiyatsız').innerText(),/22/);assert.match(await cip('Değişen').innerText(),/0/);
assert.equal(await kutu('OP0003').inputValue(),'1000,00');assert.match(await sat('OP0003').innerText(),/aynı/);
// fiyat değişir: fark yüzdesi ve kaydedilmemiş sayısı
await kutu('OP0003').fill('1150');await kutu('OP0011').focus();
assert.equal(await kutu('OP0003').inputValue(),'1150,00');assert.match(await sat('OP0003').innerText(),/\+%15,0/);
assert.match(await p.locator('.fixed p').first().innerText(),/^1 kaydedilmemiş/);
// toplu zam %10: yürürlükteki fiyat üzerinden, kuruşa yuvarlanır
await p.getByRole('button',{name:'Toplu Zam'}).click();await p.getByLabel('Zam yüzdesi').fill('10');await p.getByRole('button',{name:'Uygula'}).click();
assert.equal(await kutu('OP0003').inputValue(),'1100,00');assert.equal(await kutu('OP0011').inputValue(),'275,55');assert.equal(await kutu('OP0020').inputValue(),'88,00');assert.equal(await kutu('OP0021').inputValue(),'36,93');
assert.match(await sat('OP0021').innerText(),/\+%10,0/);assert.match(await cip('Değişen').innerText(),/4/);
// ürünü listeden çıkarma ve yeni ürüne fiyat
await kutu('OP0011').fill('');await kutu('OP0022').fill('45,9');await kutu('OP0023').fill('12.5');await kutu('OP0024').focus();
assert.match(await sat('OP0011').innerText(),/çıkar/);assert.match(await sat('OP0022').innerText(),/yeni/);
assert.ok(await p.getByText('Ondalık için virgül kullan: 12,5').isVisible());assert.match(await cip('Hatalı').innerText(),/1/);
// hatalı hücreyle kaydedilmez, hatalı süzgecine geçer
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForTimeout(300);
assert.equal(await satir(),1);assert.ok(!(await log()).join('\n').includes('rpc/fiyat_satir_kaydet'),'RPC çağrılmamalı');
await kutu('OP0023').focus();await p.keyboard.press('Escape');
await cip('Tümü').click();assert.equal(await kutu('OP0023').inputValue(),'');assert.match(await cip('Hatalı').innerText(),/0/);
// sayfalama
assert.match(await p.locator('main').innerText(),/sayfa 1 \/ 2/);
await p.getByRole('button',{name:'Sonraki'}).click();assert.equal(await satir(),6);
await p.getByRole('button',{name:'Tümünü Tek Sayfada Göster'}).click();assert.equal(await satir(),26);
// kaydet: yalnız değişenler gider
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForTimeout(1200);
const L=(await log()).filter(x=>x.includes('rpc/fiyat_satir_kaydet')).pop();const g=JSON.parse(L.slice(L.indexOf('{')));
assert.equal(g.p_liste,2);
assert.deepEqual(g.p_satirlar,[{urun_id:100,birim_fiyat:1100},{urun_id:101,birim_fiyat:null},{urun_id:110,birim_fiyat:88},{urun_id:111,birim_fiyat:36.93},{urun_id:112,birim_fiyat:45.9}]);
// değişiklik yokken Yürürlüğe Al
await p.goto('http://localhost:3111/fiyat?l=2',{waitUntil:'networkidle'});
await p.getByRole('button',{name:'Yürürlüğe Al'}).click();const d=p.getByRole('dialog');await d.waitFor();assert.match(await d.innerText(),/4 fiyat kilitlenir/);
await d.getByRole('button',{name:'Yürürlüğe Al'}).click();await p.waitForTimeout(1000);
assert.ok((await log()).some(x=>/rpc\/fiyat_liste_yururluge_al .*"p_liste":2/.test(x)));
// yürürlükteki liste salt okunur; zam listesi açılır
await p.goto('http://localhost:3111/fiyat?l=1',{waitUntil:'networkidle'});
assert.ok(await kutu('OP0003').isDisabled());assert.equal(await p.getByRole('button',{name:/Kaydet|Toplu Zam|Taslağı Sil/}).count(),0);
await p.getByRole('button',{name:'Zam Listesi Aç'}).click();const d2=p.getByRole('dialog');await d2.waitFor();
await d2.locator('#i-ad').fill('2028 Zam');await d2.locator('#i-bas').fill('2028-01-01');await d2.getByRole('button',{name:'Taslak Aç'}).click();await p.waitForTimeout(1000);
assert.ok((await log()).some(x=>/rpc\/fiyat_liste_ac .*"p_musteri":1.*"p_katalog":"OPET Market".*"p_ad":"2028 Zam".*"p_bas":"2028-01-01".*"p_kaynak":1/.test(x)));
console.log('masaüstü hata',p.hatalar);await p.goto('http://localhost:3111/fiyat?l=2',{waitUntil:'networkidle'});await p.screenshot({path:'/tmp/fiyat-m.png',fullPage:true});
// yönetici olmayan: yürürlüğe alamaz
await fetch('http://localhost:9999/__rol?rol=satis');
await p.goto('http://localhost:3111/fiyat?l=2',{waitUntil:'networkidle'});
assert.ok(await p.getByText('Yürürlüğe almayı yönetici yapar').isVisible());assert.equal(await p.getByRole('button',{name:'Yürürlüğe Al'}).count(),0);
await fetch('http://localhost:9999/__rol?rol=yonetici');
// telefon: sayfa taşmaz
const t=await ac(390,844);await t.goto('http://localhost:3111/fiyat',{waitUntil:'networkidle'});
assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'telefonda sayfa taşmamalı');await t.screenshot({path:'/tmp/fiyat-t.png',fullPage:true});console.log('telefon hata',t.hatalar);
console.log('GEÇTİ: fiyat listeleri');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,600));process.exit(1)})

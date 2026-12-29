// Fiyat listeleri: katalog sekmesi, doğrudan fiyat girme, hatalı yazım, ürün çıkarma, sayfalama, tek çağrıyla kaydetme, listesiz katalog, yetki.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const log=async()=>(await (await fetch('http://localhost:9999/__log')).json());
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const p=await ac(1440,900);
await p.goto('http://localhost:3111/fiyat?k=OPET%20Market',{waitUntil:'networkidle'});
const satir=()=>p.locator('main [role=table] [data-satir]').count();
const kutu=(kod)=>p.getByLabel(new RegExp('^'+kod+' .* fiyatı$'));
const sat=(kod)=>p.locator('main [role=table] [data-satir]',{hasText:kod});
const cip=(ad)=>p.getByRole('button',{name:new RegExp('^'+ad+' \\d+$')});
// tek ekran: katalog sekmeleri, fiyat kutuları açık; taslak, zam listesi, yürürlüğe alma yok
const sekme=p.getByRole('navigation',{name:'Katalog'});assert.equal(await sekme.getByRole('link',{name:/OPET Market/}).getAttribute('aria-current'),'true');
assert.match(await sekme.getByRole('link',{name:/OPET Market/}).innerText(),/4 \/ 26 fiyatlı/);assert.match(await sekme.getByRole('link',{name:/Siemens/}).innerText(),/Fiyat girilmedi/);
assert.doesNotMatch(await p.locator('main').innerText(),/Zam Listesi|Yürürlüğe Al|Taslak|Yeni Liste|Toplu Zam/);
assert.equal(await satir(),20);assert.match(await cip('Fiyatsız').innerText(),/22/);assert.equal(await kutu('OP0003').inputValue(),'1000,00');
assert.equal(await p.getByRole('button',{name:'Kaydet',exact:true}).count(),0,'değişiklik yokken Kaydet görünmez');
await kutu('OP0003').fill('1150');await kutu('OP0011').focus();assert.equal(await kutu('OP0003').inputValue(),'1150,00');
assert.match(await p.locator('.fixed p').first().innerText(),/^1 fiyat değişti/);
await kutu('OP0011').fill('');await kutu('OP0022').fill('45,9');await kutu('OP0023').fill('12.5');await kutu('OP0024').focus();
assert.ok(await p.getByText('Ondalık için virgül kullan: 12,5').isVisible());
// hatalı hücreyle kaydedilmez, Hatalı süzgecine geçer
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.waitForTimeout(300);
assert.equal(await satir(),1);assert.ok(!(await log()).join('\n').includes('rpc/fiyat_guncelle'),'RPC çağrılmamalı');
await kutu('OP0023').focus();await p.keyboard.press('Escape');await cip('Tümü').click();assert.equal(await kutu('OP0023').inputValue(),'');
assert.match(await p.locator('main').innerText(),/sayfa 1 \/ 2/);await p.getByRole('button',{name:'Sonraki'}).click();assert.equal(await satir(),6);
// kaydet: yalnız değişenler, tek çağrıyla
await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.getByText('3 fiyat kaydedildi').waitFor();
const L=(await log()).filter(x=>x.includes('rpc/fiyat_guncelle')).pop();const g=JSON.parse(L.slice(L.indexOf('{')));
assert.equal(g.p_musteri,1);assert.equal(g.p_katalog,'OPET Market');
assert.deepEqual(g.p_satirlar,[{urun_id:100,birim_fiyat:1150},{urun_id:101,birim_fiyat:null},{urun_id:112,birim_fiyat:45.9}]);
assert.ok(!(await log()).some(x=>/fiyat_liste_ac|fiyat_satir_kaydet|yururluge_al/.test(x)));
// listesi olmayan katalog: müşterisi adından bulunur, ilk kayıt da aynı işlevle gider
await sekme.getByRole('link',{name:/Siemens/}).click();await p.waitForURL('**k=Siemens');await p.waitForTimeout(500);
await kutu('SM0201').fill('750');await kutu('SM0201').press('Tab');await p.getByRole('button',{name:'Kaydet',exact:true}).click();await p.getByText('1 fiyat kaydedildi').waitFor();
const L2=(await log()).filter(x=>x.includes('rpc/fiyat_guncelle')).pop();assert.match(L2,/"p_musteri":3,"p_katalog":"Siemens","p_satirlar":\[\{"urun_id":300,"birim_fiyat":750\}\]/);
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);await p.goto('http://localhost:3111/fiyat',{waitUntil:'networkidle'});await p.screenshot({path:'/tmp/fiyat-m.jpg',type:'jpeg',quality:70});
// yetkisiz kişi: kutular kapalı
await fetch('http://localhost:9999/__rol?rol=usta');
await p.goto('http://localhost:3111/fiyat?k=OPET%20Market',{waitUntil:'networkidle'});assert.ok(await kutu('OP0003').isDisabled());assert.ok(await p.getByText('Fiyatları yalnız yetkili kişi değiştirir').isVisible());
await fetch('http://localhost:9999/__rol?rol=yonetici');
// telefon: sayfa taşmaz
const t=await ac(390,844);await t.goto('http://localhost:3111/fiyat',{waitUntil:'networkidle'});
assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'telefonda sayfa taşmamalı');await t.screenshot({path:'/tmp/fiyat-t.png',fullPage:true});console.log('telefon hata',t.hatalar);
console.log('GEÇTİ: fiyat listeleri');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,600));process.exit(1)})

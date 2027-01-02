// Sevkiyat, Montaj, Ürün Kartları, Depo, Kargo, Kapalı Siparişler: ana akışlar, yazı seti, telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
// Sahaya çıkış günü: hazır gününden (bugün+2) sonra bir gün.
const RG=new Date(Date.now()+5*86400000+3*3600000).toISOString().slice(0,10);
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111';const log=async()=>(await (await fetch('http://localhost:9999/__log')).json());const son=async(re)=>(await log()).filter(x=>re.test(x)).pop();
const p=await ac(1440,900);const d=p.getByRole('dialog');
// ── Sevkiyat: montajsız hazır iş Yüklenecek'te; montajlı, günsüz iş Gün verilecek'te ve ekipsizken yüklenemez
await p.goto(U+'/sevk',{waitUntil:'networkidle'});const yk=p.getByRole('region',{name:'Yüklenecekler'}),gv=p.getByRole('region',{name:'Gün verilecekler'});await yk.waitFor();
assert.match(await yk.innerText(),/Esentepe/i);assert.doesNotMatch(await yk.innerText(),/Kartal/i);
await p.getByRole('button',{name:/^Gün verilecek/}).click();await gv.getByText(/Kartal/i).first().waitFor();assert.match(await gv.innerText(),/İstanbul[\s\S]*5 parça eksik, kısmi gider/);assert.equal(await gv.getByRole('link',{name:/^Yükle/}).count(),0);
// arama üç listeye birden bakar; yazarken süzer
await p.getByLabel('Sevkiyatta ara').fill('esentepe');await yk.waitFor();assert.equal(await gv.count(),0);await p.getByLabel('Sevkiyatta ara').fill('15834');await gv.waitFor();assert.equal(await yk.count(),0);await p.getByLabel('Sevkiyatta ara').fill('yokboyle');await p.getByText(/için sevkiyatta iş yok/).waitFor();await p.getByRole('button',{name:'Aramayı temizle'}).click();
await p.goto(U+'/sevk/yukle/3',{waitUntil:'networkidle'});const oz=p.getByRole('region',{name:'Sevkiyat özeti'});assert.match(await oz.innerText(),/Montaj ekibi[\s\S]*Atanmadı/);assert.ok(await oz.getByRole('button',{name:/Onayla ve Sevk Et/}).isDisabled());
assert.match(await p.getByRole('region',{name:'Bu sevkiyatta gitmeyecekler'}).innerText(),/KASA BANKOSU/);
// fabrika teslim iş: yükleme ekranı tam sayfa; kalemler işaretli gelir, − ile adet düşer, kalan eksik kalır
await p.goto(U+'/sevk',{waitUntil:'networkidle'});await yk.getByRole('link',{name:/Yükle: SIP-15843/}).click();await p.waitForURL('**/sevk/yukle/7');
const hz=p.getByRole('region',{name:'Sevke hazır'});await hz.getByText('TEŞHİR STANDI').waitFor();const oz2=p.getByRole('region',{name:'Sevkiyat özeti'});assert.match(await oz2.innerText(),/Gidecek\s*9 parça/);
await hz.getByRole('button',{name:'TEŞHİR STANDI bir azalt'}).click();await hz.getByRole('button',{name:'TEŞHİR STANDI bir azalt'}).click();
assert.equal((await hz.getByLabel('TEŞHİR STANDI gidecek adet').innerText()).trim(),'2');assert.match(await oz2.innerText(),/Gidecek\s*7 parça/);assert.match(await oz2.innerText(),/Eksik kalacak\s*2 parça/);assert.match(await hz.innerText(),/2\s*eksik kalır/);
await oz2.getByLabel('Araç plakası').fill('06 abc  123');await oz2.getByLabel('Şoför').fill('Yusuf Kaya');await oz2.getByRole('button',{name:/Onayla ve Sevk Et/}).click();await p.waitForURL(/\/sevk$/);
let L=await son(/rpc\/sevk_olustur/);let g=JSON.parse(L.slice(L.indexOf('{')));assert.equal(g.p_siparis,7);assert.equal(g.p_parcalar.length,7);assert.deepEqual(g.p_hazir,{});assert.equal(g.p_plaka,'06 ABC 123');assert.equal(g.p_sofor,'Yusuf Kaya');assert.equal(g.p_not,null);
// kargo sekmesi ve son gidenler
await p.getByRole('link',{name:/^Kargo /}).click();await p.waitForURL('**g=kargo');const kt=p.getByRole('table',{name:'Kargoya verilecekler'});await kt.waitFor();
await kt.getByRole('button',{name:/Kargoyu Kapat/}).click();await d.locator('#i-no').fill('YK123456');await d.getByRole('button',{name:'Kargoyu Kapat'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/rpc\/kargo_kapat/),/"p_siparis":5,"p_kargo_no":"YK123456"/);
await p.getByRole('link',{name:/Son Gidenler/i}).click();await p.getByRole('table',{name:'Son gidenler'}).waitFor();assert.match(await p.getByRole('table').innerText(),/06 ABC 123/);
// ── Montaj: ekip bekleyen iş, ekip atama, sahaya çıkarma, ekiplere göre
await p.goto(U+'/montaj',{waitUntil:'networkidle'});const mt=p.getByRole('region',{name:'Ekip bekleyen işler'});await mt.waitFor();assert.match(await mt.innerText(),/Kartal/i);
// sürükle bırak: kart ekibin üstüne bırakılınca o ekibe atanır
await mt.getByRole('listitem').filter({hasText:'SIP-15834'}).dragTo(p.getByRole('article',{name:'Ekip 2'}));await p.waitForTimeout(800);assert.match(await son(/PATCH montaj_isi/),/"ekip_id":2/);
await mt.getByRole('button',{name:'Ekip Ata'}).click();await d.getByRole('combobox').selectOption('2');await d.locator('#i-randevu').fill(RG);await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/PATCH montaj_isi/),new RegExp('"ekip_id":2,"randevu":"'+RG+'"'));
const e1=p.getByRole('article',{name:'Ekip 1'});await e1.getByRole('button',{name:/Ekip 1/}).click();assert.match(await e1.innerText(),/Kızılay/i);
assert.equal(await e1.getByRole('button',{name:'Sahaya Çıkar'}).count(),0);const menu=()=>e1.locator('summary').first().click();await menu();assert.match(await e1.getByRole('link',{name:/Saha dosyası/}).innerText(),/onay yok/);assert.equal(await e1.getByRole('button',{name:'Sahaya çıkar'}).count(),0);await fetch('http://localhost:9999/rest/v1/__onayli');await p.reload({waitUntil:'networkidle'});await e1.getByRole('button',{name:/Ekip 1/}).click();await menu();await e1.getByRole('button',{name:'Sahaya çıkar'}).click();await d.getByRole('button',{name:'Sahaya Çıkar'}).click();await d.waitFor({state:'hidden'});assert.match(await son(/PATCH montaj_isi/),/"sahada_bas":"20/);
await p.getByRole('link',{name:'Biten İşler'}).click();await p.waitForURL('**g=biten');await p.getByRole('table',{name:'Biten işler'}).waitFor();
// ── Ürün Kartları: liste, rota, kart, şablonla rota
await p.goto(U+'/urun?k=OPET%20Market',{waitUntil:'networkidle'});const ut=p.getByRole('table',{name:'Ürün kartları'});await ut.waitFor();
assert.match(await ut.getByRole('row').filter({hasText:'OP0003'}).innerText(),/MB[\s\S]*AH[\s\S]*YP/);assert.match(await ut.getByRole('row').filter({hasText:'OP0011'}).innerText(),/Rota yok/);
await ut.getByRole('link',{name:/OP0011/}).click();await p.waitForURL('**/urun/101');await p.getByText('Rota boş').waitFor();
await p.getByRole('button',{name:'İstasyon mobilyası'}).click();assert.equal(await p.getByLabel('1. bölüm',{exact:true}).inputValue(),'1');await p.getByLabel('1. bölüm süresi, dakika').fill('12,5');
await p.getByRole('button',{name:'3. bölümü çıkar'}).click();await p.getByRole('button',{name:'Rotayı Kaydet'}).click();await p.getByText('Rota kaydedildi: 2 bölüm').waitFor();
assert.ok(await son(/DELETE urun_rota/));L=await son(/POST urun_rota/);assert.match(L,/"sira":1,"bolum_id":1,"plan_dk":12.5\},\{"urun_id":101,"sira":2,"bolum_id":5,"plan_dk":null/);
// Tek tıkla tür: Hizmet Yap onay ister, tür değişimi tek çağrıyla gider
await p.getByRole('button',{name:'Hizmet Yap'}).click();await d.getByText(/üretime ve atölye ekranlarına düşmez/).waitFor();await d.getByRole('button',{name:'Hizmet Yap'}).click();await d.waitFor({state:'hidden'});
L=await son(/rpc\/urun_tur_degis/);assert.match(L,/"p_urun":101,"p_tur":"hizmet"/);assert.ok(await p.getByRole('button',{name:'Hazır Ürün Yap'}).isVisible());
await p.goto(U+'/urun',{waitUntil:'networkidle'});await p.getByRole('button',{name:'Yeni Ürün Kartı'}).click();await d.locator('#i-kod').fill('OP9999');await d.locator('#i-ad').fill('Deneme Standı');await d.getByRole('button',{name:'Kartı Aç'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/POST urun /),/"kod":"OP9999","ad":"Deneme Standı"/);
// ── Depo: kritik malzeme, giriş, yeni malzeme, sevk bekleyen ürün, hareketler
await p.goto(U+'/depo?g=malzeme',{waitUntil:'networkidle'});const dt=p.getByRole('table',{name:'Malzemeler'});await dt.waitFor();
assert.match((await dt.getByRole('row').nth(1).innerText()),/VDA-8[\s\S]*En Azın Altında/,'kritik malzeme üstte');
await dt.getByRole('button',{name:'SAC-2 giriş'}).click();await d.locator('#i-miktar').fill('12,5');await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/rpc\/malzeme_islem/),/"p_malzeme":1,"p_tip":"giris","p_miktar":12.5/);
await p.getByRole('button',{name:'Yeni Malzeme'}).click();await d.locator('#i-kod').fill('BOYA-1');await d.locator('#i-ad').fill('Toz Boya RAL 9016');await d.locator('#i-birim').fill('kg');await d.getByRole('button',{name:'Kartı Aç'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/POST malzeme /),/"kod":"BOYA-1".*"grup":"hammadde","birim":"kg"/);
await p.getByRole('link',{name:/^Sevk Bekleyen\s*\d+$/}).click();const bt=p.getByRole('table',{name:'Sevk bekleyen ürünler'});await bt.waitFor();assert.match(await bt.innerText(),/SIP-15834[\s\S]*3[\s\S]*2/);
await p.getByRole('link',{name:/^Hareketler/}).click();await p.getByRole('table',{name:'Son hareketler'}).waitFor();assert.match(await p.getByRole('table').innerText(),/İrsaliye 1182/);
// ── Satış: Kargo ve Kapalı sekmeleri
await p.goto(U+'/kargo',{waitUntil:'networkidle'});await p.getByRole('table',{name:'Kargo işleri'}).waitFor();assert.match(await p.getByRole('table').innerText(),/Kargo No Bekliyor/);
assert.equal(await p.getByRole('navigation',{name:'Satış ekranları'}).getByRole('link',{name:'Kargo'}).getAttribute('aria-current'),'page');
await p.goto(U+'/kapali',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Kapalı Siparişler'}).waitFor();assert.equal(await p.getByRole('navigation',{name:'Aşama'}).count(),0);
await p.goto(U+'/satis?il=ANTALYA',{waitUntil:'networkidle'});await p.getByRole('table',{name:'Açık siparişler'}).waitFor();assert.equal(await p.locator("main [role=table] a[href^='/siparis/']").count(),1);
// topluca plana al: ekip, sevk günü ve montaj hedefi tek seferde yazılır
await p.goto(U+'/sevk?g=gun',{waitUntil:'networkidle'});const pa=p.getByRole('complementary',{name:'Plana al'});assert.ok(await pa.getByRole('button',{name:'Önce iş seç'}).isDisabled());await gv.getByRole('checkbox',{name:'İstanbul: hepsini seç'}).click();assert.equal(await gv.getByRole('checkbox',{name:/SIP-15834/}).getAttribute('aria-checked'),'true');
await pa.getByRole('button',{name:'Ekip 2'}).click();await pa.getByRole('button',{name:'Bugün',exact:true}).click();await pa.getByRole('button',{name:'2 gün sonra'}).click();await pa.getByRole('button',{name:'1 işi plana al'}).click();await p.getByText(/1 iş plana alındı/).waitFor();
{const bg=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'}),ik=new Date(Date.parse(bg+'T00:00:00Z')+2*864e5).toISOString().slice(0,10);const Y=(await log()).filter(x=>/rpc\/plan_yaz/.test(x)).map(x=>JSON.parse(x.slice(x.indexOf('{')))).map(x=>[x.p_siparis,x.p_alan,x.p_deger]);assert.deepEqual(Y,[[3,'ekip','2'],[3,'sevk_plan',bg],[3,'randevu',ik]]);}
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/sevk','/sevk?g=kargo','/sevk?g=giden','/montaj','/montaj?g=ekip','/urun','/urun/100','/depo','/depo?g=malzeme','/depo?g=urun','/depo?g=hareket','/kargo','/kapali'];
const SET=[12,14,16,24,30];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' masaüstünde taşmamalı');
 await p.screenshot({path:'/tmp/md'+yol.replace(/\W+/g,'_')+'.jpg',type:'jpeg',quality:70});}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);await t.context().close()}
console.log('GEÇTİ: modüller');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,600));process.exit(1)})

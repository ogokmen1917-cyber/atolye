// Takvim: ay, hafta, ajanda; gün seçme; sürükleyerek tarih değiştirme; tarihi olmayana tarih verme; görev ekleme ve bitirme; yetki; yazı seti; telefon.
const {chromium}=require(process.env.PLAYWRIGHT || 'playwright');const assert=require('assert');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME});
const ses=Buffer.from(JSON.stringify({access_token:'x.eyJzdWIiOiJ1MSIsImV4cCI6NDEwMjQ0NDgwMH0.x',refresh_token:'r',expires_at:4102444800,expires_in:3600,token_type:'bearer',user:{id:'u1',email:'a@b.c'}})).toString('base64url');
const ac=async(w,h)=>{const ctx=await b.newContext({viewport:{width:w,height:h}});await ctx.addCookies([{name:'duz',value:'1',domain:'localhost',path:'/'},{name:'sb-localhost-auth-token',value:'base64-'+ses,domain:'localhost',path:'/'}]);const p=await ctx.newPage();p.hatalar=[];p.on('console',m=>{if(m.type()==='error')p.hatalar.push(m.text().slice(0,200))});return p};
const U='http://localhost:3111',S='http://localhost:9999';const log=async()=>(await (await fetch(S+'/__log')).json());const son=async(re)=>(await log()).filter(x=>re.test(x)).pop();
const p=await ac(1440,900);const d=p.getByRole('dialog');const gun=(n)=>p.getByRole('list',{name:'Günler'}).getByRole('listitem',{name:new RegExp('^'+n+' Aralık ')});
// ── Ay görünümü: işler doğru güne düşer, tarihi geçen kırmızıdır
await p.goto(U+'/takvim?g=ay&t=2026-12-13',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Aralık 2026'}).waitFor();
assert.match(await gun(4).getAttribute('aria-label'),/4 Aralık Cuma, 2 iş/);assert.match(await gun(4).innerText(),/15826[\s\S]*15834/);assert.match(await gun(16).innerText(),/Kızılay yetkilisini ara/);
assert.equal(await p.getByRole('list',{name:'Günler'}).getByRole('listitem').count(),35);
// gün seçilince sağda o günün işleri; müşteri termini kilitli
await gun(10).getByRole('link',{name:/gününü aç/}).click();await p.waitForURL(/gun=2026-12-10/);const sg=p.getByRole('region',{name:'Seçili gün'});
assert.match(await sg.innerText(),/(?:10 Aralık Perşembe|10 ARALIK PERŞEMBE)[\s\S]*Çam Petrol İmrahor[\s\S]*SIP-15831[\s\S]*Müşteri termini[\s\S]*tarihi geçti/);assert.equal(await sg.getByRole('img',{name:'Müşteri termini değişmez'}).count(),1);assert.equal(await sg.getByRole('button',{name:/tarihi değiştir/}).count(),0);
// ── Sürükle bırak: montaj randevusu başka güne
await gun(23).scrollIntoViewIfNeeded(); // hedef ekranda değilken Playwright sürüklemeye başlarken sayfayı kaydırıyor
await gun(4).getByRole('link',{name:/15826/}).dragTo(gun(23));await d.getByRole('heading',{name:'Tarihi Değiştir'}).waitFor();assert.match(await d.innerText(),/montaj randevusu[\s\S]*4 Aralık Cuma[\s\S]*23 Aralık Çarşamba/);
await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});assert.match(await son(/PATCH montaj_isi/),/\{"randevu":"2026-12-23"\}/);
// iç termin: neden yazmadan kaydedilmez
await gun(4).getByRole('link',{name:/15834/}).dragTo(gun(22));await d.getByLabel('Neden Değişiyor').waitFor();await d.getByRole('button',{name:'Kaydet'}).click();assert.equal(await d.isVisible(),true);
await d.getByLabel('Neden Değişiyor').fill('Boya hattı arızası');await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/rpc\/ic_termin_degistir/),/"p_siparis":3,"p_tarih":"2026-12-22","p_neden":"Boya hattı arızası"/);
// müşteri termini sürüklenmez; aynı güne bırakmak pencere açmaz
assert.equal(await gun(10).getByRole('link',{name:/15831/}).getAttribute('draggable'),'false');
// tarihi olmayan survey güne bırakılır: saat 09:00 yazılır
const ts=p.getByRole('region',{name:'Tarihi olmayanlar'});assert.match(await ts.innerText(),/Survey planlanacak · 1[\s\S]*15838/);
await ts.getByRole('listitem').first().dragTo(gun(18));await d.getByRole('heading',{name:'Tarih Ver'}).waitFor();await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/rpc\/survey_planla/),/"p_siparis":4,"p_tarih":"2026-12-18T09:00:00\+03:00"/);
// vazgeçince hiçbir şey yazılmaz
const once=(await log()).length;await gun(12).getByRole('link',{name:/15850/}).dragTo(gun(14));await d.getByRole('button',{name:'Vazgeç'}).click();await d.waitFor({state:'hidden'});assert.equal((await log()).length,once);
// ── Sürüklemeden: Tarih Ver ve Tarihi Değiştir düğmeleri
await ts.getByRole('button',{name:/15838.*tarih ver/}).click();await d.locator('#i-gun').fill('2026-12-21');await d.locator('#i-saat').fill('14:30');await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/rpc\/survey_planla/),/"p_tarih":"2026-12-21T14:30:00\+03:00"/);
await gun(16).getByRole('link',{name:/gününü aç/}).click();await p.waitForURL(/gun=2026-12-16/);await sg.getByTitle('Kızılay yetkilisini ara',{exact:true}).waitFor();
await sg.getByRole('button',{name:/tarihi değiştir/}).click();await d.locator('#i-gun').fill('2026-12-17');await d.getByRole('button',{name:'Kaydet'}).click();await d.waitFor({state:'hidden'});assert.match(await son(/PATCH gorev/),/\{"tarih":"2026-12-17"\}/);
await sg.getByRole('button',{name:/görevi tamamlandı/}).click();await p.getByText('Görev tamamlandı').waitFor();assert.match(await son(/PATCH gorev/),/\{"yapildi":true\}/);
// ── Görev ekle: seçili güne, kişiye ve siparişe bağlı
await p.getByRole('button',{name:'Görev Ekle',exact:true}).click();assert.equal(await d.locator('#i-gun').inputValue(),'2026-12-16');await d.getByRole('button',{name:'Ekle'}).click();assert.equal(await d.isVisible(),true,'boş görev eklenmez');
await d.locator('#i-baslik').fill('Hakediş evraklarını topla');await d.locator('#i-kisi').selectOption('2');await d.locator('#i-no').fill('15826');await d.getByRole('button',{name:'Ekle'}).click();await d.waitFor({state:'hidden'});
assert.match(await son(/POST gorev/),/"baslik":"Hakediş evraklarını topla","tarih":"2026-12-16","tip":"arama","atanan_id":2,"siparis_id":1/);
// ── Tür süzgeci, ay değiştirme, hafta ve ajanda
await p.getByRole('group',{name:'Türler'}).getByRole('button',{name:/Termin/}).first().click();await p.waitForURL(/gizle=termin/);await p.waitForTimeout(300);assert.doesNotMatch(await gun(10).innerText(),/15831/);
await p.getByRole('group',{name:'Türler'}).getByRole('button',{name:/^Termin/}).click();await p.waitForURL((u)=>!u.search.includes('gizle'));
await p.getByRole('link',{name:'Önceki ay'}).click();await p.getByRole('heading',{name:'Kasım 2026'}).waitFor();await p.getByRole('link',{name:'Bugün',exact:true}).click();await p.getByRole('heading',{name:new Date().toLocaleDateString('tr-TR',{month:'long',year:'numeric',timeZone:'Europe/Istanbul'})}).waitFor();await p.goto(U+'/takvim?g=ay&t=2026-12-13',{waitUntil:'networkidle'});
await p.getByRole('navigation',{name:'Görünüm'}).getByRole('link',{name:'Haftam'}).click();await p.waitForURL((u)=>!u.search.includes('g=ay'));await p.getByRole('heading',{name:/\d+ \S+ – \d+ \S+ 20\d\d/}).waitFor();assert.equal(await p.getByRole('list',{name:'Günler'}).getByRole('listitem').count(),7);
await p.getByRole('navigation',{name:'Görünüm'}).getByRole('link',{name:'Ajanda'}).click();await p.waitForURL(/g=ajanda/);await p.getByRole('heading',{name:/16 Aralık Çarşamba/}).waitFor();assert.match(await p.locator('main').innerText(),/4 Aralık Cuma[\s\S]*10 Aralık Perşembe[\s\S]*24 Aralık Perşembe/);
// ── Haftam: açılış görünümü; yedi gün yan yana kartlarla, geciken şeridi üstte, haftanın dökümü sağda
await p.goto(U+'/takvim?t=2026-12-13',{waitUntil:'networkidle'});await p.getByRole('heading',{name:/Haftam · 7–13 Aralık/}).waitFor();assert.equal(await p.getByRole('list',{name:'Günler'}).getByRole('listitem').count(),7);
assert.match(await gun(10).innerText(),/(TERMİN|Termin)[\s\S]*SIP-15831[\s\S]*Çam Petrol/i);assert.match(await p.getByRole('region',{name:'Tarihi geçenler'}).innerText(),/(Geciken|GECİKEN)[\s\S]*gün geçti/);
assert.match(await p.getByRole('region',{name:'Bu hafta'}).innerText(),/Termin[\s\S]*Montaj[\s\S]*Görev/);assert.equal(await p.getByRole('region',{name:'Seçili gün'}).isVisible(),false,'geniş ekranda haftada seçili gün kutusu yok');
await p.getByRole('navigation',{name:'Kimin işleri'}).getByRole('link',{name:'Benim İşlerim'}).click();await p.waitForURL(/sor=/);await p.getByRole('navigation',{name:'Kimin işleri'}).getByRole('link',{name:'Herkes'}).click();await p.waitForURL(/sor=\*|sor=%2A/);
// Ana Ekran'dan ve paletten açılır
await p.goto(U+'/ana',{waitUntil:'networkidle'});await p.getByRole('link',{name:'Bu Hafta',exact:true}).click();await p.waitForURL(/\/takvim\?g=hafta/);
await p.keyboard.press('Control+k');await p.getByRole('dialog',{name:'Komut paleti'}).getByRole('combobox').fill('takvim');await p.keyboard.press('Enter');await p.waitForURL('**/takvim');
// ── Yetki: usta tarih değiştiremez, görev ekleyemez
await fetch(S+'/__rol?rol=usta&kisi=1');await p.goto(U+'/takvim?g=ay&t=2026-12-13&gun=2026-12-16',{waitUntil:'networkidle'});await p.getByRole('heading',{name:'Aralık 2026'}).waitFor();
assert.equal(await p.getByRole('button',{name:/görev ekle/i}).count(),0);assert.equal(await gun(4).getByRole('link',{name:/15826/}).getAttribute('draggable'),'false');assert.equal(await p.getByRole('button',{name:/tarihi değiştir|tarih ver/}).count(),0);
await fetch(S+'/__rol?rol=yonetici&kisi=1');
console.log('masaüstü hata',p.hatalar);assert.deepEqual(p.hatalar,[]);
const YOL=['/takvim?t=2026-12-13','/takvim?g=ay&t=2026-12-13&gun=2026-12-16','/takvim?g=hafta&t=2026-12-13','/takvim?g=ajanda&t=2026-12-13'];const SET=[12,14,16,24,30];
for(const yol of YOL){await p.goto(U+yol,{waitUntil:'networkidle'});await p.waitForTimeout(300);
 const boy=await p.evaluate(()=>[...new Set([...document.querySelectorAll('header *, main *')].filter(e=>[...e.childNodes].some(n=>n.nodeType==3&&n.textContent.trim())).map(e=>parseFloat(getComputedStyle(e).fontSize)))]);
 const dis=boy.filter(b=>!SET.includes(b));assert.deepEqual(dis,[],yol+' set dışı yazı boyu: '+dis);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' masaüstünde taşmamalı');
 assert.equal(await p.evaluate(()=>[...document.querySelectorAll('main section')].some(e=>e.getBoundingClientRect().right>document.querySelector('main').getBoundingClientRect().right+1)),false,yol+' yan kutu sayfa genişliğini aşmamalı');
 await p.screenshot({path:'/tmp/tk'+yol.replace(/\W+/g,'_').slice(0,30)+'.jpg',type:'jpeg',quality:72});}
for(const yol of YOL){const t=await ac(390,844);await t.goto(U+yol,{waitUntil:'networkidle'});await t.waitForTimeout(300);
 assert.equal(await t.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,yol+' telefonda taşmamalı');assert.deepEqual(t.hatalar,[]);await t.screenshot({path:'/tmp/tt'+yol.replace(/\W+/g,'_').slice(0,30)+'.jpg',type:'jpeg',quality:72});await t.context().close()}
// telefonda gün seçip Tarihi Değiştir ile taşıma
const t=await ac(390,844);await t.goto(U+'/takvim?g=ay&t=2026-12-13',{waitUntil:'networkidle'});await t.getByRole('link',{name:/^4 Aralık Cuma gününü aç/}).click();await t.waitForURL(/gun=2026-12-04/);
await t.getByRole('region',{name:'Seçili gün'}).getByRole('button',{name:/Kızılay İstasyonu 3: tarihi değiştir/}).click();await t.getByRole('dialog').locator('#i-gun').fill('2026-12-29');await t.getByRole('dialog').getByRole('button',{name:'Kaydet'}).click();await t.getByRole('dialog').waitFor({state:'hidden'});
assert.match(await son(/PATCH montaj_isi/),/\{"randevu":"2026-12-29"\}/);
console.log('GEÇTİ: takvim');await b.close()})().catch(e=>{console.error('KALDI',e.message.slice(0,900));process.exit(1)})

/* AtOlye 2.0 · yazma katmanı: tüm yazma işleri DB fonksiyonlarından (rpc) geçer, her işlemin tekrar koruması vardır */
(()=>{
const uid=()=>crypto.randomUUID();
const q=(s,r=document)=>r.querySelector(s);
const bugun=()=>new Date().toISOString().slice(0,10);
const HATA={'Ek kalem nedeni gerekli':'Neden yazman gerekli','Ek kalem sadece onaylı ve açık siparişe eklenir':'Ek kalem sadece onaylı ve açık siparişe eklenir','Ürün bulunamadı':'Ürün bulunamadı','Yetki yok':'Bu işlem için yetkin yok','Sipariş taslak değil':'Sipariş artık taslak değil','Müşteri onayı kaydedilmemiş':'Önce müşteri onayını kaydet','Survey tamamlanmadı veya atlanmadı':'Önce survey tamamlanmalı ya da atlanmalı','Ölçü ya da fotoğraf girilmeden survey tamamlanmaz':'En az bir ölçü girmelisin','Sevk edilmemiş parça var':'Sevk edilmemiş parça var','Kargo numarası gerekli':'Kargo numarası gerekli','Teslim alan adı gerekli':'Teslim alan adı gerekli','Çizimci atanmadı':'Önce çizimci atanmalı'};
const hata=e=>{const m=(e&&e.message)||String(e);return HATA[m]||m};
async function rpc(fn,a,iid){const {data,error}=await sb.rpc(fn,{...a,p_islem:iid||uid()});if(error)throw error;return data}
const done=m=>{cache.sl=null;cache.am=null;notice(m);route()};
function dlg({t,s='',f=[],ok='Kaydet',run,tone='p'}){
 const iid=uid();const o=document.createElement('div');o.className='mdo';
 const fld=z=>{const id='mf_'+z.k;const lab=`<label for="${id}">${z.l}${z.req?' *':''}</label>`;
  if(z.type==='select')return `<div class="mf">${lab}<select id="${id}">${(z.o||[]).map(([v,l])=>`<option value="${esc(String(v))}">${esc(l)}</option>`).join('')}</select></div>`;
  if(z.type==='urun')return `<div class="mf">${lab}<input id="${id}_q" placeholder="Kod veya ad yaz (en az 2 harf)" autocomplete="off"><select id="${id}" size="5" style="margin-top:8px"><option value="">Önce ürün ara</option></select></div>`;
  if(z.type==='rota')return `<div class="mf">${lab}${[0,1,2,3,4,5].map(i=>`<div class="mo"><select data-r="b${i}"><option value="">${i+1}. adım yok</option>${(z.o||[]).map(([v,l])=>`<option value="${v}" ${z.v&&z.v[i]&&String(z.v[i].b)===String(v)?'selected':''}>${esc(l)}</option>`).join('')}</select><input data-r="d${i}" type="number" step="any" placeholder="Süre dk" value="${z.v&&z.v[i]?esc(String(z.v[i].d||'')):''}"></div>`).join('')}<div class="mut" style="font-size:12px;margin-top:6px">Sıra yukarıdan aşağıya. Boş satırlar atlanır.</div></div>`;
  if(z.type==='area')return `<div class="mf">${lab}<textarea id="${id}" rows="3" placeholder="${esc(z.ph||'')}"></textarea></div>`;
  if(z.type==='olcu')return `<div class="mf">${lab}${[0,1,2,3].map(i=>`<div class="mo"><input data-o="a${i}" placeholder="Alan (ör. Cephe)"><input data-o="g${i}" type="number" step="any" placeholder="Genişlik cm"><input data-o="y${i}" type="number" step="any" placeholder="Yükseklik cm"></div>`).join('')}</div>`;
  if(z.type==='file')return `<div class="mf">${lab}<input id="${id}" type="file" multiple accept="${z.acc||'image/*'}"><div class="mut" style="font-size:12px;margin-top:6px">${z.hint||'Telefonda kamera ile de çekebilirsin'}</div></div>`;
  if(z.type==='list')return `<div class="mf">${lab}<div class="ml">${(z.o||[]).map(([v,l,c])=>`<label class="mc"><input type="checkbox" data-l="${z.k}" value="${esc(String(v))}" ${c?'checked':''}>${l}</label>`).join('')||'<div class="mut">Seçilecek kayıt yok</div>'}</div></div>`;
  return `<div class="mf">${lab}<input id="${id}" type="${z.type||'text'}" value="${esc(z.v||'')}" placeholder="${esc(z.ph||'')}"${z.step?` step="${z.step}"`:''}></div>`};
 o.innerHTML=`<div class="md" role="dialog" aria-modal="true"><h3>${t}</h3>${s?`<p>${s}</p>`:''}${f.map(fld).join('')}<div class="me" id="mer"></div><div class="mb2"><span class="bt l" id="mx">Vazgeç</span><span class="bt ${tone}" id="mok">${ok}</span></div></div>`;
 document.body.appendChild(o);const close=()=>o.remove();const prog=m=>{q('#mer',o).textContent=m};
 o.onclick=e=>{if(e.target===o)close()};q('#mx',o).onclick=close;
 f.filter(z=>z.type==='urun').forEach(z=>{const qi=q('#mf_'+z.k+'_q',o),se=q('#mf_'+z.k,o);let tm;qi.oninput=()=>{clearTimeout(tm);tm=setTimeout(async()=>{const t=qi.value.trim().replace(/[%,()]/g,' ');if(t.length<2){se.innerHTML='<option value="">Önce ürün ara</option>';return}const {data}=await sb.from('urun').select('id,kod,ad,tur,birim').or(`kod.ilike.%${t}%,ad.ilike.%${t}%`).order('kod').limit(30);se.innerHTML=(data||[]).map(r=>`<option value="${r.id}">${esc(r.kod||'')} · ${esc(titleTr(r.ad||'')).slice(0,70)} (${esc(r.birim||'')})</option>`).join('')||'<option value="">Ürün bulunamadı</option>'},250)}});
 const first=o.querySelector('input,select,textarea');if(first)first.focus();
 let busy=false;
 q('#mok',o).onclick=async()=>{if(busy)return;const v={};
  for(const z of f){if(z.type==='rota'){v[z.k]=[0,1,2,3,4,5].map(i=>({b:q(`[data-r=b${i}]`,o).value,d:q(`[data-r=d${i}]`,o).value})).filter(r=>r.b);continue}
   if(z.type==='olcu'){v[z.k]=[0,1,2,3].map(i=>({alan:q(`[data-o=a${i}]`,o).value.trim(),g:q(`[data-o=g${i}]`,o).value,y:q(`[data-o=y${i}]`,o).value})).filter(r=>r.alan||r.g||r.y)}
   else if(z.type==='file'){v[z.k]=[...q('#mf_'+z.k,o).files]}
   else if(z.type==='list'){v[z.k]=[...o.querySelectorAll(`[data-l=${z.k}]:checked`)].map(c=>c.value)}
   else{v[z.k]=q('#mf_'+z.k,o).value.trim()}
   if(z.req&&(!v[z.k]||(Array.isArray(v[z.k])&&!v[z.k].length))){q('#mer',o).textContent=z.l+' gerekli';return}}
  busy=true;const b=q('#mok',o);b.style.opacity='.6';q('#mer',o).textContent='';
  try{const m=await run(v,iid,prog);close();done(m||'Kaydedildi')}catch(e){busy=false;b.style.opacity='';q('#mer',o).textContent=hata(e)}};
}
const conf=(t,s,run,ok='Onayla',tone='p')=>dlg({t,s,ok,run,tone});
let EK=null;const ekip=async()=>EK||(EK=(await sb.from('ekip').select('id,ad,il').order('ad')).data||[]);
const sipNo=async id=>((await sb.from('siparis').select('no').eq('id',id).maybeSingle()).data||{}).no||('#'+id);
const A={
 async fac(b){const sid=+b.dataset.sid,no=await sipNo(sid);const {data:K}=await sb.from('kalem').select('id,urun(kod,ad)').eq('siparis_id',sid).order('id');
  dlg({t:'Çizim Değişikliği (Fark Kartı)',s:`<b>${esc(no)}</b> · seçtiğin kalemin açık üretim adımları durur ve üretim müdürünün kararını bekler.`,f:[{k:'k',l:'Kalem',type:'select',req:1,o:(K||[]).map(z=>[z.id,(z.urun?.kod||'')+' · '+titleTr(z.urun?.ad||'').slice(0,60)])},{k:'a',l:'Ne değişti?',type:'area',req:1,ph:'ör. Ölçü 20 cm uzadı, yeni çizim v2'}],ok:'Kartı Aç',tone:'w',run:async(v,i)=>{await rpc('fark_ac',{p_kalem:+v.k,p_aciklama:v.a},i);return 'Fark kartı açıldı, üretim karar bekliyor'}})},
 async fkar(b){const f=+b.dataset.f,on=b.dataset.o==='1';
  conf(on?'Değişikliği Onayla':'Değişikliği Reddet',on?'Çizim sürümü bir artar ve bekleyen adımlar yeniden sıraya girer.':'Çizim sürümü değişmez, bekleyen adımlar yeniden sıraya girer.',async(v,i)=>{await rpc('fark_karar',{p_fark:f,p_onay:on},i);return on?'Değişiklik onaylandı':'Değişiklik reddedildi'},on?'Onayla':'Reddet',on?'g':'w')},
 async ukd(b){const id=+b.dataset.uid;const [{data:u},{data:B},{data:R}]=await Promise.all([sb.from('urun').select('id,kod,ad,katalog,tur,olcu,malzeme,boya,isikli').eq('id',id).maybeSingle(),sb.from('bolum').select('id,kod,ad').order('id'),sb.from('urun_rota').select('sira,bolum_id,plan_dk').eq('urun_id',id).order('sira')]);
  if(!u){notice('Ürün bulunamadı');return}
  const uret=u.tur==='uretim';
  dlg({t:'Ürün Kartını Düzenle',s:`<b>${esc(u.kod)}</b>${uret?' · rota değişikliği sadece yeni onaylanan siparişleri etkiler, onaylı siparişlerin adımları değişmez.':''}`,f:[{k:'ad',l:'Ürün Adı',v:u.ad||'',req:1},{k:'kat',l:'Katalog',v:u.katalog||''},{k:'olcu',l:'Ölçü',v:u.olcu||''},{k:'mal',l:'Malzeme',v:u.malzeme||''},{k:'boya',l:'Boya',v:u.boya||''},{k:'isik',l:'Işıklı mı?',type:'select',o:[['0','Hayır'],['1','Evet']]},...(uret?[{k:'rota',l:'Rota (bölüm sırası ve dakika)',type:'rota',o:(B||[]).map(z=>[z.id,titleTr(z.ad||z.kod)]),v:(R||[]).map(z=>({b:z.bolum_id,d:z.plan_dk}))}]:[])],ok:'Kaydet',run:async v=>{
   const up={ad:v.ad,katalog:v.kat||null,olcu:v.olcu||null,malzeme:v.mal||null,boya:v.boya||null,isikli:v.isik==='1'};
   if(uret){const rr=v.rota.map((r,i)=>({urun_id:id,sira:i+1,bolum_id:+r.b,plan_dk:+r.d||0}));up.toplam_sure_dk=rr.reduce((s,r)=>s+r.plan_dk,0)||null;
    const {error:e1}=await sb.from('urun').update(up).eq('id',id);if(e1)throw e1;
    const eski=R||[];const {error:e2}=await sb.from('urun_rota').delete().eq('urun_id',id);if(e2)throw e2;
    if(rr.length){const {error:e3}=await sb.from('urun_rota').insert(rr);if(e3){if(eski.length)await sb.from('urun_rota').insert(eski.map(z=>({urun_id:id,sira:z.sira,bolum_id:z.bolum_id,plan_dk:z.plan_dk})));throw e3}}
   }else{const {error}=await sb.from('urun').update(up).eq('id',id);if(error)throw error}
   cache.u=null;cache.r=null;return 'Ürün kartı güncellendi'}});
  setTimeout(()=>{const e=q('#mf_isik');if(e)e.value=u.isikli?'1':'0'},0)},
 async unew(){dlg({t:'Yeni Ürün Kartı',s:'Kartı aç, sonra ürün sayfasından rotayı ve süreyi gir. Rotası olmayan üretim ürünü siparişe eklenip onaylanamaz.',f:[{k:'kod',l:'Ürün Kodu',req:1},{k:'ad',l:'Ürün Adı',req:1},{k:'kat',l:'Katalog'},{k:'tur',l:'Tür',type:'select',o:[['uretim','Üretim'],['hazir','Hazır ürün'],['hizmet','Hizmet']]},{k:'birim',l:'Birim',type:'select',o:[['adet','Adet'],['takim','Takım'],['m2','m²'],['mtul','mtül'],['km','km'],['is','İş']]}],ok:'Kartı Aç',run:async v=>{
   const {data:d,error}=await sb.from('urun').insert({kod:v.kod,ad:v.ad,katalog:v.kat||null,tur:v.tur,birim:v.birim,aktif:true}).select('id').single();if(error)throw error;cache.u=null;cache.r=null;setTimeout(()=>{location.hash='#/urun/'+d.id},50);return 'Ürün kartı açıldı'}})},
 async sduz(b){const sid=+b.dataset.sid;const {data:s}=await sb.from('siparis').select('no,durum,teslim,termin_gun,katalog').eq('id',sid).maybeSingle();
  if(!s){notice('Sipariş bulunamadı');return}
  if(s.durum!=='taslak'){notice('Onaylı siparişte mevcut kalemler değişmez. Ürün eklemek için Ek Kalem kullan.');return}
  dlg({t:'Siparişi Düzenle',s:`<b>${esc(s.no)}</b> henüz taslak, bilgileri değiştirilebilir.`,f:[{k:'teslim',l:'Teslim Şekli',type:'select',o:[['montajli','Montajlı'],['kargo','Kargo / Fabrika Teslim']]},{k:'gun',l:'Termin (gün)',type:'number',v:String(s.termin_gun||'')},{k:'kat',l:'Katalog',v:s.katalog||''}],ok:'Kaydet',run:async()=>{const t=q('#mf_teslim').value,g=+q('#mf_gun').value,k=q('#mf_kat').value.trim();if(!(g>0))throw new Error('Termin gün sayısı gerekli');const {error}=await sb.from('siparis').update({teslim:t,termin_gun:g,katalog:k||null}).eq('id',sid).eq('durum','taslak');if(error)throw error;return 'Sipariş güncellendi'}});
  setTimeout(()=>{const e=q('#mf_teslim');if(e)e.value=s.teslim||'montajli'},0)},
 async sek(b){const sid=+b.dataset.sid;const {data:s}=await sb.from('siparis').select('no,durum').eq('id',sid).maybeSingle();
  if(!s||!['taslak','onayli'].includes(s.durum)){notice('Ek kalem sadece açık siparişe eklenir');return}
  const on=s.durum==='onayli';
  dlg({t:'Ek Kalem Ekle',s:on?`<b>${esc(s.no)}</b> onaylı. Eklenen ürün için üretim parçaları ve rota adımları hemen oluşur. Neden sipariş geçmişine yazılır.`:`<b>${esc(s.no)}</b> taslak. Ürün kalem listesine eklenir.`,f:[{k:'u',l:'Ürün',type:'urun',req:1},{k:'m',l:'Miktar',type:'number',step:'any',req:1,v:'1'},...(on?[{k:'n',l:'Neden',type:'area',req:1,ph:'ör. Müşteri ek tabela istedi'}]:[])],ok:'Ekle',run:async(v,i)=>{const m=+v.m;if(!(m>0))throw new Error('Miktar sıfırdan büyük olmalı');
   if(on){const r=await rpc('siparis_ek_kalem',{p_siparis:sid,p_urun:+v.u,p_miktar:m,p_neden:v.n},i);return r&&r.stok_eksik>0?`Ek kalem eklendi. Stokta ${r.stok_eksik} eksik var`:'Ek kalem eklendi'}
   const {error}=await sb.from('kalem').insert({siparis_id:sid,urun_id:+v.u,miktar:m});if(error)throw error;return 'Kalem eklendi'}})},
 async splan(b){const sid=+b.dataset.sid,E=await ekip(),no=await sipNo(sid);
  dlg({t:'Survey Planla',s:`<b>${esc(no)}</b> için keşif günü ve ekibi seç.`,f:[{k:'tarih',l:'Tarih ve Saat',type:'datetime-local',req:1},{k:'ekip',l:'Ekip',type:'select',o:[['','Ekip seçilmedi'],...E.map(z=>[z.id,titleTr(z.ad)])]}],ok:'Planla',run:async(v,i)=>{await rpc('survey_planla',{p_siparis:sid,p_tarih:new Date(v.tarih).toISOString(),p_ekip:v.ekip?+v.ekip:null},i);return 'Survey planlandı'}})},
 async satla(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  dlg({t:'Survey Atla',s:`<b>${esc(no)}</b> için survey yapılmayacak. Sebebi sipariş geçmişine yazılır.`,f:[{k:'sebep',l:'Sebep',type:'area',req:1}],ok:'Atla',tone:'w',run:async(v,i)=>{await rpc('survey_atla',{p_siparis:sid,p_sebep:v.sebep},i);return 'Survey atlandı'}})},
 async sgir(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  const {data:sv}=await sb.from('survey').select('id,durum').eq('siparis_id',sid).maybeSingle();
  if(!sv){notice('Önce survey planlanmalı');return}
  dlg({t:'Survey Sonucu',s:`<b>${esc(no)}</b> ölçüleri. Ölçü ya da fotoğraf gerekli. Fotoğrafı sipariş sayfasındaki Fotoğraflar kartından yükle.`,f:[{k:'o',l:'Ölçüler (fotoğraf yüklediysen boş bırakabilirsin)',type:'olcu'}],ok:'Surveyi Tamamla',tone:'g',run:async(v,i)=>{
   const rows=v.o.map(r=>({survey_id:sv.id,alan:r.alan||'Alan',genislik_cm:r.g?+r.g:null,yukseklik_cm:r.y?+r.y:null}));
   if(rows.length){const {error}=await sb.from('survey_olcu').insert(rows);if(error)throw error}
   await rpc('survey_tamamla',{p_siparis:sid},i);return 'Survey tamamlandı'}})},
 async monay(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  dlg({t:'Müşteri Onayı',s:`<b>${esc(no)}</b> için müşterinin onayını kaydet. Onayı müşteri verir, sen kaydedersin.`,f:[{k:'kim',l:'Onaylayan Kişi',req:1},{k:'tarih',l:'Onay Tarihi',type:'date',v:bugun()},{k:'ac',l:'Açıklama (isteğe bağlı)',type:'area'}],ok:'Kaydet',run:async(v,i)=>{await rpc('musteri_onay_kaydet',{p_siparis:sid,p_onaylayan:v.kim,p_tarih:v.tarih||null,p_belge:null,p_aciklama:v.ac||null},i);return 'Müşteri onayı kaydedildi'}})},
 async sonay(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  conf('Siparişi Onayla',`<b>${esc(no)}</b> üretime geçecek: parçalar ve rota adımları oluşur, termin bugünden başlar. Geri alınamaz.`,async(v,i)=>{const r=await rpc('siparis_onayla',{p_siparis:sid},i);const e=(r&&r.stok_eksik)||[];return e.length?`Onaylandı · ${e.length} hazır üründe stok eksik`:'Sipariş onaylandı, üretime geçti'})},
 async hgon(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  dlg({t:'Hakediş Gönderildi',s:`<b>${esc(no)}</b> hakedişi gönderildi olarak işaretlenecek.`,f:[{k:'fn',l:'Fatura No (isteğe bağlı)'}],ok:'İşaretle',run:async(v,i)=>{const h=await hid(sid,'hazirlanacak');await rpc('hakedis_ilerle',{p_hakedis:h,p_yeni:'gonderildi',p_fatura_no:v.fn||null},i);return 'Hakediş gönderildi'}})},
 async hode(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  conf('Hakediş Ödendi',`<b>${esc(no)}</b> hakedişi ödendi olarak işaretlenecek.`,async(v,i)=>{const h=await hid(sid,'gonderildi');await rpc('hakedis_ilerle',{p_hakedis:h,p_yeni:'odendi',p_fatura_no:null},i);return 'Hakediş ödendi'},'İşaretle','g')},
 async kargo(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  dlg({t:'Kargo Girişi',s:`<b>${esc(no)}</b> kargoya verildi. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`,f:[{k:'firma',l:'Kargo Firması',type:'select',o:['Yurtiçi','Aras','MNG','Sürat','PTT','Diğer'].map(z=>[z,z])},{k:'no',l:'Kargo / Takip No',req:1},{k:'fn',l:'Fatura No (isteğe bağlı)'}],ok:'Kargoyu Kapat',run:async(v,i)=>{await rpc('kargo_kapat',{p_siparis:sid,p_kargo_no:v.no,p_firma:v.firma,p_fatura_no:v.fn||null},i);return 'Kargo kaydedildi, sipariş kapandı'}})},
 async mkapat(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  dlg({t:'Montajı Bitir ve Kapat',s:`<b>${esc(no)}</b> teslim edildi olarak kapanacak ve hakedişe düşecek. Teslim tutanağı kapanışı engellemez.`,f:[{k:'ta',l:'Teslim Alan Kişi',req:1}],ok:'Kapat',tone:'g',run:async(v,i)=>{await rpc('montaj_kapat',{p_siparis:sid,p_teslim_alan:v.ta},i);return 'Montaj kapandı'}})},
 async sahaya(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  conf('Sahaya Çıkar',`<b>${esc(no)}</b> için montaj bugün başlıyor olarak işaretlenecek.`,async()=>{const {error}=await sb.from('montaj_isi').update({sahada_bas:bugun()}).eq('siparis_id',sid);if(error)throw error;return 'Ekip sahaya çıktı'},'Sahaya Çıkar')},
 async ekip(b){const sid=+b.dataset.sid,E=await ekip(),no=await sipNo(sid);
  const {data:m}=await sb.from('montaj_isi').select('ekip_id,randevu').eq('siparis_id',sid).maybeSingle();
  if(!m){notice('Bu sipariş için montaj işi yok');return}
  dlg({t:'Montaj Ekibi',s:`<b>${esc(no)}</b> için ekip ve randevu günü.`,f:[{k:'ekip',l:'Ekip',type:'select',req:1,o:[['','Ekip seçin'],...E.map(z=>[z.id,titleTr(z.ad)+(z.il?' · '+titleTr(z.il):'')])]},{k:'r',l:'Randevu Günü',type:'date',v:m.randevu||''}],ok:'Kaydet',run:async v=>{const {error}=await sb.from('montaj_isi').update({ekip_id:+v.ekip,randevu:v.r||null}).eq('siparis_id',sid);if(error)throw error;return 'Montaj ekibi kaydedildi'}});
  const sl=q('#mf_ekip');if(sl&&m.ekip_id)sl.value=m.ekip_id},
 async sevk(b){const sid=+b.dataset.sid,no=await sipNo(sid);
  const {data:P}=await sb.from('parca').select('id,no,durum,kalem!inner(siparis_id,urun(ad))').eq('kalem.siparis_id',sid).eq('durum','hazir').order('id');
  const {data:KH}=await sb.from('kalem').select('id,miktar,birim,urun(kod,ad)').eq('siparis_id',sid).eq('tur','hazir').order('id');
  const ids=(KH||[]).map(z=>z.id);const rem={};
  if(ids.length){const {data:H}=await sb.from('stok_hareket').select('kalem_id,tip,miktar').in('kalem_id',ids);(H||[]).forEach(h=>{const m=+h.miktar;rem[h.kalem_id]=(rem[h.kalem_id]||0)+(h.tip==='ayir'?m:(h.tip==='ayir_iptal'||h.tip==='cikis')?-m:0)})}
  const HK=(KH||[]).filter(z=>(rem[z.id]||0)>0);
  const f=[{k:'p',l:'Hazır Parçalar (üretimden)',type:'list',o:(P||[]).map(z=>[z.id,esc(titleTr(z.kalem?.urun?.ad||'Parça')).slice(0,60)+' · '+z.no,true])},
   ...HK.map(z=>({k:'h'+z.id,l:`Stoktan: ${esc(z.urun?.kod||'')} · ${esc(titleTr(z.urun?.ad||'')).slice(0,50)} (ayrılmış ${rem[z.id]})`,type:'number',step:'any',v:String(rem[z.id])}))];
  if(!(P||[]).length&&!HK.length){notice('Sevke hazır parça ya da ayrılmış stok yok');return}
  dlg({t:'Sevk Et',s:`<b>${esc(no)}</b> · yüklenecek parçaları işaretle. Stoktan giden ürünün miktarını gir, 0 ya da boş bırakırsan gitmez.`,f,ok:'Sevk Et',run:async(v,i)=>{const hz={};HK.forEach(z=>{const m=+v['h'+z.id];if(m>0){if(m>rem[z.id])throw new Error(`${z.urun?.kod||'Kalem'} için ayrılmış miktar ${rem[z.id]}`);hz[z.id]=m}});
   await rpc('sevk_olustur',{p_siparis:sid,p_parcalar:(v.p||[]).map(Number),p_hazir:hz},i);return 'Sevk kaydedildi'}})},
 async abasla(b){const kid=+b.dataset.kid,bid=+b.dataset.bid;if(b.dataset.busy)return;b.dataset.busy=1;
  try{const {data}=await sb.from('adim').select('id,parca!inner(qr,kalem_id)').eq('bolum_id',bid).eq('durum','sirada').eq('parca.kalem_id',kid);
   if(!(data||[]).length)throw new Error('Başlatılacak adım yok');
   for(const a of data)await rpc('adim_basla',{p_qr:a.parca.qr,p_tezgah:null});done('İş başladı')}catch(e){notice(hata(e))}finally{delete b.dataset.busy}},
 async abitir(b){const kid=+b.dataset.kid,bid=+b.dataset.bid;
  conf('İşi Bitir','Bu iş bitti olarak işaretlenecek ve rotadaki sıradaki bölüme düşecek.',async()=>{const {data}=await sb.from('adim').select('id,parca!inner(qr,kalem_id)').eq('bolum_id',bid).eq('durum','calisiyor').eq('parca.kalem_id',kid);
   if(!(data||[]).length)throw new Error('Çalışan adım yok');for(const a of data)await rpc('adim_bitir',{p_qr:a.parca.qr});return 'İş bitti'},'Bitti','g')},
 async asorun(b){const bid=+b.dataset.bid;
  const {data}=await sb.from('adim').select('id,parca!inner(qr,no,kalem!inner(urun(ad),siparis!inner(no)))').eq('bolum_id',bid).eq('durum','calisiyor');
  if(!(data||[]).length){notice('Çalışan iş yok');return}
  dlg({t:'Sorun Bildir',s:'Çalışan işi bekletir; sorun çözülünce yeniden başlatılır.',f:[{k:'a',l:'Hangi İş',type:'select',req:1,o:data.map(a=>[a.parca.qr,a.parca.kalem.siparis.no+' · '+titleTr(a.parca.kalem.urun?.ad||'').slice(0,40)+' · '+a.parca.no])},{k:'se',l:'Sebep',type:'select',o:[['malzeme','Malzeme'],['cizim','Çizim'],['makine','Makine'],['kalite','Kalite'],['mola','Mola'],['diger','Diğer']]},{k:'ac',l:'Açıklama (isteğe bağlı)',type:'area'}],ok:'Bildir',tone:'w',run:async(v,i)=>{await rpc('adim_beklet',{p_qr:v.a,p_sebep:v.se,p_aciklama:v.ac||null},i);return 'Sorun bildirildi, iş bekletildi'}})},
 async malz(b){const tip=b.dataset.tip;const {data:M}=await sb.from('malzeme_durum').select('id,kod,ad,birim,eldeki').order('ad');
  dlg({t:tip==='giris'?'Malzeme Girişi':'Malzeme Çıkışı',f:[{k:'m',l:'Malzeme',type:'select',req:1,o:(M||[]).map(z=>[z.id,z.kod+' · '+z.ad+' ('+nf(z.eldeki)+' '+(z.birim||'')+')'])},{k:'n',l:'Miktar',type:'number',step:'any',req:1},{k:'ac',l:'Açıklama (isteğe bağlı)'}],ok:'Kaydet',tone:tip==='giris'?'g':'p',run:async(v,i)=>{if(!(+v.n>0))throw new Error('Miktar sıfırdan büyük olmalı');await rpc('malzeme_islem',{p_malzeme:+v.m,p_tip:tip,p_miktar:+v.n,p_siparis:null,p_aciklama:v.ac||null,p_satin:null},i);return tip==='giris'?'Giriş kaydedildi':'Çıkış kaydedildi'}})}
};

A.ykay=async b=>{const YN=window._yn;if(!YN)return;const err={};
 if(!String(YN.no||'').trim())err.no='Sipariş no gerekli';if(!YN.mk)err.mk='Marka seç';if(!YN.by)err.by='İstasyon seç';if(!(+YN.tg>0))err.tg='Termin gün sayısı gir';
 YN.err=err;if(Object.keys(err).length){notice('Eksik alan var, kırmızı işaretlenenleri tamamla');route();return}
 const {data:me}=await sb.rpc('kisi_id');const tes={'Montajlı':'montajli','Kargo':'kargo','Fabrika Teslim':'fabrika'}[YN.tes]||'montajli';
 let warn='';
 const bu=await sb.from('bayi').update({il:YN.il||null,ilce:YN.ilce||null,adres:YN.adr||null,yetkili:YN.yet||null,telefon:YN.tel||null}).eq('id',YN.by);if(bu.error)warn=' (istasyon bilgisi güncellenemedi)';
 if(YN.fm){const mu=await sb.from('musteri').update({vergi_dairesi:YN.vd||null,vergi_no:YN.vn||null,fatura_adresi:YN.fa||null}).eq('id',YN.fm);if(mu.error)warn=' (vergi bilgisi güncellenemedi)'}
 const {data:sp,error}=await sb.from('siparis').insert({no:String(YN.no).trim(),bayi_id:YN.by,katalog:YN.kat||null,teslim:tes,termin_gun:+YN.tg,acan_id:me||null,sorumlu_id:me||null,fatura_musteri_id:YN.fm||null,siparis_tarihi:YN.tarih||null}).select('id').single();
 if(error){notice(hata(error.message||String(error)));return}
 const U=cache.u||[];const rows=YN.k.map(id=>{const z=U.find(q=>q.id===id);return z?{siparis_id:sp.id,urun_id:z.id,tur:z.tur,birim:z.birim,miktar:+(YN.qm[id]||1)}:null}).filter(Boolean);
 if(rows.length){const r=await sb.from('kalem').insert(rows);if(r.error){await sb.from('siparis').delete().eq('id',sp.id);notice(hata(r.error.message||String(r.error)));return}}
 window._yn=null;cache.sl=null;cache.am=null;cache.ym=null;location.hash='#/siparis/'+sp.id;notice('Sipariş taslağı kaydedildi'+warn)};
A.ymarka=()=>{const YN=window._yn||{};dlg({t:'Yeni Marka',s:'Alt marka olarak eklenir (OPET, SUNPET…).',f:[{k:'ad',l:'Marka Adı',req:1}],ok:'Ekle',run:async v=>{const {data,error}=await sb.from('musteri').insert({ad:String(v.ad).trim(),ust_musteri_id:YN.fm||null}).select('id').single();if(error)throw error;cache.ym=null;if(window._yn){window._yn.mk=data.id;window._yn.by=null}route();return 'Marka eklendi'}})};
A.yist=()=>{const YN=window._yn||{};if(!YN.mk){notice('Önce marka seç');return}dlg({t:'Yeni İstasyon',s:'Seçili markanın altına eklenir.',f:[{k:'ad',l:'İstasyon Adı',req:1},{k:'il',l:'İl'},{k:'ilce',l:'İlçe'},{k:'adres',l:'Açık Adres'}],ok:'Ekle',run:async v=>{const mk=(cache.ym&&cache.ym.m||[]).find(z=>z.id===YN.mk);const {data,error}=await sb.from('bayi').insert({ad:String(v.ad).trim(),il:v.il||null,ilce:v.ilce||null,adres:v.adres||null,musteri_id:YN.mk,musteri:mk?mk.ad:null}).select('id').single();if(error)throw error;cache.ym=null;if(window._yn){window._yn.by=data.id;window._yn.il=v.il||'';window._yn.ilce=v.ilce||'';window._yn.adr=v.adres||''}route();return 'İstasyon eklendi'}})};

A.byet=async b=>{const id=+b.dataset.bid;if(!id){notice('Bayi bulunamadı');return}
 dlg({t:'Yetkili Bilgisi',s:'İstasyon yetkilisi ve telefonu.',f:[{k:'y',l:'Yetkili',v:b.dataset.y||''},{k:'t',l:'Telefon',v:b.dataset.t||'',type:'tel'}],ok:'Kaydet',run:async v=>{const {error}=await sb.from('bayi').update({yetkili:v.y||null,telefon:v.t||null}).eq('id',id);if(error)throw error;return 'Yetkili bilgisi kaydedildi'}})};
A.masraf=async b=>{const sid=+b.dataset.sid,no=await sipNo(sid);
 const {data:m}=await sb.from('montaj_isi').select('id').eq('siparis_id',sid).maybeSingle();if(!m){notice('Bu sipariş için montaj işi yok');return}
 dlg({t:'Montaj Masrafı',s:`<b>${esc(no)}</b> · isteğe bağlı kayıt, sadece yönetici ve montaj sorumlusu görür.`,f:[{k:'tur',l:'Masraf Türü',type:'select',o:['Yakıt','Konaklama','Yemek','Malzeme','Diğer'].map(z=>[z,z])},{k:'tutar',l:'Tutar (₺)',type:'number',step:'any',req:1},{k:'tarih',l:'Tarih',type:'date',v:bugun()},{k:'ac',l:'Açıklama (isteğe bağlı)'}],ok:'Kaydet',run:async v=>{if(!(+v.tutar>0))throw new Error('Tutar sıfırdan büyük olmalı');const {data:me}=await sb.rpc('kisi_id');const {error}=await sb.from('montaj_masraf').insert({montaj_isi_id:m.id,tarih:v.tarih||bugun(),tur:v.tur,tutar:+v.tutar,aciklama:v.ac||null,kisi_id:me||null});if(error)throw error;return 'Masraf kaydedildi'}})};

/* ===== dosya ve fotoğraf: yükle · izle · indir · sil ===== */
const BK='dosyalar',stg=()=>sb.storage.from(BK);
const temiz=n=>String(n).normalize('NFKD').replace(/[^\w.\-]+/g,'_').replace(/^_+|_+$/g,'').slice(-50)||'dosya';
const resim=f=>/^image\//.test(f.type);
async function kucult(f,max,kal){const bm=await createImageBitmap(f);const r=Math.min(1,max/Math.max(bm.width,bm.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*r));c.height=Math.max(1,Math.round(bm.height*r));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('Resim işlenemedi')),'image/jpeg',kal))}
async function yukle(f,klasor){if(f.size>40*1024*1024)throw new Error(f.name+' 40 MB sınırını aşıyor');
 const kok=`v2/${klasor}/${Date.now()}-${Math.random().toString(36).slice(2,6)}-${temiz(f.name.replace(/\.[^.]+$/,''))}`;
 if(resim(f)){const yol=kok+'.jpg';const [b,t]=await Promise.all([kucult(f,1800,.85),kucult(f,360,.7)]);
  let r=await stg().upload(yol,b,{contentType:'image/jpeg'});if(r.error)throw r.error;
  r=await stg().upload(yol+'.th.jpg',t,{contentType:'image/jpeg'});if(r.error){await stg().remove([yol]);throw r.error}
  return {yol,ad:f.name}}
 const ext=(f.name.match(/\.[A-Za-z0-9]{1,5}$/)||[''])[0].toLowerCase();const yol=kok+ext;
 const r=await stg().upload(yol,f,{contentType:f.type||'application/octet-stream'});if(r.error)throw r.error;return {yol,ad:f.name}}
const adOf=yol=>String(yol||'').split('/').pop().replace(/^\d+-(?:[a-z0-9]{4}-)?/,'');
const yardimci={async imzala(yollar,ops){if(!yollar.length)return {};const {data}=await stg().createSignedUrls(yollar,3600,ops);const m={};(data||[]).forEach(z=>{if(z.signedUrl)m[z.path]=z.signedUrl});return m}};
/* büyük görüntüleyici: Esc, ok tuşları ve tarayıcının geri tuşu kapatır */
let VW=null;
function vwKapat(geri){if(!VW)return;const o=VW.el;VW=null;o.remove();document.removeEventListener('keydown',vwKey);if(geri&&history.state&&history.state.vw)history.back()}
function vwKey(e){if(!VW)return;if(e.key==='Escape')vwKapat(true);else if(e.key==='ArrowRight')vwGit(1);else if(e.key==='ArrowLeft')vwGit(-1)}
window.addEventListener('popstate',()=>{if(VW)vwKapat(false)});
async function vwGit(d){if(!VW)return;VW.i=(VW.i+d+VW.items.length)%VW.items.length;await vwCiz()}
async function vwCiz(){if(!VW)return;const z=VW.items[VW.i],o=VW.el;q('.vwt',o).textContent=z.ad+'  ·  '+(VW.i+1)+' / '+VW.items.length;let sg={};try{sg=await yardimci.imzala([z.yol])}catch(e){}if(!VW||VW.items[VW.i]!==z)return;const u=sg[z.yol];
 q('.vwt',o).textContent=z.ad+'  ·  '+(VW.i+1)+' / '+VW.items.length;
 q('.vws',o).innerHTML=!u?'<div class="vwm">Dosya açılamadı</div>':resim({type:/\.(jpe?g|png|gif|webp|heic)$/i.test(z.yol)?'image/x':''})?`<img src="${u}" alt="${esc(z.ad)}">`:`<div class="vwm"><b>${esc(z.ad)}</b><br>Bu dosya türü burada gösterilemiyor. İndirip aç.</div>`;
 q('[data-vw=sil]',o).style.display=z.sil?'':'none';q('[data-vw=gez]',o).style.display=VW.items.length>1?'':'none'}
function vwAc(items,i){if(VW)vwKapat(false);const el=document.createElement('div');el.className='vwo';
 el.innerHTML=`<div class="vwb"><span class="vwt"></span><span data-vw="gez" style="display:flex;gap:8px"><span class="bt l" data-vw="on">‹ Önceki</span><span class="bt l" data-vw="sn">Sonraki ›</span></span><span class="bt l" data-vw="in">İndir</span><span class="bt r" data-vw="sil">Sil</span><span class="bt p" data-vw="x">Kapat</span></div><div class="vws"><div class="vwm">Yükleniyor…</div></div>`;
 document.body.appendChild(el);VW={el,items,i};history.pushState({vw:1},'');document.addEventListener('keydown',vwKey);
 el.onclick=async e=>{const b=e.target.closest('[data-vw]');if(!b){if(e.target.classList.contains('vws'))vwKapat(true);return}const k=b.dataset.vw;
  if(k==='x')vwKapat(true);else if(k==='on')vwGit(-1);else if(k==='sn')vwGit(1);
  else if(k==='in'){const z=VW.items[VW.i];const m=await yardimci.imzala([z.yol],{download:z.ad});if(m[z.yol]){const a=document.createElement('a');a.href=m[z.yol];a.download=z.ad;document.body.appendChild(a);a.click();a.remove()}else notice('Dosya indirilemedi')}
  else if(k==='sil'){const z=VW.items[VW.i];conf('Dosyayı Sil',`<b>${esc(z.ad)}</b> kalıcı olarak silinecek.`,async()=>{if(!z.sil)throw new Error('Bu dosya silinemez');await stg().remove([z.yol,z.yol+'.th.jpg']);const r=await sb.from(z.tablo).delete().eq('id',z.id);if(r.error)throw r.error;vwKapat(true);return 'Dosya silindi'},'Sil','r')}};
 vwCiz()}
const SILINEBILIR=yol=>String(yol||'').startsWith('v2/');  /* 1.x'ten gelen dosyalara dokunulmaz */
 window.farkIni=async sid=>{const h=document.getElementById('farkc');if(!h)return;try{const {data,error}=await sb.from('fark_karti').select('id,aciklama,durum,acildi_at,eski_surum,kalem!inner(siparis_id,urun(kod,ad))').eq('kalem.siparis_id',sid).order('id',{ascending:false});if(error)throw error;const D=data||[];const bk=D.filter(z=>z.durum==='bekliyor').length;
  const P=(t,c)=>`<span class="pill ${c}">${t}</span>`;
  h.innerHTML=`<div class="ch"><b>Çizim Değişiklikleri</b><span>${D.length?(bk?bk+' karar bekliyor':D.length+' kayıt'):'kayıt yok'}</span></div>${D.map(z=>`<div class="tr" style="--c:1fr auto;padding:12px 24px;align-items:center"><span><b>${esc(z.kalem?.urun?.kod||'')}</b> · ${esc(z.aciklama||'')}<br><small class="mut">v${z.eski_surum} · ${new Date(z.acildi_at).toLocaleDateString('tr-TR')}</small></span>${z.durum==='bekliyor'?`<span class="flex"><span class="bt g" data-act="fkar" data-f="${z.id}" data-o="0">Reddet</span><span class="bt p" data-act="fkar" data-f="${z.id}" data-o="1">Onayla</span></span>`:P(z.durum==='onay'?'Onaylandı':'Reddedildi',z.durum==='onay'?'g':'m')}</div>`).join('')}<div style="padding:12px 24px"><span class="bt g" data-act="fac" data-sid="${sid}">Fark Kartı Aç</span></div>`}catch(e){h.innerHTML='<div class="ch"><b>Çizim Değişiklikleri</b><span>yüklenemedi</span></div>'}};
window.dosyaIni=async(sid,tum)=>{const host=document.getElementById('fotoc');try{await dosyaIni2(sid,host)}catch(e){if(host)host.innerHTML='<div class="ch"><b>Fotoğraflar</b><span>yüklenemedi</span></div><div class="mut" style="padding:0 20px 18px">'+esc(hata(e))+'</div>'}};
async function dosyaIni2(sid,host){
 const [sv,mf]=await Promise.all([sb.from('survey').select('id,durum,survey_foto(id,yol,at)').eq('siparis_id',sid).maybeSingle(),sb.from('dosya').select('id,yol,at,tip').eq('siparis_id',sid).eq('tip','montaj_foto').order('at')]);
 const F=[...((sv.data&&sv.data.survey_foto)||[]).map(z=>({...z,grup:'Survey',tablo:'survey_foto'})),...(mf.data||[]).map(z=>({...z,grup:'Montaj',tablo:'dosya'}))].map(z=>({id:z.id,yol:z.yol,ad:adOf(z.yol),grup:z.grup,tablo:z.tablo,sil:SILINEBILIR(z.yol),at:z.at}));
 window._fotoSv=sv.data;window.__F=F;
 if(host){const th=await yardimci.imzala(F.map(z=>z.yol+'.th.jpg'));const fb=F.some(z=>!th[z.yol+'.th.jpg'])?await yardimci.imzala(F.filter(z=>!th[z.yol+'.th.jpg']).map(z=>z.yol)):{};
  host.innerHTML=`<div class="ch"><b>Fotoğraflar</b><span>${F.length?F.length+' fotoğraf':'henüz yok'}</span></div><div class="fgrid2">${F.map((z,i)=>`<div class="ft" data-fi="${i}" role="button" tabindex="0" aria-label="${esc(z.grup+' fotoğrafı')}">${(th[z.yol+'.th.jpg']||fb[z.yol])?`<img loading="lazy" src="${th[z.yol+'.th.jpg']||fb[z.yol]}" alt="">`:'<i></i>'}<em>${z.grup}</em></div>`).join('')||'<div class="mut" style="grid-column:1/-1;padding:6px 2px">Fotoğraf eklenince burada görünür</div>'}</div><div style="display:flex;gap:8px;flex-wrap:wrap;padding:0 20px 18px"><span class="bt l" data-act="fyuk" data-sid="${sid}" data-g="montaj">+ Montaj Fotoğrafı</span>${sv.data&&sv.data.durum!=='atlandi'?`<span class="bt l" data-act="fyuk" data-sid="${sid}" data-g="survey">+ Survey Fotoğrafı</span>`:''}</div>`;
  host.querySelectorAll('[data-fi]').forEach(e=>{const go=()=>vwAc(F,+e.dataset.fi);e.onclick=go;e.onkeydown=k=>{if(k.key==='Enter')go()}})}}
A.fyuk=async b=>{const sid=+b.dataset.sid,g=b.dataset.g,no=await sipNo(sid);
 let svId=null,miId=null;
 if(g==='survey'){const {data}=await sb.from('survey').select('id,durum').eq('siparis_id',sid).maybeSingle();if(!data){notice('Önce survey planlanmalı');return}svId=data.id}
 dlg({t:g==='survey'?'Survey Fotoğrafı':'Montaj Fotoğrafı',s:`<b>${esc(no)}</b> · fotoğraflar küçültülüp yüklenir.`,f:[{k:'f',l:'Fotoğraflar',type:'file',req:1}],ok:'Yükle',tone:'g',run:async(v,i,p)=>{let n=0;
  for(const f of v.f){p(`Yükleniyor ${++n} / ${v.f.length}…`);const r=await yukle(f,`${g}/${sid}`);
   const e=g==='survey'?(await sb.from('survey_foto').insert({survey_id:svId,yol:r.yol})).error:(await sb.from('dosya').insert({siparis_id:sid,tip:'montaj_foto',yol:r.yol,surum:1})).error;
   if(e){await stg().remove([r.yol,r.yol+'.th.jpg']);throw e}}
  return n+' fotoğraf yüklendi'}})};
A.dyuk=async b=>{const sid=+b.dataset.sid,no=await sipNo(sid);
 dlg({t:'Dosya Yükle',s:`<b>${esc(no)}</b> · çizim, onay belgesi ya da başka dosya.`,f:[{k:'tip',l:'Dosya Türü',type:'select',o:[['cizim','Üretim Çizimi'],['onay_belgesi','Müşteri Onay Belgesi'],['diger','Diğer']]},{k:'f',l:'Dosyalar',type:'file',req:1,acc:'image/*,.pdf,.dwg,.dxf,.ai,.cdr,.xlsx,.xls,.docx,.zip',hint:'Resim, PDF, çizim veya ofis dosyası · en çok 40 MB'}],ok:'Yükle',tone:'g',run:async(v,i,p)=>{let n=0;
  const {data:son}=await sb.from('dosya').select('surum').eq('siparis_id',sid).eq('tip',v.tip).order('surum',{ascending:false}).limit(1);let sr=((son&&son[0]&&son[0].surum)||0);
  for(const f of v.f){p(`Yükleniyor ${++n} / ${v.f.length}…`);const r=await yukle(f,`dosya/${sid}`);sr++;
   const {error}=await sb.from('dosya').insert({siparis_id:sid,tip:v.tip,yol:r.yol,surum:sr});if(error){await stg().remove([r.yol,r.yol+'.th.jpg']);throw error}}
  return n+' dosya yüklendi'}})};
A.dac=async b=>{const items=[...document.querySelectorAll('[data-act=dac]')].map(e=>({id:+e.dataset.did,yol:e.dataset.yol,ad:e.dataset.ad||adOf(e.dataset.yol),tablo:'dosya',sil:SILINEBILIR(e.dataset.yol)}));const i=Math.max(0,items.findIndex(z=>z.yol===b.dataset.yol));vwAc(items,i)};

async function hid(sid,durum){const {data}=await sb.from('hakedis').select('id,durum').eq('siparis_id',sid).eq('durum',durum).order('id').limit(1);if(!data||!data[0])throw new Error('Bu durumda hakediş kaydı yok');return data[0].id}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||!A[b.dataset.act])return;e.preventDefault();e.stopPropagation();A[b.dataset.act](b).catch(x=>notice(hata(x)))},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const o=q('.mdo');if(o)o.remove()}});
window.YZ={dlg,conf,A,hata,done,rpc};
})();

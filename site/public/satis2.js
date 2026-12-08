'use strict';
// AtOlye 2.0 · Satış ekranları (Sipariş Detay bandı, Survey, Hakediş, Müşteri ve İstasyonlar, Fark Kartı)
(function(){
const Y=()=>window.YZ||{};
const safe=async(p,d)=>{try{return await p}catch(e){return d}};
const yetkiVergi=()=>ME&&['satis','yonetici'].includes(ME.rol);
const kisiAd=async ids=>{ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return {};const {data}=await sb.from('kisi').select('id,ad').in('id',ids);const m={};(data||[]).forEach(z=>m[z.id]=z.ad);return m};

// ---- sıradaki işlem ve engel
window.nextAct=function(x){const g=gun(x.termin);const gec=g>0&&!['tamam','iptal'].includes(x.asama);let t='—',engel='Yok';
 switch(x.asama){
  case 'survey':t=x.survey_durum==='planlandi'?'Survey Sonucunu Gir':'Survey Planla';engel=x.survey_durum==='planlandi'?'Survey yapılması bekleniyor':'Survey planlanmadı';break;
  case 'onay':t='Müşteri Onayını Kaydet';engel='Müşteri onayı bekleniyor';break;
  case 'uretim':t='Üretim Sürüyor';engel=x.parca_toplam&&x.parca_hazir<x.parca_toplam?(x.parca_toplam-x.parca_hazir)+' parça üretimde':'Yok';break;
  case 'sevk':t='Sevk Edilecek';engel=x.parca_toplam&&x.parca_sevk<x.parca_toplam?(x.parca_toplam-x.parca_sevk)+' parça sevk bekliyor':'Yok';break;
  case 'montaj':t=x.montaj_randevu?'Montajı Kapat':'Randevu Ver';engel=x.montaj_randevu?'Yok':'Montaj randevusu yok';break;
  case 'kargo':t=x.kargo_no?'Kargoyu Kapat':'Kargo No Gir';engel=x.kargo_no?'Yok':'Kargo numarası girilmedi';break;
  case 'hakedis':t='Hakediş Gönder';break;
  case 'tamam':t='Tamamlandı';break;
  case 'iptal':t='İptal Edildi';break}
 if(gec)engel=g+' gün gecikme'+(engel!=='Yok'?' · '+engel:'');
 return {t,engel,gec,g}};

// ---- sorumlu haritası (sipariş id -> ad)
window.sorMap=async function(){if(!cache.sor){const m={};try{const {data}=await sb.from('siparis').select('id,sorumlu_id').not('sorumlu_id','is',null);const kn=await kisiAd((data||[]).map(z=>z.sorumlu_id));(data||[]).forEach(z=>m[z.id]=kn[z.sorumlu_id]||'')}catch(e){}cache.sor=m}return cache.sor};

// ---- Sipariş Detay ek verisi
window.sdExtra=async function(id,x){const out={ok:false,log:[]};try{
 const [s,o]=await Promise.all([safe(sb.from('siparis').select('sorumlu_id,fatura_musteri_id,siparis_tarihi,bayi_id').eq('id',id).maybeSingle().then(r=>r.data),null),safe(sb.from('olay').select('at,tip,kisi_id,veri').eq('siparis_id',id).order('at',{ascending:false}).limit(8).then(r=>r.data||[]),[])]);
 const S=s||{};const [b,fm,kn]=await Promise.all([
  safe(sb.from('bayi').select('id,ad,il,ilce,adres,yetkili,telefon,musteri_id').eq('id',S.bayi_id||x.bayi_id).maybeSingle().then(r=>r.data),null),
  S.fatura_musteri_id?safe(sb.from('musteri').select('id,ad,vergi_dairesi,vergi_no,fatura_adresi').eq('id',S.fatura_musteri_id).maybeSingle().then(r=>r.data),null):Promise.resolve(null),
  safe(kisiAd([S.sorumlu_id,...o.map(z=>z.kisi_id)]),{})]);
 let fm2=fm;if(!fm2&&b&&b.musteri_id)fm2=await safe(sb.from('musteri').select('id,ad,vergi_dairesi,vergi_no,fatura_adresi,ust_musteri_id').eq('id',b.musteri_id).maybeSingle().then(r=>r.data),null);
 out.ok=true;out.s=S;out.b=b;out.fm=fm2;out.sorumlu=S.sorumlu_id?kn[S.sorumlu_id]:'';out.log=o.map(z=>({...z,kisi:kn[z.kisi_id]||''}))}catch(e){console.warn('sdExtra',e)}
 return out};

// ---- durum bandı
window.sdBand=function(x,X,g,gec){const n=nextAct(x);const cell=(l,v,cls)=>`<div><small>${l}</small><b${cls?` class="${cls}"`:''}>${v}</b></div>`;
 const sor=(X&&X.sorumlu)?esc(titleTr(X.sorumlu)):'<span class="ad">atanmadı</span>';
 const trm=x.termin?`${fd(x.termin)}${gec?` <em class="late">${g} gün geçti</em>`:g<0&&!['tamam','iptal'].includes(x.asama)?` <em>${-g} gün kaldı</em>`:''}`:'<span class="ad">girilmedi</span>';
 return `<div class="cd sdb">${cell('Şu An',P(ASAMA[x.asama]||x.asama,'u'))}${cell('Sıradaki İşlem',esc(n.t))}${cell('Sorumlu',sor)}${cell('Termin',trm)}${cell('Engel',n.engel==='Yok'?'<span class="ok">Yok</span>':esc(n.engel),n.engel==='Yok'?'':'blk')}</div>`};

// ---- sağ kolon: fatura firması + teslim adresi
window.sdSag=function(x,X){X=X||{};const b=X.b||{},f=X.fm||{};const kv=(a,v,e)=>`<div class="kv"><span>${a}</span><b>${v?esc(v):`<span class="ad">${e||'girilmedi'}</span>`}</b></div>`;
 const fat=cd('Fatura Firması',f.ad?'üst firma':'',kv('Firma',f.ad?titleTr(f.ad):'')+(yetkiVergi()?kv('Vergi Dairesi',f.vergi_dairesi)+kv('Vergi No',f.vergi_no)+kv('Fatura Adresi',f.fatura_adresi):`<div class="kv"><span></span><b class="mut" style="font-weight:500">Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür</b></div>`));
 const tes=cd('Teslim Adresi',x.teslim?esc(titleTr(x.teslim)):'',kv('İstasyon',titleTr(b.ad||x.bayi))+kv('İl / İlçe',[titleTr(b.il||x.il||''),titleTr(b.ilce||'')].filter(Boolean).join(' / '))+kv('Açık Adres',b.adres)+kv('Yetkili',b.yetkili||x.yetkili)+kv('Telefon',b.telefon||x.telefon)+kv('Müşteri Temsilcisi',X.sorumlu?titleTr(X.sorumlu):'','atanmadı'));
 return fat+tes};

// ---- etkinlik günlüğü
const TIP={aktarim:'1.x’ten aktarıldı',siparis_onay:'Sipariş onaylandı',musteri_onay:'Müşteri onayı kaydedildi',survey_planla:'Survey planlandı',survey_tamam:'Survey tamamlandı',survey_atla:'Survey atlandı',sevk:'Sevk edildi',kargo_kapat:'Kargo kapatıldı',montaj_kapat:'Montaj kapatıldı',fark_ac:'Fark kartı açıldı',fark_karar:'Fark kartı karara bağlandı',hakedis_ilerle:'Hakediş durumu değişti'};
window.sdLog=function(X){const L=(X&&X.log)||[];const r=L.map(z=>`<div class="lg"><i></i><div><b>${esc(TIP[z.tip]||titleTr(String(z.tip||'').replace(/_/g,' ')))}</b><small>${z.kisi?esc(titleTr(z.kisi))+' · ':''}${z.at?new Date(z.at).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):''}</small></div></div>`).join('');
 return `<div class="cd"><div class="ch"><b>Etkinlik Günlüğü</b><span>${L.length?'son '+L.length+' kayıt':'kayıt yok'}</span></div>${r||'<div class="mut" style="padding:4px 24px 18px">Bu sipariş için henüz hareket kaydı yok.</div>'}</div>`};

// ================= SURVEY =================
window.vSurvey=async function(){const L=await satisAll();const sd=x=>x.survey_durum||(x.asama==='survey'?'bekliyor':'');const base=L.filter(x=>sd(x)&&x.asama!=='iptal');const T=[['bekliyor','Bekleyen'],['planlandi','Planlandı'],['yapildi','Yapıldı'],['atlandi','Atlandı']];const n=k=>base.filter(x=>sd(x)===k).length;if(!SY.tab)SY.tab='bekliyor';
 const R=base.filter(x=>sd(x)===SY.tab);const pages=Math.max(1,Math.ceil(R.length/PSZ));SY.p=Math.min(SY.p||0,pages-1);const page=R.slice(SY.p*PSZ,SY.p*PSZ+PSZ);
 if(!page.find(z=>String(z.siparis_id)===String(SY.sel)))SY.sel=page[0]?page[0].siparis_id:null;
 const pl={bekliyor:P('Bekliyor','w'),planlandi:P('Planlandı','b'),yapildi:P('Yapıldı','g'),atlandi:P('Atlandı','b')};
 const items=page.map(x=>`<div class="sv${String(x.siparis_id)===String(SY.sel)?' on':''}" data-sv="${x.siparis_id}"><div><b>${sip(x.no)}</b><small>${esc(titleTr(x.bayi||''))}${x.il?' · '+esc(titleTr(x.il)):''}</small></div><div class="r">${isMontajli(x)?P('Montajlı','b'):P('Kargo','b')}${pl[sd(x)]}<small>${x.survey_tarih?fd(x.survey_tarih):'tarih yok'}</small></div></div>`).join('');
 const sel=page.find(z=>String(z.siparis_id)===String(SY.sel));let det='<div class="cd">'+empty('İş seç','Soldan bir survey işi seç')+'</div>';
 if(sel){const [X,sv]=await Promise.all([sdExtra(sel.siparis_id,sel),safe(sb.from('survey').select('id,durum,tarih,atlama_sebebi,ekip_id,survey_olcu(alan,genislik_cm,yukseklik_cm,aciklama),survey_foto(id)').eq('siparis_id',sel.siparis_id).maybeSingle().then(r=>r.data),null)]);
  const b=X.b||{},d=sd(sel),a=`data-sid="${sel.siparis_id}"`;const O=(sv&&sv.survey_olcu)||[];const nf2=(sv&&sv.survey_foto||[]).length;
  const kv=(l,v,e)=>`<div class="kv"><span>${l}</span><b>${v?esc(v):`<span class="ad">${e||'girilmedi'}</span>`}</b></div>`;
  const btns=d==='bekliyor'?`<span class="bt p xl" data-act="splan" ${a} data-i="takvim">Survey Planla</span><span class="bt g xl" data-act="satla" ${a}>Atla</span>`:d==='planlandi'?`<span class="bt p xl" data-act="sgir" ${a} data-i="kalem">Survey Sonucunu Gir</span><span class="bt l xl" data-act="splan" ${a} data-i="takvim">Tarihi Değiştir</span><span class="bt g xl" data-act="satla" ${a}>Atla</span>`:d==='yapildi'?`<span class="bt p xl" data-href="#/siparis/${sel.siparis_id}" data-i="tik">Onaya Geç</span>`:'';
  det=`<div class="cd"><div class="ch"><b>${sip(sel.no)} · ${esc(titleTr(sel.bayi||''))}</b><span>${esc(pl[d]?String(d)==='bekliyor'?'Bekliyor':d==='planlandi'?'Planlandı':d==='yapildi'?'Yapıldı':'Atlandı':'')}</span></div>
  <div class="sh">Teslim Adresi <small>siparişten gelir, değiştirilemez</small></div>${kv('İl / İlçe',[titleTr(b.il||sel.il||''),titleTr(b.ilce||'')].filter(Boolean).join(' / '))}${kv('Açık Adres',b.adres)}${kv('Yetkili',b.yetkili||sel.yetkili)}${kv('Telefon',b.telefon||sel.telefon)}
  <div class="sh">Survey <small>${sv&&sv.tarih?fd(sv.tarih):'tarih girilmedi'}</small></div>${d==='atlandi'?kv('Atlama Sebebi',sv&&sv.atlama_sebebi):''}
  <div class="sh">Ölçüler <small>${O.length} alan</small></div>${O.map(z=>`<div class="kv"><span>${esc(z.alan||'Alan')}</span><b>${z.genislik_cm?nf(z.genislik_cm):'—'} × ${z.yukseklik_cm?nf(z.yukseklik_cm):'—'} cm</b></div>`).join('')||'<div class="mut" style="padding:2px 24px 10px">Ölçü girilmedi</div>'}
  <div class="sh">Fotoğraflar <small>${nf2} fotoğraf</small></div><div style="padding:2px 24px 16px"><span class="bt l xl" data-act="fyuk" data-sid="${sel.siparis_id}" data-g="survey" data-i="plus">Fotoğraf Yükle</span><div class="mut" style="font-size:12px;margin-top:8px">Hepsi tek yerden yüklenir, kategori seçilmez. Küçültülüp kaydedilir.</div></div>
  <div class="ac">${btns}</div></div>`}
 $.innerHTML=shell('satis',`<div class="sub"><a href="#/satis" style="color:var(--ts)">${ic('geri',16)} Satış</a></div>`+hd('Survey',n('bekliyor')+' iş survey bekliyor · çoğunlukla montajlı işlerde','')+`<div class="tab" id="sy">${T.map(([k,t])=>`<span data-t="${k}" class="${SY.tab===k?'on':''}">${t}<b>${n(k)}</b></span>`).join('')}</div><div class="svg">`+`<div class="cd"><div class="ch"><b>Survey İşleri</b><span>kargo işlerde varsayılan kapalı</span></div>${items||empty('Bu durumda iş yok')}<div class="pgf"><span class="mono">${R.length} iş · sayfa ${SY.p+1} / ${pages}</span><span><span class="bt l" id="pp" data-i="geri">Önceki</span> <span class="bt l" id="pn" data-i="ileri">Sonraki</span></span></div></div>${det}</div>`);
 document.querySelectorAll('#sy span').forEach(e=>e.onclick=()=>{SY.tab=e.dataset.t;SY.p=0;SY.sel=null;vSurvey()});document.getElementById('pp').onclick=()=>{SY.p=Math.max(0,SY.p-1);vSurvey()};document.getElementById('pn').onclick=()=>{SY.p=Math.min(pages-1,SY.p+1);vSurvey()};
 document.querySelectorAll('[data-sv]').forEach(e=>e.onclick=()=>{SY.sel=e.dataset.sv;vSurvey()});bind()};

// ================= HAKEDİŞ =================
window.vHakedis=async function(){const L=await satisAll();const hd2=x=>x.hakedis_durum||(x.asama==='hakedis'?'hazirlanacak':'');const base=L.filter(x=>hd2(x));const T=[['hazirlanacak','Hazırlanacak'],['gonderildi','Gönderildi'],['odendi','Ödendi']];const n=k=>base.filter(x=>hd2(x)===k).length;if(!HK.tab)HK.tab='hazirlanacak';
 const R=base.filter(x=>hd2(x)===HK.tab);const pl={hazirlanacak:P('Hazırlanacak','w'),gonderildi:P('Gönderildi','b'),odendi:P('Ödendi','g')};
 const act=x=>{const d=hd2(x),a=`data-sid="${x.siparis_id}"`;return d==='hazirlanacak'?`<span class="bt p" data-act="hgon" ${a} data-i="cuzdan">Gönderildi İşaretle</span>`:d==='gonderildi'?`<span class="bt g" data-act="hode" ${a} data-i="tik">Ödendi İşaretle</span>`:'<span class="mut">Tamam</span>'};
 const rows=R.slice(0,PSZ*2).map(x=>`<div class="hk" data-hk="${x.siparis_id}"><div class="tr hr" style="--c:28px 150px 110px 1fr 140px 200px"><span class="chv">${ic('ileri',16)}</span><span>${sip(x.no)}<small>${esc(titleTr(x.bayi||''))}</small></span><span>${isMontajli(x)?P('Montaj','b'):P('Kargo','b')}</span><span class="mut">${esc(ASAMA[x.asama]||x.asama||'')}</span><span>${pl[hd2(x)]}</span><span>${act(x)}</span></div><div class="hkd" id="hkd-${x.siparis_id}" hidden></div></div>`).join('');
 const tp=Math.max(1,base.length);
 $.innerHTML=shell('satis',`<div class="sub"><a href="#/satis" style="color:var(--ts)">${ic('geri',16)} Satış</a></div>`+hd('Hakediş','kargo işi gönderilince, montajlı iş montaj kapanınca düşer','<span class="bt l off" title="Birden fazla siparişi tek seferde göndermek için fiyat listesi gerekir">Toplu Gönder · Yakında</span><span class="bt l" id="rp" data-i="dosya">Aylık Rapor</span>')+`<div class="k4">${kp('Hazırlanacak',n('hazirlanacak'),'iş','sizde bekleyen',100*n('hazirlanacak')/tp,'#FF5A1F')}${kp('Gönderildi',n('gonderildi'),'iş','ödeme bekliyor',100*n('gonderildi')/tp,'#E8B923')}${kp('Ödenen',n('odendi'),'iş','kapanan hakediş',100*n('odendi')/tp)}${kp('Toplam',base.length,'iş','montajlı '+base.filter(isMontajli).length+' · kargo '+base.filter(x=>!isMontajli(x)).length,null)}</div><div class="tab" id="hk">${T.map(([k,t])=>`<span data-t="${k}" class="${HK.tab===k?'on':''}">${t}<b>${n(k)}</b></span>`).join('')}</div>`+cd('Hakediş Listesi','satıra tıkla: kalemler ve fatura bilgisi açılır',`<div class="tr h" style="--c:28px 150px 110px 1fr 140px 200px"><span></span><span>Sipariş</span><span>Tür</span><span>Aşama</span><span>Durum</span><span></span></div>`+(rows||empty('Bu durumda iş yok'))));
 document.querySelectorAll('#hk span').forEach(e=>e.onclick=()=>{HK.tab=e.dataset.t;vHakedis()});document.getElementById('rp').onclick=()=>window.print();
 document.querySelectorAll('.hk .hr').forEach(e=>e.onclick=async()=>{const w=e.parentElement,id=w.dataset.hk,box=document.getElementById('hkd-'+id);const open=w.classList.toggle('open');box.hidden=!open;if(!open||box.dataset.l)return;box.dataset.l=1;box.innerHTML='<div class="mut" style="padding:14px 24px">Yükleniyor…</div>';
  try{const x=L.find(o=>String(o.siparis_id)===String(id));const [k,h,X]=await Promise.all([safe(sb.from('kalem').select('miktar,urun(kod,ad,birim)').eq('siparis_id',id).order('id').then(r=>r.data||[]),[]),safe(sb.from('hakedis').select('tur,tutar,fatura_no,gonderildi_at,odendi_at').eq('siparis_id',id).order('id',{ascending:false}).limit(1).then(r=>r.data&&r.data[0]),null),sdExtra(id,x)]);
   const f=X.fm||{};const tut=h&&h.tutar!=null?nf(h.tutar)+' ₺':'<span class="ad">fiyat girilmedi</span>';
   box.innerHTML=`<div class="hkb"><div><div class="sh0">Kalemler <small>${k.length}</small></div>${k.slice(0,12).map(z=>`<div class="kv"><span><span class="kd">${esc(z.urun?.kod||'')}</span> ${esc(titleTr(z.urun?.ad||'')).slice(0,60)}</span><b>${nf(z.miktar)} ${esc(BR[z.urun?.birim]||z.urun?.birim||'')}</b></div>`).join('')||'<div class="mut">Kalem yok</div>'}${k.length>12?`<div class="mut" style="padding-top:6px">+ ${k.length-12} kalem daha, sipariş sayfasında</div>`:''}</div>
   <div><div class="sh0">Hakediş</div><div class="kv"><span>Tutar</span><b>${tut}</b></div><div class="kv"><span>Fatura No</span><b>${h&&h.fatura_no?esc(h.fatura_no):'<span class="ad">girilmedi</span>'}</b></div><div class="kv"><span>Fatura Firması</span><b>${f.ad?esc(titleTr(f.ad)):'<span class="ad">girilmedi</span>'}</b></div>${yetkiVergi()?`<div class="kv"><span>Vergi No</span><b>${f.vergi_no?esc(f.vergi_no):'<span class="ad">girilmedi</span>'}</b></div>`:''}<div style="padding-top:10px"><span class="bt l" data-href="#/siparis/${id}" data-i="ileri">Siparişi Aç</span></div></div></div>`;bind()}catch(er){box.innerHTML='<div class="mut" style="padding:14px 24px">Detay okunamadı</div>'}});
 bind()};

// ================= MÜŞTERİ VE İSTASYONLAR =================
const MU={q:'',il:'',acik:false,sel:null,mk:null};
window.vMusteri=async function(){const [L,M,B]=await Promise.all([satisAll(),fetchAll(()=>sb.from('musteri').select('id,ad,aktif,vergi_dairesi,vergi_no,fatura_adresi,ust_musteri_id').order('id')),fetchAll(()=>sb.from('bayi').select('id,ad,il,ilce,adres,yetkili,telefon,musteri_id').order('id'))]);
 const byId={};M.forEach(z=>byId[z.id]=z);const root=z=>{let c=z,i=0;while(c&&c.ust_musteri_id&&byId[c.ust_musteri_id]&&i++<5)c=byId[c.ust_musteri_id];return c};
 const open=b=>L.filter(o=>String(o.bayi_id)===String(b.id)&&!['tamam','iptal'].includes(o.asama)).length;
 const G={};M.filter(z=>!z.ust_musteri_id).forEach(z=>G[z.id]={f:z,mk:[],ist:[]});
 M.filter(z=>z.ust_musteri_id).forEach(z=>{const r=root(z);if(r&&G[r.id])G[r.id].mk.push(z)});
 const orphan={f:{id:0,ad:'Müşterisiz İstasyonlar'},mk:[],ist:[]};
 B.forEach(b=>{const m=byId[b.musteri_id];const r=m?root(m):null;(r&&G[r.id]?G[r.id]:orphan).ist.push({...b,_m:m,_o:open(b)})});
 const arr=Object.values(G);if(orphan.ist.length)arr.push(orphan);
 const ql=MU.q.toLocaleLowerCase('tr');const iller=[...new Set(B.map(b=>b.il).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
 const fil=g=>g.ist.filter(b=>(!MU.il||b.il===MU.il)&&(!MU.acik||b._o>0)&&(!ql||[b.ad,b.il,b.ilce,b.yetkili,g.f.ad].join(' ').toLocaleLowerCase('tr').includes(ql)));
 const list=arr.map(g=>({g,n:fil(g)})).filter(z=>(!ql&&!MU.il&&!MU.acik)||z.n.length||(!MU.il&&!MU.acik&&String(z.g.f.ad).toLocaleLowerCase('tr').includes(ql)));
 if(!list.find(z=>String(z.g.f.id)===String(MU.sel)))MU.sel=list[0]?list[0].g.f.id:null;
 const left=list.map(({g,n})=>`<div class="mrow${String(g.f.id)===String(MU.sel)?' on':''}" data-mu="${g.f.id}"><div><b>${esc(titleTr(g.f.ad))}</b><small>${g.mk.length?g.mk.length+' marka · ':''}${g.ist.length} istasyon · ${g.ist.reduce((a,b)=>a+b._o,0)} açık iş</small></div>${ic('ileri',16)}</div>`).join('')||'<div class="mut" style="padding:16px 20px">Eşleşen kayıt yok</div>';
 const cur=list.find(z=>String(z.g.f.id)===String(MU.sel));let right='<div class="cd">'+empty('Müşteri seç')+'</div>';
 if(cur){const g=cur.g,f=g.f;if(MU.mk&&!g.mk.find(z=>String(z.id)===String(MU.mk)))MU.mk=null;const ist=cur.n.filter(b=>!MU.mk||String(b.musteri_id)===String(MU.mk));
  const kv=(l,v)=>`<div class="kv"><span>${l}</span><b>${v?esc(v):'<span class="ad">girilmedi</span>'}</b></div>`;
  const info=f.id?cd('Firma Bilgisi',`<span class="bt g" data-act="mduz" data-mid="${f.id}" data-i="kalem">Düzenle</span>`,kv('Firma',titleTr(f.ad))+(yetkiVergi()?kv('Vergi Dairesi',f.vergi_dairesi)+kv('Vergi No',f.vergi_no)+kv('Fatura Adresi',f.fatura_adresi):'<div class="kv"><span></span><b class="mut" style="font-weight:500">Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür</b></div>')):'';
  const chips=g.mk.length?`<div class="tab ymk" style="margin:0 24px 14px"><span data-mk="" class="${MU.mk?'':'on'}">Tüm Markalar</span>${g.mk.map(z=>`<span data-mk="${z.id}" class="${String(MU.mk)===String(z.id)?'on':''}">${esc(titleTr(z.ad))}</span>`).join('')}</div>`:'';
  const rows=ist.map(b=>`<div class="ir"><div class="ii"><b>${esc(titleTr(b.ad))}</b><small>${esc([titleTr(b.il||''),titleTr(b.ilce||'')].filter(Boolean).join(' / ')||'il girilmedi')}${b._m&&g.mk.length?' · '+esc(titleTr(b._m.ad)):''}</small></div><div class="it">${b.yetkili?esc(b.yetkili):'<span class="ad">yetkili yok</span>'}<small>${b.telefon?esc(b.telefon):'telefon yok'}</small></div><div class="ia">${b._o?P(b._o+' açık iş','u'):P('Açık iş yok','b')}</div><div class="ib"><span class="bt l" data-sara="${esc(b.ad)}">Siparişler</span><span class="bt g" data-act="byet" data-bid="${b.id}" data-y="${esc(b.yetkili||'')}" data-t="${esc(b.telefon||'')}">Yetkili</span></div></div>`).join('');
  right=info+`<div style="height:18px"></div>`+cd('İstasyonlar',ist.length+' kayıt',chips+(rows||empty('İstasyon yok','Yeni Kayıt ekranından istasyon eklenir')))}
 $.innerHTML=shell('satis',`<div class="sub"><a href="#/satis" style="color:var(--ts)">${ic('geri',16)} Satış</a></div>`+hd('Müşteri ve İstasyonlar',arr.length+' müşteri · '+B.length+' istasyon','<span class="bt p" data-href="#/yeni" data-i="plus">Yeni Kayıt</span>')+`<div class="mf"><div class="inp" style="display:flex;align-items:center;gap:10px;padding:0 16px;flex:1;min-width:220px">${ic('ara',16,'#111',2)}<input id="mq" value="${esc(MU.q)}" placeholder="Müşteri, istasyon, il ya da yetkili ara" style="border:0;outline:0;background:transparent;flex:1;font:inherit"></div><select class="inp fi" id="mil" style="width:200px"><option value="">Tüm İller</option>${iller.map(i=>`<option value="${esc(i)}"${MU.il===i?' selected':''}>${esc(titleTr(i))}</option>`).join('')}</select><span class="chip${MU.acik?' on':''}" id="macik">Açık İşi Olanlar</span></div><div class="mug"><div>${cd('Müşteriler',list.length+' kayıt',left)}</div><div>${right}</div></div>`);
 const mq=document.getElementById('mq');mq.oninput=()=>{MU.q=mq.value;clearTimeout(window._t);window._t=setTimeout(()=>vMusteri().then(()=>{const n=document.getElementById('mq');n.focus();n.setSelectionRange(n.value.length,n.value.length)}),250)};
 document.getElementById('mil').onchange=e=>{MU.il=e.target.value;vMusteri()};document.getElementById('macik').onclick=()=>{MU.acik=!MU.acik;vMusteri()};
 document.querySelectorAll('[data-mu]').forEach(e=>e.onclick=()=>{MU.sel=e.dataset.mu;MU.mk=null;vMusteri()});document.querySelectorAll('[data-mk]').forEach(e=>e.onclick=()=>{MU.mk=e.dataset.mk||null;vMusteri()});
 document.querySelectorAll('[data-sara]').forEach(e=>e.onclick=()=>{sessionStorage.setItem('ara',e.dataset.sara);AR.q=e.dataset.sara;AR.sel=null;location.hash='#/ara'});bind()};

// ================= FARK KARTI =================
window.farkIni=async function(sid){const h=document.getElementById('farkc');if(!h)return;
 try{const [r,df]=await Promise.all([sb.from('fark_karti').select('id,aciklama,durum,acildi_at,karar_at,eski_surum,acan_id,karar_veren,kalem!inner(siparis_id,urun(kod,ad))').eq('kalem.siparis_id',sid).order('id',{ascending:false}),safe(sb.from('dosya').select('id,yol,tip,surum,at').eq('siparis_id',sid).eq('tip','cizim').order('surum').then(x=>x.data||[]),[])]);
  if(r.error)throw r.error;const D=r.data||[];const kn=await safe(kisiAd(D.flatMap(z=>[z.acan_id,z.karar_veren])),{});const bk=D.filter(z=>z.durum==='bekliyor').length;
  const dt=v=>v?new Date(v).toLocaleDateString('tr-TR',{day:'numeric',month:'short'}):'';
  const fl=(v,lbl)=>{const f=df.find(z=>z.surum===v);return f?`<div class="fv" data-act="dac" data-did="${f.id}" data-yol="${esc(f.yol||'')}" data-ad="${esc(String(f.yol||'').split('/').pop().replace(/^\d+-(?:[a-z0-9]{4}-)?/,''))}" role="button" tabindex="0"><span class="ver">${lbl}</span><div class="fth"><i></i><i></i><i></i></div><small>${esc(String(f.yol||'').split('/').pop().replace(/^\d+-(?:[a-z0-9]{4}-)?/,'')).slice(0,28)}</small><em>Büyüt</em></div>`:`<div class="fv na"><span class="ver">${lbl}</span><small>${lbl.startsWith('Önce')?'dosya bulunamadı':'yeni çizim yüklenmedi'}</small></div>`};
  const kart=z=>{const bek=z.durum==='bekliyor',on=z.durum==='onay';const pill=bek?P('Karar Bekliyor','w'):on?P('Onaylandı','g'):P('Reddedildi','m');
   return `<div class="fk${bek?' bek':''}"><div class="fkh"><div><b><span class="kd">${esc(z.kalem?.urun?.kod||'')}</span> ${esc(titleTr(z.kalem?.urun?.ad||'')).slice(0,60)}</b><small>${kn[z.acan_id]?esc(titleTr(kn[z.acan_id]))+' açtı · ':''}${dt(z.acildi_at)}${z.karar_at?' · karar '+dt(z.karar_at)+(kn[z.karar_veren]?' · '+esc(titleTr(kn[z.karar_veren])):''):''}</small></div>${pill}</div>
   <div class="fkd"><small>Ne Değişti</small><p>${esc(z.aciklama||'')}</p></div>
   <div class="fkc">${fl(z.eski_surum,'Önce · v'+z.eski_surum)}<span class="arr">${ic('ileri',20)}</span>${fl(z.eski_surum+1,'Sonra · v'+(z.eski_surum+1))}</div>
   ${bek?`<div class="fkx"><b>Karar Vermeden Önce</b><ul><li>Onaylarsan çizim v${z.eski_surum+1} geçerli olur, durdurulan adımlar yeniden sıraya girer.</li><li>Termin etkisini üretim müdürü üretim planına bakarak belirler, onaydan sonra terminde değişiklik gerekirse Satış haberdar edilir.</li><li>Maliyet farkı fiyat listesi girildiğinde hesaplanır, şimdilik hesaplanmıyor.</li><li>Müşteri onay belgesini aşağıdaki butondan siparişe ekle.</li></ul><div class="flex"><span class="bt g" data-act="fkar" data-f="${z.id}" data-o="0">Reddet</span><span class="bt p" data-act="fkar" data-f="${z.id}" data-o="1" data-i="tik">Onayla</span></div></div>`:''}</div>`};
  h.innerHTML=`<div class="ch"><b>Çizim Değişiklikleri</b><span>${D.length?(bk?bk+' karar bekliyor':D.length+' kayıt'):'kayıt yok'}</span></div>${D.map(kart).join('')||'<div class="mut" style="padding:2px 24px 14px">Çizim değişikliği yok. Müşteri ya da saha değişiklik isterse buradan Fark Kartı açılır.</div>'}<div class="flex" style="padding:4px 24px 18px"><span class="bt g" data-act="fac" data-sid="${sid}" data-i="plus">Fark Kartı Aç</span><span class="bt g" data-act="dyuk" data-sid="${sid}" data-i="dosya">Müşteri Onay Belgesi Yükle</span></div>`;bind()}
 catch(e){h.innerHTML='<div class="ch"><b>Çizim Değişiklikleri</b><span>yüklenemedi</span></div>'}};

// ================= düzenleme: firma bilgisi =================
const bekle=setInterval(()=>{if(window.YZ&&window.YZ.A){clearInterval(bekle);const {dlg,A,done}=window.YZ;
 A.mduz=async b=>{const id=+b.dataset.mid;const {data:m}=await sb.from('musteri').select('id,ad,vergi_dairesi,vergi_no,fatura_adresi').eq('id',id).maybeSingle();if(!m){notice('Müşteri bulunamadı');return}
  dlg({t:'Firma Bilgisi',s:`<b>${esc(titleTr(m.ad))}</b> · vergi bilgisi sadece Satış ve Yönetici rolünde görünür.`,f:[{k:'vd',l:'Vergi Dairesi',v:m.vergi_dairesi||''},{k:'vn',l:'Vergi No',v:m.vergi_no||''},{k:'fa',l:'Fatura Adresi',type:'area',v:m.fatura_adresi||''}],ok:'Kaydet',run:async v=>{const {error}=await sb.from('musteri').update({vergi_dairesi:v.vd||null,vergi_no:v.vn||null,fatura_adresi:v.fa||null}).eq('id',id);if(error)throw error;return 'Firma bilgisi kaydedildi'}})}}},50);
})();

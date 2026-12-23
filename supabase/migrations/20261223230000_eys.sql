-- Entegre yönetim sistemi: makine kartı ve bakım, saha dosyası, kalite kayıtları, zimmet, doküman dosyası, denetim listesi.
-- Dosyalar özel 'eys' kovasındadır: makine/…, saha/<sipariş>/…, dokuman/…, olay/….

create or replace function v2.makine_yonetir() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce(v2.rol()::text in ('yonetici', 'uretim_mudur'), false) or v2.secg_mi() $$;
-- Saha dosyasını gören ve sahada adım işaretleyen roller.
create or replace function v2.saha_gorur() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce(v2.rol()::text in ('yonetici', 'satis', 'montaj', 'saha', 'ik'), false) or v2.secg_mi() $$;

-- 1. Makine -----------------------------------------------------------------
-- Kartın kendisi envanter tablosudur (20261223200000_makine.sql). Buraya yalnız eksik alanlar eklenir.
alter table v2.makine add column seri_no text check (length(seri_no) <= 60);
alter table v2.makine drop constraint makine_tur_check;
alter table v2.makine add constraint makine_tur_check check (tur in ('uretim', 'destek', 'tesis', 'olcu', 'el'));
create policy secg_yaz on v2.makine for update to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
create policy secg_ekle on v2.makine for insert to authenticated with check ((select v2.secg_mi()));
create trigger iz after insert or update or delete on v2.makine for each row execute function v2._ik_iz();
create table v2.makine_plan (
  id serial primary key,
  makine_id int not null references v2.makine(id) on delete cascade,
  ad text not null check (length(trim(ad)) between 2 and 120),
  tekrar text not null check (tekrar in ('hafta', 'ay', 'ay3', 'ay6', 'yil', 'tek')),
  kim text not null check (kim in ('ic', 'dis', 'yasal')),
  sonraki date,
  saat numeric(4,1) check (saat > 0 and saat <= 99)
);
create index makine_plan_ix on v2.makine_plan (sonraki);
create table v2.makine_bakim (
  id serial primary key,
  makine_id int not null references v2.makine(id),
  plan_id int references v2.makine_plan(id) on delete set null,
  ad text not null,
  kim text not null,
  tarih date not null,
  yapilan text check (length(yapilan) <= 1000),
  saat numeric(4,1) check (saat >= 0),
  yapan text check (length(yapan) <= 80),
  kisi_id int references v2.kisi(id),
  at timestamptz not null default now()
);
create table v2.makine_ariza (
  id serial primary key,
  makine_id int not null references v2.makine(id),
  durdu boolean not null,
  neden text not null check (neden in ('koruma', 'elektrik', 'hidrolik', 'mekanik', 'diger')),
  aciklama text check (length(aciklama) <= 1000),
  siparis_id int references v2.siparis(id),
  bildiren_id int not null references v2.kisi(id),
  acildi_at timestamptz not null default now(),
  parca text check (length(parca) <= 200),
  parca_gun date,
  kapandi_at timestamptz,
  cozum text check (length(cozum) <= 1000),
  durus_saat numeric(6,1) check (durus_saat >= 0)
);
create index makine_ariza_acik on v2.makine_ariza (makine_id) where kapandi_at is null;
create table v2.makine_gunluk (
  makine_id int not null references v2.makine(id) on delete cascade,
  gun date not null default (now() at time zone 'Europe/Istanbul')::date,
  tamam boolean not null,
  notu text check (length(notu) <= 500),
  kisi_id int not null references v2.kisi(id),
  at timestamptz not null default now(),
  primary key (makine_id, gun)
);
create table v2.makine_dosya (
  id serial primary key,
  makine_id int not null references v2.makine(id) on delete cascade,
  tip text not null check (tip in ('talimat', 'risk', 'kilavuz', 'servis', 'diger')),
  ad text not null check (length(trim(ad)) between 2 and 160),
  yol text not null,
  bitis date,
  at timestamptz not null default now()
);
-- Kim hangi makineyi kullanabilir. Bölüm yetkilisi önerir, üretim müdürü onaylar.
create table v2.makine_yetki (
  personel_id int not null references v2.ik_personel(id) on delete cascade,
  makine_id int not null references v2.makine(id) on delete cascade,
  seviye smallint not null check (seviye between 1 and 3),
  oneren_id int references v2.kisi(id),
  onaylayan_id int references v2.kisi(id),
  onay_at timestamptz,
  primary key (personel_id, makine_id)
);

create or replace function v2._sonraki(p_tarih date, p_tekrar text) returns date language sql immutable set search_path to 'pg_catalog'
as $$ select case p_tekrar when 'hafta' then p_tarih + 7 when 'ay' then (p_tarih + interval '1 month')::date when 'ay3' then (p_tarih + interval '3 months')::date
  when 'ay6' then (p_tarih + interval '6 months')::date when 'yil' then (p_tarih + interval '1 year')::date end $$;

-- Bakımı bitirir: geçmişe yazar, planı bir sonraki tarihe taşır, makineyi (açık arızası yoksa) çalışır yapar.
create or replace function v2.makine_bakim_bitir(p_plan int, p_tarih date, p_yapilan text, p_saat numeric, p_yapan text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare p makine_plan; begin
  if not v2.makine_yonetir() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into p from makine_plan where id = p_plan for update;
  if not found then raise exception 'Bakım planı bulunamadı'; end if;
  if p_tarih is null or p_tarih > (now() at time zone 'Europe/Istanbul')::date then raise exception 'Bakım tarihi ileri bir gün olamaz'; end if;
  insert into makine_bakim (makine_id, plan_id, ad, kim, tarih, yapilan, saat, yapan, kisi_id)
    values (p.makine_id, p.id, p.ad, p.kim, p_tarih, nullif(trim(coalesce(p_yapilan, '')), ''), p_saat, nullif(trim(coalesce(p_yapan, '')), ''), v2.kisi_id());
  update makine_plan set sonraki = v2._sonraki(p_tarih, p.tekrar) where id = p.id;
  if p.kim = 'yasal' then update makine set periyodik_son = p_tarih where id = p.makine_id; end if;
  update makine set durum = 'calisiyor' where id = p.makine_id and durum = 'bakimda' and not exists (select 1 from makine_ariza a where a.makine_id = p.makine_id and a.durdu and a.kapandi_at is null);
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- Envanterdeki yasal periyodik kontrol tarihi plandan beslenir; tarih iki yerde ayrı ayrı tutulmaz.
create or replace function v2._makine_periyodik() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare m int := coalesce(new.makine_id, old.makine_id); begin
  if coalesce(new.kim, '') = 'yasal' or coalesce(old.kim, '') = 'yasal' then update makine set periyodik_sonraki = (select min(sonraki) from makine_plan where makine_id = m and kim = 'yasal') where id = m; end if;
  return null; end $$;
create trigger periyodik after insert or update or delete on v2.makine_plan for each row execute function v2._makine_periyodik();

-- Arızayı herkes bildirir. Makine durduysa ya da koruma bozuksa kart "arızalı" olur: koruyucusu çalışmayan makine çalıştırılmaz.
create or replace function v2.makine_ariza_bildir(p_makine int, p_durdu boolean, p_neden text, p_aciklama text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare d boolean := coalesce(p_durdu, false) or p_neden = 'koruma'; begin
  if v2.kisi_id() is null then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  insert into makine_ariza (makine_id, durdu, neden, aciklama, bildiren_id) values (p_makine, d, p_neden, nullif(trim(coalesce(p_aciklama, '')), ''), v2.kisi_id());
  if d then update makine set durum = 'arizali' where id = p_makine; end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'durdu', d); end $$;

create or replace function v2.makine_ariza_kapat(p_ariza int, p_cozum text, p_saat numeric, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare a makine_ariza; begin
  if not v2.makine_yonetir() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if coalesce(trim(p_cozum), '') = '' then raise exception 'Ne yapıldığını yaz'; end if;
  update makine_ariza set kapandi_at = now(), cozum = trim(p_cozum), durus_saat = p_saat where id = p_ariza and kapandi_at is null returning * into a;
  if not found then raise exception 'Açık arıza bulunamadı'; end if;
  update makine set durum = 'calisiyor' where id = a.makine_id and durum = 'arizali' and not exists (select 1 from makine_ariza x where x.makine_id = a.makine_id and x.durdu and x.kapandi_at is null);
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

create or replace function v2.makine_yetki_oner(p_personel int, p_makine int, p_seviye int, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare b smallint; onay boolean := coalesce(v2.rol()::text in ('yonetici', 'uretim_mudur'), false); begin
  select bolum_id into b from makine where id = p_makine and durum <> 'kullanim_disi';
  if not found then raise exception 'Makine bulunamadı'; end if;
  if not (onay or v2.ik_mi() or (v2.rol()::text = 'usta' and v2.yetkili_mi(b))) then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  insert into makine_yetki (personel_id, makine_id, seviye, oneren_id, onaylayan_id, onay_at)
    values (p_personel, p_makine, p_seviye, v2.kisi_id(), case when onay then v2.kisi_id() end, case when onay then now() end)
    on conflict (personel_id, makine_id) do update set seviye = excluded.seviye, oneren_id = excluded.oneren_id, onaylayan_id = excluded.onaylayan_id, onay_at = excluded.onay_at;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'onayli', onay); end $$;
-- p_onay false ise öneri ya da yetki kaldırılır.
create or replace function v2.makine_yetki_karar(p_personel int, p_makine int, p_onay boolean, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if coalesce(v2.rol()::text, '') not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_onay then update makine_yetki set onaylayan_id = v2.kisi_id(), onay_at = now() where personel_id = p_personel and makine_id = p_makine;
  else delete from makine_yetki where personel_id = p_personel and makine_id = p_makine; end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;
-- Makine kartındaki yetkili listesi: özlük kartı görülmeden yalnız ad ve seviye.
create or replace function v2.makine_yetkililer() returns table (makine_id int, personel_id int, ad text, seviye smallint, onayli boolean) language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select y.makine_id, y.personel_id, p.ad, y.seviye, y.onay_at is not null from v2.makine_yetki y join v2.ik_personel p on p.id = y.personel_id and p.cikis is null
  where v2.kisi_id() is not null order by y.seviye desc, p.ad $$;

-- 2. Personel ---------------------------------------------------------------
create table v2.ik_zimmet (
  id serial primary key,
  personel_id int not null references v2.ik_personel(id) on delete cascade,
  ad text not null check (length(trim(ad)) between 2 and 80),
  verildi date not null default current_date,
  yenileme date,
  iade date
);
-- Belge yenilenince eskisi burada kalır (eğitim geçmişi).
create table v2.ik_belge_eski (id serial primary key, personel_id int not null references v2.ik_personel(id) on delete cascade, tur_id int not null references v2.ik_belge_tur(id), alindi date not null, bitis date, yol text, at timestamptz not null default now());
create or replace function v2._ik_belge_eski() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if old.alindi is distinct from new.alindi or old.bitis is distinct from new.bitis then
    insert into ik_belge_eski (personel_id, tur_id, alindi, bitis, yol) values (old.personel_id, old.tur_id, old.alindi, old.bitis, case when old.yol is distinct from new.yol then old.yol end); end if;
  return null; end $$;
create trigger eski after update on v2.ik_belge for each row execute function v2._ik_belge_eski();
alter table v2.ik_belge_tur add column kisa text, add column sutun text check (sutun in ('ozluk', 'secg', 'meslek'));
update v2.ik_belge_tur set sutun = case when ad in ('Mesleki Yeterlilik') then 'meslek' else grup end, kisa = case ad
  when 'İş Sözleşmesi' then 'Sözleşme' when 'KVKK Aydınlatma' then 'KVKK' when 'Görev Tanımı Tebliği' then 'Görev' when 'KKD ve Zimmet Tutanağı' then 'Zimmet'
  when 'Muayene Uygunluğu' then 'Muayene' when 'Temel İSG Eğitimi' then 'İSG' when 'Yüksekte Çalışma' then 'Yüksekte' when 'PO Pasaportu' then 'PO' when 'Zone Eğitimi' then 'Zone' when 'OPET Belgesi' then 'OPET'
  when 'Mesleki Yeterlilik' then 'MYK' end;
insert into v2.ik_belge_tur (ad, grup, zorunlu, sureli, dosya, sira, kisa, sutun) values
  ('Kaynakçı Belgesi', 'secg', 'istege', true, true, 28, 'Kaynak', 'meslek'), ('Kaynakçı Altı Aylık Teyidi', 'secg', 'istege', true, true, 29, 'Teyit', 'meslek');

-- 3. Doküman ----------------------------------------------------------------
alter table v2.ik_dokuman add column rev text check (length(rev) <= 10), add column herkes boolean not null default false;
update v2.ik_dokuman set herkes = true where durum = 'yururlukte' and tur in ('Politika', 'Talimat', 'Çalışma Yöntemi', 'El Kitabı');
create policy herkes_oku on v2.ik_dokuman for select to authenticated using (herkes and durum = 'yururlukte' and (select v2.kisi_id()) is not null);
create table v2.ik_okuma (dokuman_id int not null references v2.ik_dokuman(id) on delete cascade, personel_id int not null references v2.ik_personel(id) on delete cascade, tarih date not null default current_date, primary key (dokuman_id, personel_id));

-- 4. Olay ve kalite ----------------------------------------------------------
alter table v2.ik_olay drop constraint ik_olay_tur_check;
alter table v2.ik_olay add constraint ik_olay_tur_check check (tur in ('ramak', 'kaza', 'tehlike', 'cevre', 'uygunsuzluk', 'sikayet', 'kontrol', 'tetkik')),
  add column karar text check (karar in ('duzelt', 'yeniden', 'musteri', 'hurda', 'uygun')), add column makine_id int references v2.makine(id), add column foto text;
create or replace function v2.kalite_gorur() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce(v2.rol()::text = 'uretim_mudur', false) or v2.secg_mi() $$;
create policy kalite_oku on v2.ik_olay for select to authenticated using (tur in ('uygunsuzluk', 'sikayet', 'kontrol') and (select v2.kalite_gorur()));
create policy kalite_degistir on v2.ik_olay for update to authenticated using (tur in ('uygunsuzluk', 'sikayet', 'kontrol') and (select v2.kalite_gorur())) with check (tur in ('uygunsuzluk', 'sikayet', 'kontrol') and (select v2.kalite_gorur()));

-- 5. Saha dosyası ------------------------------------------------------------
create table v2.saha_dosya (
  id serial primary key,
  siparis_id int not null unique references v2.siparis(id) on delete cascade,
  durum text not null default 'taslak' check (durum in ('taslak', 'onayda', 'onayli', 'sahada', 'kapandi')),
  cevap jsonb not null default '{}' check (jsonb_typeof(cevap) = 'object' and length(cevap::text) < 8000),
  imza jsonb not null default '[]' check (jsonb_typeof(imza) = 'array'),
  gonderen_id int references v2.kisi(id), gonderildi_at timestamptz,
  onaylayan_id int references v2.kisi(id), onay_at timestamptz,
  geri_sebep text check (length(geri_sebep) <= 500),
  risk jsonb, risk_at timestamptz, risk_kisi_id int references v2.kisi(id),
  basladi_at timestamptz, kapandi_at timestamptz, kapanis jsonb,
  guncel_at timestamptz not null default now()
);
-- imza: ıslak imzalanacak kâğıtlar [{kod, ad}]. Fotoğrafları ve ekleri saha_ek tutar.
create table v2.saha_ek (id serial primary key, siparis_id int not null references v2.siparis(id) on delete cascade, tip text not null check (tip in ('platform', 'kaldirma', 'imza', 'teslim')), kod text, yol text not null, at timestamptz not null default now(), kisi_id int references v2.kisi(id));
create index saha_ek_ix on v2.saha_ek (siparis_id);

create or replace function v2._marka(p_siparis int) returns text language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select case when m ~ 'OPET' then 'OPET' when m ~ 'PETROL OF[Iİ]S[Iİ]|(^|\s)PO(\s|$)' then 'PO' end from (select upper(coalesce(mu.ad, b.musteri, '')) m from v2.siparis s join v2.bayi b on b.id = s.bayi_id left join v2.musteri mu on mu.id = b.musteri_id where s.id = p_siparis) x $$;
-- Ekibin sahaya uygunluğu: işin son gününe kadar geçerli olmayan belge adları. Özlük kartı ya da tarih göstermez.
create or replace function v2.saha_ekip(p_siparis int) returns table (id int, ad text, gorev text, eksik text[]) language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ with m as (select ekip_id, greatest(coalesce(plan_bitis, randevu), randevu, current_date) son from v2.montaj_isi where siparis_id = p_siparis)
  select p.id, p.ad, p.gorev, coalesce(array(select t.ad from v2.ik_belge_tur t left join v2.ik_belge b on b.tur_id = t.id and b.personel_id = p.id
      where t.grup = 'secg' and ((t.marka is null and t.zorunlu in ('hepsi', 'saha')) or t.marka = v2._marka(p_siparis)) and (b.id is null or (t.sureli and (b.bitis is null or b.bitis < m.son))) order by t.sira), '{}')
  from m join v2.ik_personel p on p.ekip_id = m.ekip_id and p.yer = 'saha' and p.cikis is null where v2.saha_gorur() order by p.ad $$;

create or replace function v2.saha_ekip_ozet() returns table (siparis_id int, kisi bigint, eksik bigint) language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select m.siparis_id, count(e.id), count(e.id) filter (where cardinality(e.eksik) > 0) from v2.montaj_isi m cross join lateral v2.saha_ekip(m.siparis_id) e
  where m.durum <> 'kapandi' and m.randevu > current_date - 60 group by m.siparis_id $$;

create or replace function v2.saha_yaz(p_siparis int, p_cevap jsonb) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if not (coalesce(v2.rol()::text in ('yonetici', 'satis'), false) or v2.secg_mi()) then raise exception 'Yetki yok'; end if;
  if not exists (select 1 from siparis where id = p_siparis and teslim = 'montajli' and durum in ('taslak', 'onayli')) then raise exception 'Bu siparişe saha dosyası açılmaz'; end if;
  insert into saha_dosya (siparis_id, cevap) values (p_siparis, p_cevap) on conflict (siparis_id) do update set cevap = excluded.cevap, guncel_at = now() where saha_dosya.durum = 'taslak';
  if not found then raise exception 'Dosya onayda ya da onaylı. Değiştirmek için önce düzeltmeye aç'; end if;
  return jsonb_build_object('ok', true); end $$;

create or replace function v2.saha_gonder(p_siparis int, p_imza jsonb, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare d saha_dosya; e text; begin
  if not (coalesce(v2.rol()::text in ('yonetici', 'satis'), false) or v2.secg_mi()) then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into d from saha_dosya where siparis_id = p_siparis for update;
  if not found or d.durum <> 'taslak' then raise exception 'Gönderilecek taslak yok'; end if;
  if jsonb_typeof(p_imza) <> 'array' or jsonb_array_length(p_imza) not between 1 and 12 then raise exception 'İzin listesi okunamadı'; end if;
  foreach e in array array['yuksek', 'platform', 'vinc', 'elektrik', 'pompa', 'sicak', 'kapali', 'kazi', 'sokum'] loop
    if coalesce(d.cevap ->> e, '') not in ('evet', 'hayir') then raise exception 'Cevaplanmamış soru var'; end if; end loop;
  foreach e in array array['yetkili', 'telefon', 'toplanma', 'hastane', 'onay_yetkili', 'yontem'] loop
    if coalesce(trim(d.cevap ->> e), '') = '' then raise exception 'Boş alan var'; end if; end loop;
  if not exists (select 1 from montaj_isi where siparis_id = p_siparis and ekip_id is not null and randevu is not null) then raise exception 'Önce montaj ekibi ve randevu verilmeli'; end if;
  if d.cevap ->> 'platform' = 'evet' and not exists (select 1 from saha_ek where siparis_id = p_siparis and tip = 'platform') then raise exception 'Platform raporu yüklenmedi'; end if;
  if d.cevap ->> 'vinc' = 'evet' and not exists (select 1 from saha_ek where siparis_id = p_siparis and tip = 'kaldirma') then raise exception 'Kaldırma planı yüklenmedi'; end if;
  if exists (select 1 from saha_ekip(p_siparis) where cardinality(eksik) > 0) then raise exception 'Ekipte belgesi eksik kişi var'; end if;
  if not exists (select 1 from saha_ekip(p_siparis)) and coalesce(d.cevap ->> 'ekip_elden', '') <> 'evet' then raise exception 'Ekibin belgeleri kontrol edilmedi'; end if;
  update saha_dosya set durum = 'onayda', imza = p_imza, gonderen_id = v2.kisi_id(), gonderildi_at = now(), geri_sebep = null, onaylayan_id = null, onay_at = null, guncel_at = now() where id = d.id;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- Onay İK müdüründedir (rol ik); yönetici de verebilir. Gönderen kendi formunu onaylayamaz (yönetici hariç).
create or replace function v2.saha_karar(p_siparis int, p_onay boolean, p_sebep text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare d saha_dosya; begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into d from saha_dosya where siparis_id = p_siparis for update;
  if not found or d.durum <> 'onayda' then raise exception 'Onay bekleyen form yok'; end if;
  if p_onay then
    if d.gonderen_id = v2.kisi_id() and v2.rol()::text <> 'yonetici' then raise exception 'Kendi gönderdiğin formu onaylayamazsın'; end if;
    -- Gönderimden sonra ekip ya da tarih değişmiş olabilir.
    if exists (select 1 from saha_ekip(p_siparis) where cardinality(eksik) > 0) then raise exception 'Ekipte belgesi eksik kişi var'; end if;
    update saha_dosya set durum = 'onayli', onaylayan_id = v2.kisi_id(), onay_at = now(), guncel_at = now() where id = d.id;
  else
    if coalesce(trim(p_sebep), '') = '' then raise exception 'Geri gönderme sebebini yaz'; end if;
    update saha_dosya set durum = 'taslak', geri_sebep = trim(p_sebep), guncel_at = now() where id = d.id;
  end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- Onaylı formu düzeltmeye açar: onay, risk kartı ve imzalı kâğıtlar geçersiz olur.
create or replace function v2.saha_duzelt(p_siparis int, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if not (coalesce(v2.rol()::text in ('yonetici', 'satis'), false) or v2.secg_mi()) then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  update saha_dosya set durum = 'taslak', onaylayan_id = null, onay_at = null, risk = null, risk_at = null, risk_kisi_id = null, guncel_at = now() where siparis_id = p_siparis and durum in ('onayda', 'onayli');
  if not found then raise exception 'İş başladı ya da form zaten açık'; end if;
  delete from saha_ek where siparis_id = p_siparis and tip = 'imza';
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- p_risk: {"Alan ayrıldı mı?": true, …}. Tek "hayır" varsa kart kaydedilir ama iş başlatılamaz.
create or replace function v2.saha_risk(p_siparis int, p_risk jsonb, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare ok boolean; begin
  if not v2.saha_gorur() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if jsonb_typeof(p_risk) <> 'object' or (select count(*) from jsonb_object_keys(p_risk)) not between 5 and 20 then raise exception 'Bütün soruları cevapla'; end if;
  select bool_and(value = 'true'::jsonb) into ok from jsonb_each(p_risk);
  update saha_dosya set risk = p_risk, risk_at = now(), risk_kisi_id = v2.kisi_id() where siparis_id = p_siparis and durum = 'onayli';
  if not found then raise exception 'Form onaylı değil'; end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'uygun', ok); end $$;

create or replace function v2.saha_basla(p_siparis int, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare d saha_dosya; begin
  if not v2.saha_gorur() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into d from saha_dosya where siparis_id = p_siparis for update;
  if not found or d.durum <> 'onayli' then raise exception 'Form onaylı değil'; end if;
  if d.risk is null or (d.risk_at at time zone 'Europe/Istanbul')::date <> (now() at time zone 'Europe/Istanbul')::date then raise exception 'Bugünün risk kartı doldurulmadı'; end if;
  if exists (select 1 from jsonb_each(d.risk) where value <> 'true'::jsonb) then raise exception 'Risk kartında Hayır var, iş başlamaz'; end if;
  if exists (select 1 from jsonb_array_elements(d.imza) i where not exists (select 1 from saha_ek e where e.siparis_id = p_siparis and e.tip = 'imza' and e.kod = i ->> 'kod')) then raise exception 'İmzalı kâğıtların fotoğrafı eksik'; end if;
  update saha_dosya set durum = 'sahada', basladi_at = now() where id = d.id;
  update montaj_isi set sahada_bas = coalesce(sahada_bas, (now() at time zone 'Europe/Istanbul')::date) where siparis_id = p_siparis;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

create or replace function v2.saha_kapat(p_siparis int, p_kapanis jsonb, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if not v2.saha_gorur() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  update saha_dosya set durum = 'kapandi', kapandi_at = now(), kapanis = p_kapanis where siparis_id = p_siparis and durum = 'sahada';
  if not found then raise exception 'Sahada açık iş yok'; end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- Onaysız ekip sahaya çıkamaz. Kural 'saha_kilit' ayarı 'kapali' yapılırsa durur; veri aktarımı (oturumsuz) etkilenmez.
create or replace function v2._saha_kilit() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if new.sahada_bas is not null and old.sahada_bas is null and v2.kisi_id() is not null
    and coalesce((select v from ik_ayar where k = 'saha_kilit'), 'acik') <> 'kapali'
    and not exists (select 1 from saha_dosya where siparis_id = new.siparis_id and durum in ('onayli', 'sahada')) then
    raise exception 'Saha formu onaylanmadan ekip sahaya çıkamaz'; end if;
  return new; end $$;
create trigger saha_kilit before update of sahada_bas on v2.montaj_isi for each row execute function v2._saha_kilit();
-- Ekip ya da gün değişirse önceki onay geçersizdir.
create or replace function v2._saha_plan_degisti() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if (new.ekip_id, new.randevu) is distinct from (old.ekip_id, old.randevu) then
    update saha_dosya set durum = 'taslak', onaylayan_id = null, onay_at = null, risk = null, risk_at = null, geri_sebep = 'Montaj ekibi ya da günü değişti' where siparis_id = new.siparis_id and durum in ('onayda', 'onayli');
    if found then delete from saha_ek where siparis_id = new.siparis_id and tip = 'imza'; end if; end if;
  return null; end $$;
create trigger saha_plan after update of ekip_id, randevu on v2.montaj_isi for each row execute function v2._saha_plan_degisti();

-- 6. Denetim listesi ----------------------------------------------------------
create table v2.eys_madde (id serial primary key, madde text not null, istenen text not null, standart text[] not null, kanit text, yol text, durum text not null check (durum in ('var', 'kismen', 'yok')), notu text check (length(notu) <= 500), sira int not null);
-- Maddelerin kendisi ve şirketin durumu veritabanına ayrıca girilir; bu depo herkese açık olduğu için burada durmaz.

-- Menüdeki sayılar. Çağıranın kendi okuma yetkisiyle sayar.
create or replace function v2.eys_sayac() returns jsonb language sql stable set search_path to 'v2', 'pg_temp'
as $$ select jsonb_build_object(
  'bugun', (select count(*) from v2.ik_gorev where yapildi_at is null and son_gun <= (now() at time zone 'Europe/Istanbul')::date),
  'olay', case when v2.kalite_gorur() then (select count(*) from v2.ik_olay where kapandi_at is null and karar is null and duzeltme is null) else 0 end,
  'saha', case when v2.ik_mi() then (select count(*) from v2.saha_dosya where durum = 'onayda')
    when v2.saha_gorur() then (select count(*) from v2.montaj_isi m where m.durum <> 'kapandi' and m.randevu between current_date and current_date + 7 and not exists (select 1 from v2.saha_dosya d where d.siparis_id = m.siparis_id and d.durum <> 'taslak')) else 0 end,
  'makine', (select count(*) from v2.makine where durum = 'arizali')) $$;

-- Yetkiler --------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['makine_plan', 'makine_bakim', 'makine_ariza', 'makine_gunluk', 'makine_dosya', 'makine_yetki', 'ik_zimmet', 'ik_belge_eski', 'ik_okuma', 'saha_dosya', 'saha_ek', 'eys_madde'] loop
    execute format('alter table v2.%I enable row level security', t);
    execute format('revoke all on v2.%I from public, anon, authenticated', t);
    execute format('grant select on v2.%I to authenticated', t);
    execute format('create trigger iz after insert or update or delete on v2.%I for each row execute function v2._ik_iz()', t);
  end loop;
  foreach t in array array['makine_plan', 'makine_bakim', 'makine_ariza', 'makine_gunluk', 'makine_dosya'] loop
    execute format('create policy oku on v2.%I for select to authenticated using ((select v2.kisi_id()) is not null)', t); end loop;
  foreach t in array array['makine_plan', 'makine_dosya', 'makine_ariza'] loop
    execute format('create policy yaz on v2.%I for all to authenticated using ((select v2.makine_yonetir())) with check ((select v2.makine_yonetir()))', t); end loop;
end $$;
grant insert, update, delete on v2.makine_plan, v2.makine_dosya to authenticated;
grant update (parca, parca_gun, siparis_id) on v2.makine_ariza to authenticated;
grant insert on v2.makine_gunluk to authenticated;
create policy ekle on v2.makine_gunluk for insert to authenticated with check (kisi_id = (select v2.kisi_id()) and gun = (now() at time zone 'Europe/Istanbul')::date);
create policy oku on v2.makine_yetki for select to authenticated using ((select v2.ik_mi()) or (select v2.makine_yonetir()));
create policy hepsi on v2.ik_zimmet for all to authenticated using ((select v2.ik_mi())) with check ((select v2.ik_mi()));
create policy oku on v2.ik_belge_eski for select to authenticated using ((select v2.ik_mi()) or ((select v2.secg_mi()) and exists (select 1 from v2.ik_belge_tur t where t.id = tur_id and t.grup = 'secg')));
create policy hepsi on v2.ik_okuma for all to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
grant insert, update, delete on v2.ik_zimmet, v2.ik_okuma to authenticated;
create policy oku on v2.saha_dosya for select to authenticated using ((select v2.saha_gorur()));
create policy oku on v2.saha_ek for select to authenticated using ((select v2.saha_gorur()));
-- Onaydan sonra yalnız imzalı kâğıt ve teslim belgesi eklenir; platform raporu ve kaldırma planı taslakta değişir.
create or replace function v2.saha_ek_olur(p_siparis int, p_tip text) returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select v2.saha_gorur() and exists (select 1 from v2.saha_dosya d where d.siparis_id = p_siparis and case p_tip when 'imza' then d.durum = 'onayli' when 'teslim' then d.durum in ('sahada', 'kapandi') else d.durum = 'taslak' end) $$;
create policy ekle on v2.saha_ek for insert to authenticated with check (kisi_id = (select v2.kisi_id()) and v2.saha_ek_olur(siparis_id, tip));
create policy sil on v2.saha_ek for delete to authenticated using (v2.saha_ek_olur(siparis_id, tip));
grant insert, delete on v2.saha_ek to authenticated;
create policy oku on v2.eys_madde for select to authenticated using ((select v2.secg_mi()));
create policy yaz on v2.eys_madde for update to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
grant update (durum, notu) on v2.eys_madde to authenticated;
do $$ declare s text; begin foreach s in array array['makine_plan_id_seq', 'makine_dosya_id_seq', 'ik_zimmet_id_seq', 'saha_ek_id_seq'] loop execute format('grant usage on sequence v2.%I to authenticated', s); end loop; end $$;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'v2'::regnamespace and p.proname in ('makine_yonetir', 'saha_gorur', 'makine_bakim_bitir', 'makine_ariza_bildir', 'makine_ariza_kapat', 'makine_yetki_oner', 'makine_yetki_karar', 'makine_yetkililer', 'kalite_gorur', 'saha_ekip', 'saha_ekip_ozet', 'eys_sayac', 'saha_yaz', 'saha_gonder', 'saha_karar', 'saha_duzelt', 'saha_risk', 'saha_basla', 'saha_kapat', 'saha_ek_olur') loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated'; end loop;
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'v2'::regnamespace and p.proname in ('_sonraki', '_makine_periyodik', '_ik_belge_eski', '_marka', '_saha_kilit', '_saha_plan_degisti') loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated'; end loop; end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('eys', 'eys', false, 41943040,
  array['application/pdf', 'image/jpeg', 'image/png', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict (id) do nothing;
create policy "eys okur" on storage.objects for select to authenticated using (bucket_id = 'eys' and (
  (name like 'makine/%' and (select v2.kisi_id()) is not null) or (name like 'saha/%' and (select v2.saha_gorur()))
  or (name like 'olay/%' and exists (select 1 from v2.ik_olay o where o.foto = objects.name))
  or (name like 'dokuman/%' and ((select v2.secg_mi()) or exists (select 1 from v2.ik_dokuman d where d.yol = objects.name)))));
create policy "eys yukler" on storage.objects for insert to authenticated with check (bucket_id = 'eys' and (
  (name like 'olay/%' and (select v2.kisi_id()) is not null) or   (name like 'makine/%' and (select v2.makine_yonetir())) or (name like 'saha/%' and (select v2.saha_gorur())) or (name like 'dokuman/%' and (select v2.secg_mi()))));
create policy "eys siler" on storage.objects for delete to authenticated using (bucket_id = 'eys' and (
  (name like 'makine/%' and (select v2.makine_yonetir())) or (name like 'saha/%' and (select v2.saha_gorur()) and not exists (select 1 from v2.saha_ek e where e.yol = objects.name)) or (name like 'dokuman/%' and (select v2.secg_mi()))));

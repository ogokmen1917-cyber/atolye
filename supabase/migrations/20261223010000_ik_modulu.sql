-- İnsan Kaynakları modülü ve altındaki SEÇ-G birimi.
-- Kişisel veri burada durur. İki kural:
--   1. Bu tablolar v2.degisiklik ve v2.olay'a içerik yazmaz; o iki kaydı her kullanıcı okur. Ayrı ik_iz yalnız kimin, neyi, ne zaman yaptığını tutar.
--   2. Özlük dosyaları 'dosyalar' kovasına değil, yalnız İK'nın açabildiği 'ozluk' kovasına girer.
-- Rol 'ik' numaralandırmaya eklenir; karşılaştırmalar metinle yapılır (yeni değer aynı işlemde kullanılamaz).
alter type v2.rol_t add value if not exists 'ik';

create or replace function v2.ik_mi() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce((select rol::text in ('yonetici', 'ik') from v2.kisi where id = v2.kisi_id()), false) $$;
create or replace function v2.secg_mi() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce((select rol::text in ('yonetici', 'ik') or 'secg' = any (yetki) from v2.kisi where id = v2.kisi_id()), false) $$;

create table v2.ik_ayar (k text primary key, v text not null, at timestamptz not null default now(), kisi_id int references v2.kisi(id));

create table v2.ik_personel (
  id serial primary key,
  ad text not null check (length(trim(ad)) between 3 and 80),
  gorev text check (length(gorev) <= 80),
  yer text not null check (yer in ('fabrika', 'saha', 'ofis')),
  bolum_id smallint references v2.bolum(id),
  ekip_id int references v2.ekip(id),
  ise_giris date not null,
  cikis date check (cikis is null or cikis >= ise_giris),
  izin_bakiye numeric(5,1) not null default 0,
  izin_bakiye_tarih date not null default current_date,
  telefon text check (length(telefon) <= 30),
  beden text check (length(beden) <= 10),
  ayakkabi text check (length(ayakkabi) <= 10),
  ehliyet text check (length(ehliyet) <= 20),
  olustu_at timestamptz not null default now(),
  check (yer <> 'saha' or ekip_id is not null)
);

create table v2.ik_belge_tur (
  id serial primary key,
  ad text not null unique,
  grup text not null check (grup in ('ozluk', 'secg')),
  zorunlu text not null check (zorunlu in ('hepsi', 'saha', 'istege')),
  sureli boolean not null default false,
  dosya boolean not null default true,
  marka text,
  sira int not null
);

create table v2.ik_belge (
  id serial primary key,
  personel_id int not null references v2.ik_personel(id) on delete cascade,
  tur_id int not null references v2.ik_belge_tur(id),
  alindi date not null default current_date,
  bitis date check (bitis is null or bitis >= alindi),
  yol text,
  unique (personel_id, tur_id)
);

create table v2.ik_izin (
  id serial primary key,
  personel_id int not null references v2.ik_personel(id) on delete cascade,
  tur text not null check (tur in ('yillik', 'rapor', 'mazeret', 'ucretsiz')),
  bas date not null,
  bit date not null,
  gun numeric(4,1) not null check (gun > 0),
  olustu_at timestamptz not null default now(),
  check (bit >= bas and gun <= bit - bas + 1)
);
create index ik_izin_kisi_ix on v2.ik_izin (personel_id, bas);

create table v2.ik_mesai (
  id serial primary key,
  personel_id int not null references v2.ik_personel(id) on delete cascade,
  gun date not null,
  saat numeric(4,1) not null check (saat > 0 and saat <= 12),
  siparis_id int references v2.siparis(id),
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'onayli', 'red')),
  giren_id int references v2.kisi(id),
  onaylayan_id int references v2.kisi(id),
  onay_at timestamptz,
  olustu_at timestamptz not null default now()
);
-- Boş sipariş "genel iş" demektir; aynı gün aynı işe tek satır.
create unique index ik_mesai_tek on v2.ik_mesai (personel_id, gun, coalesce(siparis_id, 0));
create index ik_mesai_gun_ix on v2.ik_mesai (gun);

create table v2.ik_gorev (
  id serial primary key,
  grup text not null check (grup in ('resmi', 'giris', 'cikis', 'secg', 'plan')),
  ad text not null check (length(ad) between 2 and 160),
  konu text check (length(konu) <= 160),
  personel_id int references v2.ik_personel(id) on delete cascade,
  sorumlu text check (length(sorumlu) <= 60),
  kanit text check (length(kanit) <= 80),
  son_gun date not null,
  yapildi_at timestamptz,
  yapan_id int references v2.kisi(id),
  yol text,
  kaynak text unique
);
create index ik_gorev_acik_ix on v2.ik_gorev (son_gun) where yapildi_at is null;

create table v2.ik_olay (
  id serial primary key,
  tur text not null check (tur in ('ramak', 'kaza', 'tehlike', 'cevre')),
  zaman timestamptz not null default now(),
  yer text check (length(yer) <= 120),
  aciklama text not null check (length(trim(aciklama)) between 5 and 1000),
  ekip_id int references v2.ekip(id),
  siparis_id int references v2.siparis(id),
  duzeltme text check (length(duzeltme) <= 1000),
  sorumlu text check (length(sorumlu) <= 60),
  son_gun date,
  kapandi_at timestamptz,
  bildiren_id int not null references v2.kisi(id)
);

create table v2.ik_dokuman (
  id serial primary key,
  kod text,
  ad text not null,
  tur text not null,
  durum text not null check (durum in ('yururlukte', 'eksik', 'hazirlaniyor', 'gereksiz')),
  yayin date,
  oncelik smallint check (oncelik between 1 and 3),
  aciklama text,
  yol text
);

create table v2.ik_maliyet (
  bolum_id smallint not null references v2.bolum(id),
  ay date not null check (extract(day from ay) = 1),
  maliyet numeric(14,2) not null check (maliyet >= 0),
  saat numeric(8,1) not null check (saat > 0),
  mesai_maliyet numeric(14,2) not null default 0 check (mesai_maliyet >= 0),
  mesai_saat numeric(8,1) not null default 0 check (mesai_saat >= 0),
  primary key (bolum_id, ay)
);

-- Yıl hedefleri. Rakamların yanında yönü de durur: 'ust' en az bu kadar, 'alt' en çok bu kadar.
create table v2.ik_hedef (
  id serial primary key,
  yil smallint not null,
  ad text not null,
  yon text not null check (yon in ('ust', 'alt')),
  birim text,
  onceki numeric,
  hedef numeric not null,
  gercek numeric,
  sira int not null default 0,
  unique (yil, ad)
);

create table v2.ik_iz (id bigserial primary key, at timestamptz not null default now(), kisi_id int, tablo text not null, islem text not null, kayit_id text);

create or replace function v2._ik_iz() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare j jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end); begin
  insert into v2.ik_iz (kisi_id, tablo, islem, kayit_id) values (v2.kisi_id(), tg_table_name, tg_op, coalesce(j ->> 'id', j ->> 'k', j ->> 'bolum_id'));
  return null; end $$;

do $$ declare t text; begin
  foreach t in array array['ik_ayar', 'ik_personel', 'ik_belge_tur', 'ik_belge', 'ik_izin', 'ik_mesai', 'ik_gorev', 'ik_olay', 'ik_dokuman', 'ik_maliyet', 'ik_hedef', 'ik_iz'] loop
    execute format('alter table v2.%I enable row level security', t);
    execute format('revoke all on v2.%I from public, anon, authenticated', t);
    if t <> 'ik_iz' then execute format('create trigger iz after insert or update or delete on v2.%I for each row execute function v2._ik_iz()', t); end if;
  end loop; end $$;

-- Okuma ve yazma. Buradaki tablolarda yazma yetkisi olmayan iş, aşağıdaki fonksiyonlardan geçer.
create policy oku on v2.ik_ayar for select to authenticated using ((select v2.secg_mi()));
create policy oku on v2.ik_personel for select to authenticated using ((select v2.ik_mi()));
create policy degistir on v2.ik_personel for update to authenticated using ((select v2.ik_mi())) with check ((select v2.ik_mi()));
create policy oku on v2.ik_belge_tur for select to authenticated using ((select v2.secg_mi()));
create policy oku on v2.ik_belge for select to authenticated using ((select v2.ik_mi()) or ((select v2.secg_mi()) and exists (select 1 from v2.ik_belge_tur t where t.id = tur_id and t.grup = 'secg')));
create policy yaz on v2.ik_belge for all to authenticated
  using ((select v2.ik_mi()) or ((select v2.secg_mi()) and exists (select 1 from v2.ik_belge_tur t where t.id = tur_id and t.grup = 'secg')))
  with check ((select v2.ik_mi()) or ((select v2.secg_mi()) and exists (select 1 from v2.ik_belge_tur t where t.id = tur_id and t.grup = 'secg')));
create policy hepsi on v2.ik_izin for all to authenticated using ((select v2.ik_mi())) with check ((select v2.ik_mi()));
create policy oku on v2.ik_gorev for select to authenticated using ((select v2.ik_mi()) or ((select v2.secg_mi()) and grup in ('secg', 'plan')));
create policy yaz on v2.ik_gorev for all to authenticated using ((select v2.ik_mi()) or ((select v2.secg_mi()) and grup in ('secg', 'plan'))) with check ((select v2.ik_mi()) or ((select v2.secg_mi()) and grup in ('secg', 'plan')));
create policy oku on v2.ik_olay for select to authenticated using ((select v2.secg_mi()) or bildiren_id = (select v2.kisi_id()));
create policy ekle on v2.ik_olay for insert to authenticated with check ((select v2.kisi_id()) is not null and bildiren_id = (select v2.kisi_id()) and kapandi_at is null);
create policy degistir on v2.ik_olay for update to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
create policy hepsi on v2.ik_dokuman for all to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
create policy hepsi on v2.ik_hedef for all to authenticated using ((select v2.secg_mi())) with check ((select v2.secg_mi()));
-- Ücretten çıkan rakam: yalnız yönetici okur. İK girer ama girdiği toplamı okuyamaz.
create policy oku on v2.ik_maliyet for select to authenticated using ((select v2.rol())::text = 'yonetici');
create policy oku on v2.ik_iz for select to authenticated using ((select v2.rol())::text = 'yonetici');

grant select on v2.ik_ayar, v2.ik_personel, v2.ik_belge_tur, v2.ik_belge, v2.ik_izin, v2.ik_mesai, v2.ik_gorev, v2.ik_olay, v2.ik_dokuman, v2.ik_maliyet, v2.ik_hedef, v2.ik_iz to authenticated;
grant update on v2.ik_personel, v2.ik_olay, v2.ik_hedef to authenticated;
grant insert on v2.ik_olay to authenticated;
grant insert, update, delete on v2.ik_belge, v2.ik_izin, v2.ik_gorev, v2.ik_dokuman to authenticated;
grant usage on sequence v2.ik_belge_id_seq, v2.ik_izin_id_seq, v2.ik_gorev_id_seq, v2.ik_olay_id_seq, v2.ik_dokuman_id_seq to authenticated;

-- Bu kişi kimin mesaisini girebilir: İK herkesin; üretim müdürü fabrikanın, montaj amiri ekiplerin, usta yetkili olduğu bölümün.
create or replace function v2.ik_mesai_girer(p_personel int) returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select exists (select 1 from v2.ik_personel p where p.id = p_personel and (
  v2.ik_mi() or (v2.rol()::text = 'uretim_mudur' and p.yer = 'fabrika') or (v2.rol()::text = 'montaj' and p.yer = 'saha')
  or (v2.rol()::text = 'usta' and p.yer = 'fabrika' and v2.yetkili_mi(p.bolum_id)))) $$;
create policy oku on v2.ik_mesai for select to authenticated using ((select v2.ik_mi()) or v2.ik_mesai_girer(personel_id));

-- Şef ve SEÇ-G özlük kartını göremez; yalnız ad, görev ve yer listesini bu fonksiyondan alır.
create or replace function v2.ik_kisiler() returns table (id int, ad text, gorev text, yer text, bolum_id smallint, ekip_id int)
language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select p.id, p.ad, p.gorev, p.yer, p.bolum_id, p.ekip_id from v2.ik_personel p
  where p.cikis is null and (v2.secg_mi() or v2.ik_mesai_girer(p.id)) order by p.ad $$;

create or replace function v2._ik_islem(p_islem uuid) returns void language sql security definer set search_path to 'v2', 'pg_temp'
as $$ insert into v2.olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'ik', '{}'::jsonb) $$;

create or replace function v2.ik_kvkk_tamam(p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if v2.rol()::text is distinct from 'yonetici' then raise exception 'Yetki yok'; end if;
  insert into ik_ayar (k, v, kisi_id) values ('kvkk', 'tamam', v2.kisi_id()) on conflict (k) do update set v = 'tamam', at = now(), kisi_id = excluded.kisi_id;
  return jsonb_build_object('ok', true); end $$;

create or replace function v2.ik_personel_ekle(p_ad text, p_gorev text, p_yer text, p_bolum smallint, p_ekip int, p_ise_giris date, p_izin numeric, p_liste boolean, p_islem uuid)
returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare pid int; begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if not exists (select 1 from ik_ayar where k = 'kvkk' and v = 'tamam') then raise exception 'KVKK adımı tamamlanmadı'; end if;
  insert into ik_personel (ad, gorev, yer, bolum_id, ekip_id, ise_giris, izin_bakiye)
    values (trim(p_ad), nullif(trim(coalesce(p_gorev, '')), ''), p_yer, case when p_yer = 'fabrika' then p_bolum end, case when p_yer = 'saha' then p_ekip end, p_ise_giris, coalesce(p_izin, 0)) returning id into pid;
  if p_liste then
    insert into ik_gorev (grup, ad, personel_id, sorumlu, son_gun)
    select 'giris', x.ad, pid, x.kim, p_ise_giris + x.gun from (values
      ('SGK İşe Giriş Bildirgesi', 'İK', -1, false), ('İşe Giriş Muayenesi', 'İşyeri Hekimi', -1, false), ('İş Sözleşmesi', 'İK', 0, false),
      ('KVKK Aydınlatma', 'İK', 0, false), ('Fazla Mesai Onayı', 'İK', 0, false), ('Temel İSG Eğitimi', 'İş Güvenliği Uzmanı', 0, false),
      ('KKD ve Zimmet Teslimi', 'Depo', 0, false), ('Banka ve Aile Bilgisi', 'İK', 7, false),
      ('Yüksekte Çalışma Eğitimi', 'İş Güvenliği Uzmanı', 0, true), ('Müşteri Emniyet Pasaportu', 'Montaj Amiri', 0, true)) x(ad, kim, gun, saha)
    where not x.saha or p_yer = 'saha';
  end if;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'id', pid); end $$;

create or replace function v2.ik_personel_cikis(p_personel int, p_tarih date, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  update ik_personel set cikis = p_tarih where id = p_personel and cikis is null;
  if not found then raise exception 'Personel bulunamadı ya da çıkışı yapılmış'; end if;
  insert into ik_gorev (grup, ad, personel_id, sorumlu, son_gun)
  select 'cikis', x.ad, p_personel, x.kim, p_tarih + x.gun from (values ('SGK İşten Ayrılış Bildirgesi', 'İK', 10), ('Zimmet İadesi', 'Depo', 0),
    ('Ücret ve İzin Alacağı Hesabı', 'İK', 0), ('Çalışma Belgesi', 'İK', 0), ('AtOlye Hesabının Kapatılması', 'Yönetici', 0)) x(ad, kim, gun);
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- p_satir: [{"personel":1,"gun":"2027-03-01","saat":2,"siparis":null}]. Saat 0 satırı siler. Onaylı satırı yalnız İK değiştirir; değişen satır yeniden onay bekler.
create or replace function v2.ik_mesai_yaz(p_satir jsonb, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare r record; e ik_mesai; n int := 0; begin
  if v2.kisi_id() is null then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if jsonb_typeof(p_satir) <> 'array' or jsonb_array_length(p_satir) > 700 then raise exception 'Satırlar okunamadı'; end if;
  for r in select * from jsonb_to_recordset(p_satir) as x(personel int, gun date, saat numeric, siparis int) loop
    if not v2.ik_mesai_girer(r.personel) then raise exception 'Yetki yok'; end if;
    if r.gun > (now() at time zone 'Europe/Istanbul')::date then raise exception 'İleri tarihe mesai yazılmaz'; end if;
    if r.saat is null or r.saat < 0 or r.saat > 12 then raise exception 'Mesai 0 ile 12 saat arasında olmalı'; end if;
    select * into e from ik_mesai where personel_id = r.personel and gun = r.gun and coalesce(siparis_id, 0) = coalesce(r.siparis, 0) for update;
    if found then
      if e.saat = r.saat and e.durum <> 'red' then continue; end if;
      if e.durum = 'onayli' and not v2.ik_mi() then raise exception 'Onaylanmış mesaiyi yalnız İK değiştirir'; end if;
      if r.saat = 0 then delete from ik_mesai where id = e.id;
      else update ik_mesai set saat = r.saat, durum = 'bekliyor', onaylayan_id = null, onay_at = null, giren_id = v2.kisi_id() where id = e.id; end if;
      n := n + 1;
    elsif r.saat > 0 then
      insert into ik_mesai (personel_id, gun, saat, siparis_id, giren_id) values (r.personel, r.gun, r.saat, r.siparis, v2.kisi_id()); n := n + 1;
    end if;
  end loop;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'n', n); end $$;

create or replace function v2.ik_mesai_karar(p_idler int[], p_durum text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare n int; begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_durum not in ('onayli', 'red') then raise exception 'Durum geçersiz'; end if;
  update ik_mesai set durum = p_durum, onaylayan_id = v2.kisi_id(), onay_at = now() where id = any (p_idler) and durum = 'bekliyor';
  get diagnostics n = row_count;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'n', n); end $$;

create or replace function v2.ik_maliyet_yaz(p_bolum smallint, p_ay date, p_maliyet numeric, p_saat numeric, p_mesai_maliyet numeric, p_mesai_saat numeric, p_islem uuid)
returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if (coalesce(p_mesai_maliyet, 0) > 0) <> (coalesce(p_mesai_saat, 0) > 0) then raise exception 'Mesai maliyeti ve mesai saati birlikte girilmeli'; end if;
  insert into ik_maliyet values (p_bolum, date_trunc('month', p_ay)::date, p_maliyet, p_saat, coalesce(p_mesai_maliyet, 0), coalesce(p_mesai_saat, 0))
    on conflict (bolum_id, ay) do update set maliyet = excluded.maliyet, saat = excluded.saat, mesai_maliyet = excluded.mesai_maliyet, mesai_saat = excluded.mesai_saat;
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true); end $$;

-- Son gün hafta sonuna gelirse izleyen pazartesiye kayar (resmi tatiller hesaba katılmaz).
create or replace function v2._is_gunu(p date) returns date language sql immutable set search_path to 'pg_catalog'
as $$ select p + case extract(isodow from p)::int when 6 then 2 when 7 then 1 else 0 end $$;

-- Yılın aylık resmi işlerini açar; ikinci çağrı var olanı çoğaltmaz.
create or replace function v2.ik_resmi_yil(p_yil int, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare n int; begin
  if not v2.ik_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_yil not between 2026 and 2100 then raise exception 'Yıl geçersiz'; end if;
  n := v2._ik_resmi(p_yil);
  perform v2._ik_islem(p_islem);
  return jsonb_build_object('ok', true, 'n', n); end $$;
create or replace function v2._ik_resmi(p_yil int) returns int language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare n int; aylar text[] := array['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık']; begin
  insert into ik_gorev (grup, ad, konu, sorumlu, son_gun, kaynak)
  select 'resmi', x.ad, aylar[a] || ' ' || p_yil, 'İK', x.son, x.k || ':' || p_yil || '-' || lpad(a::text, 2, '0')
  from generate_series(1, 12) a cross join lateral (values
    ('Bordro', 'bordro', (make_date(p_yil, a, 1) + interval '1 month - 1 day')::date),
    ('Muhtasar ve Prim Hizmet Beyannamesi', 'mphb', v2._is_gunu((make_date(p_yil, a, 26) + interval '1 month')::date))) x(ad, k, son)
  on conflict (kaynak) do nothing;
  get diagnostics n = row_count; return n; end $$;

-- Kaza bildirilince yasal işler kendiliğinden açılır: kolluğa hemen, SGK'ya üç iş günü içinde.
create or replace function v2._ik_kaza() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare g date := (new.zaman at time zone 'Europe/Istanbul')::date; s date := g; k int := 0; begin
  if new.tur = 'kaza' then
    while k < 3 loop s := s + 1; if extract(isodow from s) < 6 then k := k + 1; end if; end loop;
    insert into ik_gorev (grup, ad, konu, sorumlu, son_gun) values
      ('secg', 'Kazayı Kolluğa Bildir', 'Olay ' || new.id, 'Müdür', g), ('secg', 'Kazayı SGK’ya Bildir', 'Olay ' || new.id, 'İK', s);
  end if; return null; end $$;
create trigger kaza after insert on v2.ik_olay for each row execute function v2._ik_kaza();

do $$ declare f text; begin
  foreach f in array array['ik_mi()', 'secg_mi()', 'ik_mesai_girer(int)', 'ik_kisiler()', 'ik_kvkk_tamam(uuid)', 'ik_personel_ekle(text,text,text,smallint,int,date,numeric,boolean,uuid)', 'ik_personel_cikis(int,date,uuid)',
    'ik_mesai_yaz(jsonb,uuid)', 'ik_mesai_karar(int[],text,uuid)', 'ik_maliyet_yaz(smallint,date,numeric,numeric,numeric,numeric,uuid)', 'ik_resmi_yil(int,uuid)'] loop
    execute 'revoke all on function v2.' || f || ' from public, anon'; execute 'grant execute on function v2.' || f || ' to authenticated';
  end loop;
  foreach f in array array['_ik_iz()', '_ik_islem(uuid)', '_ik_resmi(int)', '_ik_kaza()', '_is_gunu(date)'] loop
    execute 'revoke all on function v2.' || f || ' from public, anon, authenticated'; end loop; end $$;

-- Kimlik fotokopisi ve muayene için dosya yüklenmez (T.C. no ve sağlık bilgisi tutulmaz); yalnız var ya da yok işaretlenir.
-- Dosya alanı: ozluk/… yalnız İK, secg/… SEÇ-G birimi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('ozluk', 'ozluk', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png']) on conflict (id) do nothing;
create policy "ik dosya okur" on storage.objects for select to authenticated using (bucket_id = 'ozluk' and ((select v2.ik_mi()) or (name like 'secg/%' and (select v2.secg_mi()))));
create policy "ik dosya yukler" on storage.objects for insert to authenticated with check (bucket_id = 'ozluk' and ((name like 'ozluk/%' and (select v2.ik_mi())) or (name like 'secg/%' and (select v2.secg_mi()))));
create policy "ik dosya siler" on storage.objects for delete to authenticated using (bucket_id = 'ozluk' and (select v2.ik_mi()));

insert into v2.ik_belge_tur (ad, grup, zorunlu, sureli, dosya, marka, sira) values
  ('İş Sözleşmesi', 'ozluk', 'hepsi', false, true, null, 1), ('SGK İşe Giriş Bildirgesi', 'ozluk', 'hepsi', false, true, null, 2),
  ('Kimlik Fotokopisi', 'ozluk', 'hepsi', false, false, null, 3), ('Adres Belgesi', 'ozluk', 'hepsi', false, true, null, 4), ('Diploma', 'ozluk', 'hepsi', false, true, null, 5),
  ('KVKK Aydınlatma', 'ozluk', 'hepsi', false, true, null, 6), ('Fazla Mesai Onayı', 'ozluk', 'hepsi', false, true, null, 7), ('Görev Tanımı Tebliği', 'ozluk', 'hepsi', false, true, null, 8),
  ('Davranış Kuralları Tebliği', 'ozluk', 'hepsi', false, true, null, 9), ('Oryantasyon Kaydı', 'ozluk', 'hepsi', false, true, null, 10), ('KKD ve Zimmet Tutanağı', 'ozluk', 'hepsi', false, true, null, 11),
  ('Muayene Uygunluğu', 'secg', 'hepsi', true, false, null, 20), ('Temel İSG Eğitimi', 'secg', 'hepsi', true, true, null, 21), ('Yüksekte Çalışma', 'secg', 'saha', true, true, null, 22),
  ('PO Pasaportu', 'secg', 'saha', true, true, 'PO', 23), ('Zone Eğitimi', 'secg', 'saha', true, true, null, 24), ('OPET Belgesi', 'secg', 'istege', true, true, 'OPET', 25),
  ('Mesleki Yeterlilik', 'secg', 'istege', true, true, null, 26), ('İlk Yardım', 'secg', 'istege', true, true, null, 27);

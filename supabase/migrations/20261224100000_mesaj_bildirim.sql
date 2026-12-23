-- Mesajlar ve bildirimler; istasyon il adlarının tek biçime getirilmesi.
-- Mesaj ve bildirim yalnız veritabanı fonksiyonlarıyla yazılır; okuma kuralları (RLS) kişiye göredir.

-- İl adı ---------------------------------------------------------------------
-- "ANKARA/MAMAK", "İzmir - Menderes", "AFYON" gibi yazımlar tek biçime iner: il büyük harf, ilçe ayrı sütunda.
create or replace function v2._bayi_il_duzelt() returns trigger language plpgsql set search_path to 'v2', 'pg_temp'
as $$ declare p text[]; i text; c text; begin
  if new.il is null or trim(new.il) = '' then return new; end if;
  p := regexp_split_to_array(trim(new.il), '\s*[/,]\s*|\s+-\s+');
  i := upper(trim(p[1]) collate "tr-TR-x-icu");
  if i = 'AFYON' then i := 'AFYONKARAHİSAR'; end if;
  new.il := i;
  c := nullif(upper(trim(coalesce(p[2], '')) collate "tr-TR-x-icu"), '');
  if c is not null and c <> 'MERKEZ' and coalesce(trim(new.ilce), '') = '' then new.ilce := c; end if;
  return new; end $$;
create trigger il_duzelt before insert or update of il on v2.bayi for each row execute function v2._bayi_il_duzelt();
update v2.bayi set il = il where il is not null;

-- Mesajlar -------------------------------------------------------------------
create table v2.mesaj_kanal (
  id serial primary key,
  tur text not null check (tur in ('genel', 'siparis', 'ozel')),
  ad text check (ad is null or length(trim(ad)) between 2 and 60),
  siparis_id int unique references v2.siparis(id) on delete cascade,
  olustu_at timestamptz not null default now(),
  son_at timestamptz not null default now(),
  check ((tur = 'siparis') = (siparis_id is not null))
);
-- Özel kanalda üyelik; her kanalda kişinin en son okuduğu an.
create table v2.mesaj_uye (
  kanal_id int not null references v2.mesaj_kanal(id) on delete cascade,
  kisi_id int not null references v2.kisi(id) on delete cascade,
  okundu_at timestamptz not null default now(),
  primary key (kanal_id, kisi_id)
);
create index mesaj_uye_kisi_ix on v2.mesaj_uye (kisi_id);
create table v2.mesaj (
  id bigserial primary key,
  kanal_id int not null references v2.mesaj_kanal(id) on delete cascade,
  kisi_id int not null references v2.kisi(id),
  metin text not null check (length(trim(metin)) between 1 and 2000),
  at timestamptz not null default now()
);
create index mesaj_kanal_ix on v2.mesaj (kanal_id, id desc);

-- Bildirimler ----------------------------------------------------------------
create table v2.bildirim (
  id bigserial primary key,
  kisi_id int not null references v2.kisi(id) on delete cascade,
  tur text not null check (tur in ('mesaj', 'gorev', 'gecikme', 'bildir', 'sistem')),
  baslik text not null check (length(trim(baslik)) between 1 and 120),
  metin text,
  yol text check (yol is null or yol like '/%'),
  okundu_at timestamptz,
  at timestamptz not null default now()
);
create index bildirim_kisi_ix on v2.bildirim (kisi_id, id desc) where okundu_at is null;

-- Kanalı görür mü: genel ve sipariş kanalları girişli herkese, özel kanal yalnız üyelerine açıktır.
create or replace function v2.mesaj_gorur(p_kanal int) returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select v2.kisi_id() is not null and exists (select 1 from mesaj_kanal k where k.id = p_kanal
  and (k.tur <> 'ozel' or exists (select 1 from mesaj_uye u where u.kanal_id = k.id and u.kisi_id = v2.kisi_id()))) $$;

-- Siparişin kanalı; yoksa açılır.
create or replace function v2.mesaj_siparis_kanal(p_siparis int) returns int language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare k int; begin
  if v2.kisi_id() is null then raise exception 'Yetki yok'; end if;
  select id into k from mesaj_kanal where siparis_id = p_siparis;
  if k is null then
    insert into mesaj_kanal (tur, siparis_id) values ('siparis', p_siparis) on conflict (siparis_id) do nothing returning id into k;
    if k is null then select id into k from mesaj_kanal where siparis_id = p_siparis; end if;
  end if;
  return k; end $$;

-- İki kişinin özel kanalı; yoksa açılır.
create or replace function v2.mesaj_ozel_kanal(p_kisi int) returns int language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare ben int := v2.kisi_id(); k int; begin
  if ben is null then raise exception 'Yetki yok'; end if;
  if p_kisi = ben or not exists (select 1 from kisi where id = p_kisi and aktif) then raise exception 'Kişi bulunamadı'; end if;
  perform pg_advisory_xact_lock(7421, least(ben, p_kisi) * 100000 + greatest(ben, p_kisi));
  select a.kanal_id into k from mesaj_uye a join mesaj_uye b on b.kanal_id = a.kanal_id and b.kisi_id = p_kisi
    join mesaj_kanal c on c.id = a.kanal_id and c.tur = 'ozel' where a.kisi_id = ben limit 1;
  if k is null then
    insert into mesaj_kanal (tur) values ('ozel') returning id into k;
    insert into mesaj_uye (kanal_id, kisi_id) values (k, ben), (k, p_kisi);
  end if;
  return k; end $$;

-- Mesaj gönderir. Kanalı daha önce açmış ya da yazmış olanlara (özel kanalda karşı tarafa) bildirim düşer.
create or replace function v2.mesaj_gonder(p_kanal int, p_metin text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare ben int := v2.kisi_id(); t text := trim(coalesce(p_metin, '')); kn mesaj_kanal; v_bas text; v_yol text; begin
  if ben is null or not v2.mesaj_gorur(p_kanal) then raise exception 'Yetki yok'; end if;
  if length(t) = 0 then raise exception 'Mesaj boş olamaz'; end if;
  if length(t) > 2000 then raise exception 'Mesaj en çok 2000 karakter olabilir'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into kn from mesaj_kanal where id = p_kanal;
  insert into mesaj (kanal_id, kisi_id, metin) values (p_kanal, ben, t);
  update mesaj_kanal set son_at = now() where id = p_kanal;
  insert into mesaj_uye (kanal_id, kisi_id) values (p_kanal, ben) on conflict (kanal_id, kisi_id) do update set okundu_at = now();
  if kn.tur <> 'genel' then
    v_bas := (select ad from kisi where id = ben) || case when kn.tur = 'siparis' then ' · ' || (select no from siparis where id = kn.siparis_id) else '' end;
    v_yol := '/mesaj?k=' || p_kanal;
    -- Aynı kanaldan okunmamış bildirimi olan kişiye ikincisi yazılmaz; metni güncellenir.
    update bildirim b set metin = left(t, 140), baslik = v_bas, at = now() where b.tur = 'mesaj' and b.yol = v_yol and b.okundu_at is null
      and b.kisi_id in (select kisi_id from mesaj_uye where kanal_id = p_kanal and kisi_id <> ben);
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select u.kisi_id, 'mesaj', v_bas, left(t, 140), v_yol from mesaj_uye u join kisi k on k.id = u.kisi_id and k.aktif
      where u.kanal_id = p_kanal and u.kisi_id <> ben
        and not exists (select 1 from bildirim b where b.kisi_id = u.kisi_id and b.tur = 'mesaj' and b.yol = v_yol and b.okundu_at is null);
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, ben, 'mesaj', kn.siparis_id, jsonb_build_object('kanal', p_kanal));
  return jsonb_build_object('ok', true); end $$;

-- Kanal okundu: kişinin okuma anı ilerler, o kanalın mesaj bildirimleri kapanır.
create or replace function v2.mesaj_okundu(p_kanal int) returns void language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare ben int := v2.kisi_id(); begin
  if ben is null or not v2.mesaj_gorur(p_kanal) then raise exception 'Yetki yok'; end if;
  insert into mesaj_uye (kanal_id, kisi_id) values (p_kanal, ben) on conflict (kanal_id, kisi_id) do update set okundu_at = now();
  update bildirim set okundu_at = now() where kisi_id = ben and tur = 'mesaj' and yol = '/mesaj?k=' || p_kanal and okundu_at is null; end $$;

-- Bildirim okundu: biri ya da (p_id boşsa) hepsi.
create or replace function v2.bildirim_okundu(p_id bigint default null) returns void language sql security definer set search_path to 'v2', 'pg_temp'
as $$ update bildirim set okundu_at = now() where kisi_id = v2.kisi_id() and okundu_at is null and (p_id is null or id = p_id) $$;

-- Kişinin kanal listesi: genel kanallar, kendi özel kanalları ve açtığı ya da yazdığı sipariş kanalları.
create or replace function v2.mesaj_ozet() returns table (kanal_id int, tur text, ad text, siparis_id int, son_at timestamptz, son_metin text, son_kim text, okunmamis bigint)
language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select k.id, k.tur,
    case k.tur when 'genel' then k.ad when 'siparis' then (select s.no from siparis s where s.id = k.siparis_id)
      else (select string_agg(p.ad, ', ') from mesaj_uye o join kisi p on p.id = o.kisi_id where o.kanal_id = k.id and o.kisi_id <> v2.kisi_id()) end,
    k.siparis_id, k.son_at, left(m.metin, 120), (select p.ad from kisi p where p.id = m.kisi_id),
    (select count(*) from mesaj x where x.kanal_id = k.id and x.kisi_id <> v2.kisi_id() and x.at > coalesce(u.okundu_at, '-infinity'))
  from mesaj_kanal k
  left join mesaj_uye u on u.kanal_id = k.id and u.kisi_id = v2.kisi_id()
  left join lateral (select metin, kisi_id from mesaj x where x.kanal_id = k.id order by x.id desc limit 1) m on true
  where v2.kisi_id() is not null and (k.tur = 'genel' or u.kisi_id is not null)
  order by k.son_at desc $$;

-- Menü sayaçlarına okunmamış mesaj ve bildirim eklenir.
create or replace function v2.eys_sayac() returns jsonb language sql stable set search_path to 'v2', 'pg_temp'
as $$ select jsonb_build_object(
  'bugun', (select count(*) from v2.ik_gorev where yapildi_at is null and son_gun <= (now() at time zone 'Europe/Istanbul')::date),
  'olay', case when v2.kalite_gorur() then (select count(*) from v2.ik_olay where kapandi_at is null and karar is null and duzeltme is null) else 0 end,
  'saha', case when v2.ik_mi() then (select count(*) from v2.saha_dosya where durum = 'onayda')
    when v2.saha_gorur() then (select count(*) from v2.montaj_isi m where m.durum <> 'kapandi' and m.randevu between current_date and current_date + 7 and not exists (select 1 from v2.saha_dosya d where d.siparis_id = m.siparis_id and d.durum <> 'taslak')) else 0 end,
  'makine', (select count(*) from v2.makine where durum = 'arizali'),
  'mesaj', (select coalesce(sum(okunmamis), 0) from v2.mesaj_ozet()),
  'bildirim', (select count(*) from v2.bildirim where kisi_id = v2.kisi_id() and okundu_at is null)) $$;

insert into v2.mesaj_kanal (tur, ad) values ('genel', 'Genel');

-- Yetkiler --------------------------------------------------------------------
do $$ declare t text; f regprocedure; begin
  foreach t in array array['mesaj_kanal', 'mesaj_uye', 'mesaj', 'bildirim'] loop
    execute format('alter table v2.%I enable row level security', t);
    execute format('revoke all on v2.%I from public, anon, authenticated', t);
    execute format('grant select on v2.%I to authenticated', t);
  end loop;
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'v2'::regnamespace and p.proname in ('mesaj_gorur', 'mesaj_siparis_kanal', 'mesaj_ozel_kanal', 'mesaj_gonder', 'mesaj_okundu', 'bildirim_okundu', 'mesaj_ozet', 'eys_sayac') loop
    execute 'revoke all on function ' || f || ' from public, anon'; execute 'grant execute on function ' || f || ' to authenticated'; end loop;
  execute 'revoke all on function v2._bayi_il_duzelt() from public, anon, authenticated';
end $$;
create policy oku on v2.mesaj_kanal for select to authenticated using ((select v2.mesaj_gorur(id)));
create policy oku on v2.mesaj for select to authenticated using ((select v2.mesaj_gorur(kanal_id)));
create policy oku on v2.mesaj_uye for select to authenticated using ((select v2.mesaj_gorur(kanal_id)));
create policy oku on v2.bildirim for select to authenticated using (kisi_id = (select v2.kisi_id()));

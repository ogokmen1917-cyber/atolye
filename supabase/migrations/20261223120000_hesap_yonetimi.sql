-- Ayarlar > Kullanıcılar: hesap isteği, onay, rol ve pasife alma. Gizli anahtar gerekmez.
-- Hesap: auth.users satırı (1.0 ile ortak). 2.0'a giriş: o hesaba bağlı, aktif bir v2.kisi satırı.
-- Bekleyen hesap: 2.0 kişisine bağlı olmayan ve reddedilmemiş hesap. İki kaynak:
--   'istek' = giriş ekranındaki "Hesap İste" ile açılan (meta verisinde atolye2_istek var),
--   '1.0'   = 1.0'da zaten hesabı olan ama 2.0'a bağlanmamış kişi.
-- Onay yalnız e-postası doğrulanmış hesaba verilir; böylece başkasının e-postasıyla açılmış hesap onaylanamaz.

create table v2.hesap_karar (
  auth_id uuid primary key references auth.users(id) on delete cascade,
  karar text not null check (karar in ('ret')),
  at timestamptz not null default now(),
  kisi_id int references v2.kisi(id)
);
alter table v2.hesap_karar enable row level security;
revoke all on v2.hesap_karar from public, anon, authenticated;

create or replace function v2._yonetici_mi() returns boolean language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce(v2.rol()::text = 'yonetici', false) $$;

-- Bekleyen hesaplar (yalnız yönetici).
create or replace function v2.hesap_bekleyen() returns table (auth_id uuid, eposta text, ad text, neden text, kaynak text, dogrulandi boolean, olustu timestamptz, son_giris timestamptz)
language plpgsql stable security definer set search_path to 'v2', 'pg_temp' as $f$
begin
  if not v2._yonetici_mi() then raise exception 'Yetki yok'; end if;
  return query
    select u.id, u.email::text, nullif(left(btrim(u.raw_user_meta_data->>'ad'), 80), ''), nullif(left(btrim(u.raw_user_meta_data->>'neden'), 200), ''),
      case when u.raw_user_meta_data ? 'atolye2_istek' then 'istek' else '1.0' end,
      u.email_confirmed_at is not null, u.created_at, u.last_sign_in_at
    from auth.users u
    where u.deleted_at is null and u.email is not null
      and not exists (select 1 from v2.kisi k where k.auth_id = u.id)
      and not exists (select 1 from v2.hesap_karar h where h.auth_id = u.id)
    order by (u.raw_user_meta_data ? 'atolye2_istek') desc, u.created_at desc;
end $f$;

-- Bütün kişiler, bağlı hesabın e-postası ve son girişiyle (yalnız yönetici).
create or replace function v2.kullanicilar() returns table (id int, ad text, rol text, yetki text[], aktif boolean, auth_id uuid, eposta text, son_giris timestamptz)
language plpgsql stable security definer set search_path to 'v2', 'pg_temp' as $f$
begin
  if not v2._yonetici_mi() then raise exception 'Yetki yok'; end if;
  return query
    select k.id, k.ad, k.rol::text, coalesce(k.yetki, '{}'), k.aktif, k.auth_id, u.email::text, u.last_sign_in_at
    from v2.kisi k left join auth.users u on u.id = k.auth_id
    order by k.aktif desc, (k.auth_id is null), k.ad;
end $f$;

-- Onay: hesabı var olan kişiye bağlar (p_kisi_id) ya da yeni kişi açar (p_ad).
create or replace function v2.hesap_onayla(p_auth uuid, p_kisi_id int, p_ad text, p_rol text, p_yetki text[], p_islem uuid) returns int
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $f$
declare u record; kid int; y text[];
begin
  if not v2._yonetici_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return (select k.id from v2.kisi k where k.auth_id = p_auth); end if;
  if p_rol is null or not (p_rol = any (enum_range(null::v2.rol_t)::text[])) then raise exception 'Rol seç'; end if;
  y := array(select distinct x from unnest(coalesce(p_yetki, '{}')) x where x in ('fiyat', 'secg'));
  select id, email, email_confirmed_at, raw_user_meta_data into u from auth.users where id = p_auth and deleted_at is null;
  if not found then raise exception 'Hesap bulunamadı'; end if;
  if u.email_confirmed_at is null then raise exception 'E-posta doğrulanmadı: kişi e-postasındaki bağlantıya basmalı'; end if;
  if exists (select 1 from v2.kisi k where k.auth_id = p_auth) then raise exception 'Bu hesap zaten bir kişiye bağlı'; end if;
  if p_kisi_id is not null then
    update v2.kisi set auth_id = p_auth, rol = p_rol::v2.rol_t, yetki = y, aktif = true where id = p_kisi_id and auth_id is null returning id into kid;
    if kid is null then raise exception 'Bu kişinin zaten bir hesabı var'; end if;
  else
    if length(btrim(coalesce(p_ad, ''))) < 2 then raise exception 'Ad gerekli'; end if;
    insert into v2.kisi (auth_id, ad, rol, yetki, aktif) values (p_auth, left(btrim(p_ad), 80), p_rol::v2.rol_t, y, true) returning id into kid;
  end if;
  delete from v2.hesap_karar where auth_id = p_auth;
  insert into v2.olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'hesap_onay', jsonb_build_object('kisi', kid, 'rol', p_rol, 'yetki', y));
  return kid;
end $f$;

create or replace function v2.hesap_reddet(p_auth uuid, p_islem uuid) returns void
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $f$
begin
  if not v2._yonetici_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return; end if;
  if exists (select 1 from v2.kisi k where k.auth_id = p_auth) then raise exception 'Bu hesap bir kişiye bağlı; reddetmek yerine pasife al'; end if;
  insert into v2.hesap_karar (auth_id, karar, kisi_id) values (p_auth, 'ret', v2.kisi_id()) on conflict (auth_id) do update set karar = 'ret', at = now(), kisi_id = excluded.kisi_id;
  insert into v2.olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'hesap_ret', '{}'::jsonb);
end $f$;

-- Rol, ek yetki, aktiflik. Yönetici kendini değiştiremez; son aktif yönetici düşürülemez.
create or replace function v2.kullanici_guncelle(p_kisi_id int, p_rol text, p_yetki text[], p_aktif boolean, p_islem uuid) returns void
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $f$
declare eski record; y text[];
begin
  if not v2._yonetici_mi() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return; end if;
  if p_kisi_id = v2.kisi_id() then raise exception 'Kendi rolünü ya da durumunu değiştiremezsin'; end if;
  if p_rol is null or not (p_rol = any (enum_range(null::v2.rol_t)::text[])) then raise exception 'Rol seç'; end if;
  y := array(select distinct x from unnest(coalesce(p_yetki, '{}')) x where x in ('fiyat', 'secg'));
  select * into eski from v2.kisi where id = p_kisi_id;
  if not found then raise exception 'Kişi bulunamadı'; end if;
  if eski.rol::text = 'yonetici' and eski.aktif and (p_rol <> 'yonetici' or not p_aktif)
     and (select count(*) from v2.kisi where rol::text = 'yonetici' and aktif and auth_id is not null) <= 1 then
    raise exception 'Son yönetici düşürülemez';
  end if;
  update v2.kisi set rol = p_rol::v2.rol_t, yetki = y, aktif = coalesce(p_aktif, aktif) where id = p_kisi_id;
  insert into v2.olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'kullanici',
    jsonb_build_object('kisi', p_kisi_id, 'rol', jsonb_build_array(eski.rol, p_rol), 'aktif', jsonb_build_array(eski.aktif, p_aktif), 'yetki', y));
end $f$;

-- Giriş yapan kişinin hesap durumu (giriş ekranı mesajı için): bagli | pasif | bekliyor | ret | yok.
create or replace function v2.hesap_durumum() returns text language sql stable security definer set search_path to 'v2', 'pg_temp' as $$
  with me as (select (nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub')::uuid id)
  select case
    when exists (select 1 from v2.kisi k, me where k.auth_id = me.id and k.aktif) then 'bagli'
    when exists (select 1 from v2.kisi k, me where k.auth_id = me.id) then 'pasif'
    when exists (select 1 from v2.hesap_karar h, me where h.auth_id = me.id) then 'ret'
    when exists (select 1 from auth.users u, me where u.id = me.id) then 'bekliyor'
    else 'yok' end
$$;

revoke all on function v2._yonetici_mi(), v2.hesap_bekleyen(), v2.kullanicilar(), v2.hesap_onayla(uuid, int, text, text, text[], uuid),
  v2.hesap_reddet(uuid, uuid), v2.kullanici_guncelle(int, text, text[], boolean, uuid), v2.hesap_durumum() from public, anon;
grant execute on function v2.hesap_bekleyen(), v2.kullanicilar(), v2.hesap_onayla(uuid, int, text, text, text[], uuid),
  v2.hesap_reddet(uuid, uuid), v2.kullanici_guncelle(int, text, text[], boolean, uuid), v2.hesap_durumum() to authenticated;

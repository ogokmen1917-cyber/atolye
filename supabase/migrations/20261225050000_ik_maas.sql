-- Maaş: kişi başına geçerlilik tarihiyle net tutar. Yalnız "maas" yetkisi olan kullanıcı okur.
-- İşe giriş tarihi boş kalabilir: toplu listeden gelen personelin tarihi sonradan girilir.
alter table v2.ik_personel alter column ise_giris drop not null;

create table v2.ik_maas (
  personel_id integer not null references v2.ik_personel(id) on delete cascade,
  gecerli date not null,
  net numeric(12,2) not null check (net > 0),
  tur text not null default 'normal' check (tur in ('normal', 'cirak')),
  yazan integer references v2.kisi(id) on delete set null,
  at timestamptz not null default now(),
  primary key (personel_id, gecerli)
);
comment on table v2.ik_maas is 'Net maaş; brüt uygulamada yasal oranlarla hesaplanır. Okuma yalnız maas yetkisiyle.';

create or replace function v2.maas_gorur() returns boolean
language sql stable security definer set search_path to 'v2', 'pg_temp'
as $$ select coalesce((select aktif and 'maas' = any(coalesce(yetki, '{}')) from v2.kisi where id = v2.kisi_id()), false) $$;
revoke all on function v2.maas_gorur() from public, anon;
grant execute on function v2.maas_gorur() to authenticated;

alter table v2.ik_maas enable row level security;
revoke all on v2.ik_maas from public, anon, authenticated;
grant select on v2.ik_maas to authenticated;
create policy oku on v2.ik_maas for select to authenticated using ((select v2.maas_gorur()));

-- "maas" yetkisi kişiye verilebilsin.
alter table v2.kisi drop constraint kisi_yetki_check;
alter table v2.kisi add constraint kisi_yetki_check check (yetki <@ array['fiyat'::text, 'secg'::text, 'maas'::text]);

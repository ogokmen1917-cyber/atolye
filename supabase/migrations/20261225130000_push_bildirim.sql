-- Telefona bildirim (web push) 2.0 için. 1.0'ın anahtar çifti (public.push_keys) ve gönderim ayarı (private.push_cfg)
-- yeniden kullanılır; yeni gizli anahtar gerekmez. 1.0'ın tablosuna, tetikleyicisine ve fonksiyonuna dokunulmaz.
create table v2.push_abone (
  endpoint text primary key,
  kisi_id int not null references v2.kisi(id) on delete cascade,
  sub jsonb not null,
  ua text,
  at timestamptz not null default now()
);
create index push_abone_kisi on v2.push_abone (kisi_id);
-- Satır güvenliği açık, kural yok: uygulama tabloya doğrudan erişmez, yalnız aşağıdaki fonksiyonlarla yazar.
alter table v2.push_abone enable row level security;
revoke all on v2.push_abone from public, anon, authenticated;

alter table v2.bildirim add column push_at timestamptz;

-- Gönderen fonksiyon (push2) sunucu anahtarıyla çalışır; yalnız gereken kadar yetki.
grant usage on schema v2 to service_role;
grant select on v2.bildirim to service_role;
grant update (push_at) on v2.bildirim to service_role;
grant select, delete on v2.push_abone to service_role;

-- Bu cihazı kendi hesabına abone eder. Aynı cihazda başka biri giriş yaparsa abonelik ona geçer.
create or replace function v2.push_abone_yaz(p_endpoint text, p_sub jsonb, p_ua text) returns void
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare k int := v2.kisi_id();
begin
  if k is null or v2.rol() is null then raise exception 'Yetki yok'; end if;
  if coalesce(p_endpoint, '') !~ '^https://' or length(p_endpoint) > 1000 or p_sub is null or p_sub->>'endpoint' is distinct from p_endpoint
     or p_sub->'keys'->>'p256dh' is null or p_sub->'keys'->>'auth' is null or length(p_sub::text) > 3000 then raise exception 'Abonelik geçersiz'; end if;
  insert into v2.push_abone (endpoint, kisi_id, sub, ua) values (p_endpoint, k, p_sub, left(p_ua, 300))
  on conflict (endpoint) do update set kisi_id = excluded.kisi_id, sub = excluded.sub, ua = excluded.ua, at = now();
  -- Kişi başına en çok 10 cihaz: en eskiler düşer.
  delete from v2.push_abone where kisi_id = k and endpoint not in (select endpoint from v2.push_abone where kisi_id = k order by at desc limit 10);
end $$;

create or replace function v2.push_abone_sil(p_endpoint text) returns void
language sql security definer set search_path to 'v2', 'pg_temp' as $$
  delete from v2.push_abone where endpoint = p_endpoint and kisi_id = v2.kisi_id();
$$;

-- Kendine deneme bildirimi: kurulumun çalıştığını görmek için.
create or replace function v2.push_dene() returns void
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare k int := v2.kisi_id();
begin
  if k is null or v2.rol() is null then raise exception 'Yetki yok'; end if;
  if not exists (select 1 from v2.push_abone where kisi_id = k) then raise exception 'Bu hesapta bildirime açık cihaz yok'; end if;
  if (select count(*) from v2.bildirim where kisi_id = k and baslik = 'Deneme bildirimi' and at > now() - interval '1 minute') >= 3 then raise exception 'Biraz bekle'; end if;
  insert into v2.bildirim (kisi_id, tur, baslik, metin, yol) values (k, 'bildir', 'Deneme bildirimi', 'Telefona bildirim çalışıyor.', '/mesaj');
end $$;

revoke all on function v2.push_abone_yaz(text, jsonb, text), v2.push_abone_sil(text), v2.push_dene() from public, anon;
grant execute on function v2.push_abone_yaz(text, jsonb, text), v2.push_abone_sil(text), v2.push_dene() to authenticated;

-- Yeni bildirim satırı: kişinin abone cihazı varsa gönderen fonksiyona yalnız id yollanır. Hata bildirimin yazılmasını engellemez.
create or replace function private.bildirim_push2() returns trigger
language plpgsql security definer set search_path to '' as $$
declare u text; j text;
begin
  if not exists (select 1 from v2.push_abone s where s.kisi_id = new.kisi_id) then return new; end if;
  select v into u from private.push_cfg where push_cfg.k = 'url';
  select v into j from private.push_cfg where push_cfg.k = 'jwt';
  if u is null or j is null then return new; end if;
  perform net.http_post(url := u || '2', body := jsonb_build_object('id', new.id), headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || j), timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;
revoke all on function private.bildirim_push2() from public, anon, authenticated;
create trigger push after insert on v2.bildirim for each row execute function private.bildirim_push2();

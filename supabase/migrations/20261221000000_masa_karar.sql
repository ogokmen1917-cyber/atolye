-- Haftalık Masa kararları: toplantıda alınan karar, sorumlusu, tarihi ve durumu. Açık kalanlar sonraki haftaya devreder.
create table v2.masa_karar (
  id serial primary key,
  hafta date not null check (extract(isodow from hafta) = 1),
  metin text not null check (length(trim(metin)) between 1 and 300),
  sorumlu text check (sorumlu is null or length(sorumlu) <= 60),
  tarih date,
  durum text not null default 'acik' check (durum in ('acik', 'devam', 'yapildi', 'iptal')),
  olusturan_id int references v2.kisi(id),
  olusturma timestamptz not null default now(),
  guncelleyen_id int references v2.kisi(id),
  guncelleme timestamptz
);
create index masa_karar_hafta_ix on v2.masa_karar (hafta);
alter table v2.masa_karar enable row level security;
create policy oku on v2.masa_karar for select to authenticated using (v2.rol() is not null);
revoke all on v2.masa_karar from public, anon;
grant select on v2.masa_karar to authenticated;
create trigger denetim after insert or delete or update on v2.masa_karar for each row execute function v2._denetle();

create or replace function v2.masa_karar_ekle(p_hafta date, p_metin text, p_sorumlu text, p_tarih date, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare kid int; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_metin is null or length(trim(p_metin)) = 0 then raise exception 'Kararı yaz'; end if;
  if length(trim(p_metin)) > 300 then raise exception 'Karar en fazla 300 karakter'; end if;
  insert into masa_karar (hafta, metin, sorumlu, tarih, olusturan_id)
    values (p_hafta - (extract(isodow from p_hafta)::int - 1), trim(p_metin), nullif(trim(coalesce(p_sorumlu, '')), ''), p_tarih, v2.kisi_id())
    returning id into kid;
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'masa_karar', jsonb_build_object('karar', kid));
  return jsonb_build_object('ok', true, 'id', kid);
end $function$;

create or replace function v2.masa_karar_durum(p_karar int, p_durum text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_durum not in ('acik', 'devam', 'yapildi', 'iptal') then raise exception 'Durum geçersiz'; end if;
  update masa_karar set durum = p_durum, guncelleyen_id = v2.kisi_id(), guncelleme = now() where id = p_karar;
  if not found then raise exception 'Karar bulunamadı'; end if;
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'masa_karar_durum', jsonb_build_object('karar', p_karar, 'durum', p_durum));
  return jsonb_build_object('ok', true);
end $function$;

revoke all on function v2.masa_karar_ekle(date, text, text, date, uuid) from public, anon;
revoke all on function v2.masa_karar_durum(int, text, uuid) from public, anon;
grant execute on function v2.masa_karar_ekle(date, text, text, date, uuid) to authenticated;
grant execute on function v2.masa_karar_durum(int, text, uuid) to authenticated;

-- Önceki hal: yalnız taslak iptal edilir.
create or replace function v2.siparis_iptal(p_siparis integer, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare s siparis; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if char_length(coalesce(trim(p_neden), '')) < 3 then raise exception 'İptal nedeni yazılmalı'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.durum = 'iptal' then raise exception 'Sipariş zaten iptal'; end if;
  if s.durum <> 'taslak' then raise exception 'Onaylanmış sipariş iptal edilemez'; end if;
  update siparis set durum = 'iptal' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'siparis_iptal', p_siparis, jsonb_build_object('neden', left(trim(p_neden), 300)));
  return jsonb_build_object('ok', true); end $$;


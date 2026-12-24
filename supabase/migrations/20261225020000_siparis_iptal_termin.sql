-- Sipariş iptali (yalnız onaylanmamış iş; üretime düşmüş işin iptali ayrı ele alınacak) ve müşteri termininin değiştirilmesi.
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

create or replace function v2.siparis_termin_degistir(p_siparis integer, p_termin date, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare s siparis; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if char_length(coalesce(trim(p_neden), '')) < 3 then raise exception 'Termin değişikliğinin nedeni yazılmalı'; end if;
  if p_termin is null then raise exception 'Yeni termin seçilmeli'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.durum not in ('taslak', 'onayli') then raise exception 'Kapanmış ya da iptal edilmiş siparişin termini değişmez'; end if;
  if s.termin is not distinct from p_termin then raise exception 'Termin zaten bu tarih'; end if;
  update siparis set termin = p_termin where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'termin', p_siparis, jsonb_build_object('neden', left(trim(p_neden), 300), 'onceki', s.termin, 'yeni', p_termin));
  if s.durum = 'onayli' then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select kk.id, 'bildir', 'Termin değişti: ' || s.no, coalesce(to_char(s.termin, 'DD.MM.YYYY'), 'yok') || ' → ' || to_char(p_termin, 'DD.MM.YYYY') || ' · ' || left(trim(p_neden), 120), '/siparis/' || p_siparis
      from kisi kk where kk.aktif and kk.id is distinct from v2.kisi_id() and kk.rol::text in ('yonetici', 'uretim_mudur');
  end if;
  return jsonb_build_object('ok', true); end $$;

revoke all on function v2.siparis_iptal(integer, text, uuid), v2.siparis_termin_degistir(integer, date, text, uuid) from public, anon;
grant execute on function v2.siparis_iptal(integer, text, uuid), v2.siparis_termin_degistir(integer, date, text, uuid) to authenticated;

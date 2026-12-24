-- Bildirilen arıza, olay ve üretim sorunu ilgili kişilere bildirim olarak düşer (bildiren hariç).
-- Arıza ve üretim sorunu: yönetici ve üretim müdürü. Olay ve kalite: yönetici, İK ve SEÇ-G yetkilisi.
create or replace function v2._bildir_bildirim() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare v_bas text; v_metin text; v_yol text; v_kim int; v_roller text[]; v_secg boolean := false; begin
  if tg_table_name = 'makine_ariza' then
    v_kim := new.bildiren_id; v_roller := array['yonetici', 'uretim_mudur']; v_yol := '/makine/' || new.makine_id;
    v_bas := case when new.durdu then 'Makine durdu: ' else 'Makine arızası: ' end || coalesce((select ad from makine where id = new.makine_id), 'makine');
    v_metin := new.aciklama;
  elsif tg_table_name = 'ik_olay' then
    v_kim := new.bildiren_id; v_roller := array['yonetici', 'ik']; v_secg := true; v_yol := '/ik/olay?s=' || new.id;
    v_bas := 'Yeni kayıt: Olay ve Kalite'; v_metin := new.aciklama;
  else
    v_kim := new.acan_id; v_roller := array['yonetici', 'uretim_mudur']; v_yol := '/uretim';
    v_bas := 'Üretim sorunu' || coalesce(': ' || (select s.no from adim a join parca p on p.id = a.parca_id join kalem k on k.id = p.kalem_id join siparis s on s.id = k.siparis_id where a.id = new.adim_id), '');
    v_metin := coalesce(new.aciklama, new.sebep::text);
  end if;
  insert into bildirim (kisi_id, tur, baslik, metin, yol)
    select k.id, 'bildir', left(v_bas, 120), left(v_metin, 140), v_yol from kisi k
    where k.aktif and k.id is distinct from v_kim and (k.rol::text = any (v_roller) or (v_secg and 'secg' = any (coalesce(k.yetki, '{}'))));
  return new; end $$;
revoke all on function v2._bildir_bildirim() from public, anon, authenticated;
create trigger bildirim after insert on v2.makine_ariza for each row execute function v2._bildir_bildirim();
create trigger bildirim after insert on v2.ik_olay for each row execute function v2._bildir_bildirim();
create trigger bildirim after insert on v2.sorun for each row execute function v2._bildir_bildirim();

-- Geri alma: mesaj ve bildirim tabloları, fonksiyonları ve il düzeltme tetikleyicisi kalkar. Düzeltilmiş il adları geri yazılmaz.
create or replace function v2.eys_sayac() returns jsonb language sql stable set search_path to 'v2', 'pg_temp'
as $$ select jsonb_build_object(
  'bugun', (select count(*) from v2.ik_gorev where yapildi_at is null and son_gun <= (now() at time zone 'Europe/Istanbul')::date),
  'olay', case when v2.kalite_gorur() then (select count(*) from v2.ik_olay where kapandi_at is null and karar is null and duzeltme is null) else 0 end,
  'saha', case when v2.ik_mi() then (select count(*) from v2.saha_dosya where durum = 'onayda')
    when v2.saha_gorur() then (select count(*) from v2.montaj_isi m where m.durum <> 'kapandi' and m.randevu between current_date and current_date + 7 and not exists (select 1 from v2.saha_dosya d where d.siparis_id = m.siparis_id and d.durum <> 'taslak')) else 0 end,
  'makine', (select count(*) from v2.makine where durum = 'arizali')) $$;
drop function if exists v2.mesaj_ozet(), v2.bildirim_okundu(bigint), v2.mesaj_okundu(int), v2.mesaj_gonder(int, text, uuid), v2.mesaj_ozel_kanal(int), v2.mesaj_siparis_kanal(int);
drop table if exists v2.bildirim, v2.mesaj, v2.mesaj_uye, v2.mesaj_kanal;
drop function if exists v2.mesaj_gorur(int);
drop trigger if exists il_duzelt on v2.bayi;
drop function if exists v2._bayi_il_duzelt();

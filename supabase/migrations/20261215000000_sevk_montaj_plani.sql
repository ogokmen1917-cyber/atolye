-- Sevk ve Montaj Planı: ekibin Excel'de tuttuğu tablo sistemin içinde.
--  * siparis.proje_turu  : Mobilya, Muhtelif, Bakım, Kanopi… (serbest metin, ekip yazar)
--  * montaj_isi.sevk_plan : planlanan sevk günü (gerçek sevk, sevk tablosundaki kayıttır)
--  * montaj_isi.plan_bitis: montajın planlanan son günü (başlangıç randevu alanıdır)
-- Yazma tek kapıdan: plan_yaz. Yönetici, sevkiyat ve montaj rolleri yazar; her değişiklik olay günlüğüne düşer.

alter table v2.siparis add column if not exists proje_turu text;
alter table v2.montaj_isi add column if not exists sevk_plan date, add column if not exists plan_bitis date;
alter table v2.montaj_isi drop constraint if exists montaj_isi_plan_bitis_ck;
alter table v2.montaj_isi add constraint montaj_isi_plan_bitis_ck check (plan_bitis is null or randevu is null or plan_bitis >= randevu);
create index if not exists montaj_isi_sevk_plan_ix on v2.montaj_isi (sevk_plan) where sevk_plan is not null;

create or replace function v2.plan_yaz(p_siparis integer, p_alan text, p_deger text, p_islem uuid)
returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare m montaj_isi; d text := nullif(trim(coalesce(p_deger, '')), ''); onceki text; t date; e integer;
begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'sevkiyat', 'montaj') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_alan not in ('proje_turu', 'aciklama', 'ekip', 'sevk_plan', 'randevu', 'plan_bitis') then raise exception 'Alan tanımsız'; end if;
  if d is not null and length(d) > 500 then raise exception 'Metin çok uzun'; end if;

  if p_alan in ('proje_turu', 'aciklama') then
    if not exists (select 1 from siparis where id = p_siparis) then raise exception 'Sipariş bulunamadı'; end if;
    if p_alan = 'proje_turu' then
      select proje_turu into onceki from siparis where id = p_siparis for update;
      update siparis set proje_turu = d where id = p_siparis;
    else
      select aciklama into onceki from siparis where id = p_siparis for update;
      update siparis set aciklama = d where id = p_siparis;
    end if;
  else
    select * into m from montaj_isi where siparis_id = p_siparis for update;
    if not found then raise exception 'Montaj kaydı yok'; end if;
    if m.durum = 'kapandi' then raise exception 'Montaj kapanmış'; end if;
    if p_alan = 'ekip' then
      if d is not null then
        e := d::integer;
        if not exists (select 1 from ekip where id = e) then raise exception 'Ekip bulunamadı'; end if;
      end if;
      onceki := m.ekip_id::text;
      update montaj_isi set ekip_id = e where id = m.id;
    else
      t := d::date;
      if p_alan = 'sevk_plan' then onceki := m.sevk_plan::text; update montaj_isi set sevk_plan = t where id = m.id;
      elsif p_alan = 'randevu' then onceki := m.randevu::text; update montaj_isi set randevu = t,
        plan_bitis = case when t is not null and plan_bitis < t then t else plan_bitis end where id = m.id;
      else
        if t is not null and m.randevu is not null and t < m.randevu then raise exception 'Montaj bitişi başlangıçtan önce olamaz'; end if;
        onceki := m.plan_bitis::text; update montaj_isi set plan_bitis = t where id = m.id;
      end if;
    end if;
  end if;

  insert into olay (islem_no, kisi_id, tip, siparis_id, veri)
  values (p_islem, v2.kisi_id(), 'plan', p_siparis, jsonb_build_object('alan', p_alan, 'onceki', onceki, 'yeni', d));
  return jsonb_build_object('ok', true);
end $$;

revoke all on function v2.plan_yaz(integer, text, text, uuid) from public, anon;
grant execute on function v2.plan_yaz(integer, text, text, uuid) to authenticated;

-- Onaylı iş de iptal edilir, yeter ki hiçbir parçasına başlanmamış ve hiçbir şey sevk edilmemiş olsun:
-- parçalar ve adımları üretim kuyruğundan silinir, montaj kaydı ve hazırlanmamış hakediş kalkar, kalemler kayıt olarak kalır.
-- Başlanmış parçası olan işin iptali üretim müdürü kararına bağlıdır; o akış ayrıca yazılacak.
create or replace function v2.siparis_iptal(p_siparis integer, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare s siparis; n_parca int := 0; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if char_length(coalesce(trim(p_neden), '')) < 3 then raise exception 'İptal nedeni yazılmalı'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.durum = 'iptal' then raise exception 'Sipariş zaten iptal'; end if;
  if s.durum not in ('taslak', 'onayli') then raise exception 'Kapanmış sipariş iptal edilemez'; end if;
  if s.durum = 'onayli' then
    if exists (select 1 from sevk where siparis_id = p_siparis) or exists (select 1 from montaj_ziyaret where siparis_id = p_siparis) then raise exception 'Sevk edilmiş sipariş iptal edilemez'; end if;
    if exists (select 1 from hakedis where siparis_id = p_siparis and durum <> 'hazirlanacak') then raise exception 'Hakedişi gönderilmiş sipariş iptal edilemez'; end if;
    if exists (select 1 from stok_hareket h join kalem k on k.id = h.kalem_id where k.siparis_id = p_siparis) then raise exception 'Stoktan ayrılmış ürün var'; end if;
    if exists (select 1 from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis
        and (p.durum <> 'bekliyor' or exists (select 1 from adim a where a.parca_id = p.id and (a.durum <> 'sirada' or a.biten > 0 or a.basla_at is not null))))
      then raise exception 'Üretimde başlanmış parça var'; end if;
    perform set_config('v2.ic', '1', true);
    delete from adim where parca_id in (select p.id from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis);
    delete from parca where kalem_id in (select id from kalem where siparis_id = p_siparis);
    get diagnostics n_parca = row_count;
    delete from hakedis_kalem where hakedis_id in (select id from hakedis where siparis_id = p_siparis);
    delete from hakedis where siparis_id = p_siparis;
    delete from montaj_isi where siparis_id = p_siparis;
  end if;
  update siparis set durum = 'iptal' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'siparis_iptal', p_siparis, jsonb_build_object('neden', left(trim(p_neden), 300), 'onceki', s.durum, 'silinen_parca', n_parca));
  if s.durum = 'onayli' then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select kk.id, 'bildir', 'Sipariş iptal edildi: ' || s.no, n_parca || ' parça üretim kuyruğundan çıktı · ' || left(trim(p_neden), 120), '/siparis/' || p_siparis
      from kisi kk where kk.aktif and kk.id is distinct from v2.kisi_id() and kk.rol::text in ('yonetici', 'uretim_mudur');
  end if;
  return jsonb_build_object('ok', true, 'silinen_parca', n_parca); end $$;

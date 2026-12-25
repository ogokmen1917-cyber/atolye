-- Başlanmış parçası olan onaylı sipariş de iptal edilebilir: parçalar kuyruktan düşer, stoğa alınmaz.
-- Olay günlüğü değiştirilemediği için başlanmış parça ve dokunulmuş adım silinmez; iptal_at ile işaretlenip kapatılır.
alter table v2.parca add column iptal_at timestamptz;
alter table v2.adim add column iptal_at timestamptz;
comment on column v2.adim.iptal_at is 'Sipariş iptalinde kapatılan adım: durum bitti görünür ama üretilmemiştir, bitis_at boş kalır.';

create or replace view v2.depo_bekleyen as
 SELECT p.id AS parca_id, s.id AS siparis_id, s.no AS siparis_no, u.kod, u.ad, p.no AS parca_no, p.miktar, s.teslim
   FROM v2.parca p JOIN v2.kalem k ON k.id = p.kalem_id JOIN v2.siparis s ON s.id = k.siparis_id JOIN v2.urun u ON u.id = k.urun_id
  WHERE p.durum = 'hazir'::v2.parca_durum_t AND p.iptal_at IS NULL AND s.durum <> 'iptal'::v2.sip_durum_t;

create or replace function v2.siparis_iptal(p_siparis integer, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $function$
declare s siparis; n_parca int := 0; n_bas int := 0; n_hazir int := 0; bas int[]; begin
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
    -- Başlanmış parçalar: durumu ilerlemiş ya da bir adımına dokunulmuş olanlar.
    select coalesce(array_agg(p.id), '{}') into bas from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis
      and (p.durum <> 'bekliyor' or exists (select 1 from adim a where a.parca_id = p.id and (a.durum <> 'sirada' or a.biten > 0 or a.basla_at is not null))
        or exists (select 1 from olay o where o.parca_id = p.id));
    n_bas := coalesce(array_length(bas, 1), 0);
    select count(*) into n_hazir from parca where id = any(bas) and durum = 'hazir';
    perform set_config('v2.ic', '1', true);
    -- Başlanmamış parçalar adımlarıyla birlikte silinir.
    delete from adim where parca_id in (select p.id from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.id <> all(bas));
    delete from parca where kalem_id in (select id from kalem where siparis_id = p_siparis) and id <> all(bas);
    get diagnostics n_parca = row_count;
    -- Başlanmış parçalar: dokunulmamış adımlar silinir, dokunulmuşlar kapatılır; parça işaretlenir, stoğa alınmaz.
    delete from adim a where a.parca_id = any(bas) and a.durum = 'sirada' and a.biten = 0 and a.basla_at is null
      and not exists (select 1 from olay o where o.adim_id = a.id) and not exists (select 1 from sorun so where so.adim_id = a.id);
    update sorun set kapandi_at = now() where kapandi_at is null and adim_id in (select id from adim where parca_id = any(bas));
    update adim set durum = 'bitti', iptal_at = now() where parca_id = any(bas) and durum <> 'bitti';
    update parca set iptal_at = now() where id = any(bas);
    delete from hakedis_kalem where hakedis_id in (select id from hakedis where siparis_id = p_siparis);
    delete from hakedis where siparis_id = p_siparis;
    delete from montaj_isi where siparis_id = p_siparis;
  end if;
  update siparis set durum = 'iptal', hazir_gun = null, plan_onay_at = null, plan_onay_kisi = null where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'siparis_iptal', p_siparis,
    jsonb_build_object('neden', left(trim(p_neden), 300), 'onceki', s.durum, 'silinen_parca', n_parca, 'baslanmis_parca', n_bas, 'bitmis_parca', n_hazir));
  if s.durum = 'onayli' then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select kk.id, 'bildir', 'Sipariş iptal edildi: ' || s.no,
        (n_parca + n_bas) || ' parça üretim kuyruğundan çıktı'
          || case when n_bas > 0 then ' · ' || n_bas || ' parçaya başlanmıştı' || case when n_hazir > 0 then ' (' || n_hazir || ' tanesi bitmiş)' else '' end || ', atölyeden ayrılmalı' else '' end
          || ' · ' || left(trim(p_neden), 120), '/siparis/' || p_siparis
      from kisi kk where kk.aktif and kk.id is distinct from v2.kisi_id() and kk.rol::text in ('yonetici', 'uretim_mudur');
  end if;
  return jsonb_build_object('ok', true, 'silinen_parca', n_parca, 'baslanmis_parca', n_bas, 'bitmis_parca', n_hazir); end $function$;

-- Onaylı siparişte bir kalemin adedini azaltır. Fazla parçalar üretim kuyruğundan düşer, stoğa alınmaz.
-- Önce başlanmamış parçalar silinir; yetmezse en az ilerlemiş başlanmış parçalar iptal işaretiyle kapatılır.
create or replace function v2.kalem_adet_azalt(p_kalem integer, p_yeni numeric, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $function$
declare k kalem; s siparis; u urun; fark numeric; n_tek int; n_top int; sevkli numeric; r record; sil int := 0; ipt int := 0; kalan int; net numeric; birak numeric := 0; pid int; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if char_length(coalesce(trim(p_neden), '')) < 3 then raise exception 'Azaltma nedeni yazılmalı'; end if;
  select * into k from kalem where id = p_kalem;
  if not found then raise exception 'Kalem bulunamadı'; end if;
  select * into s from siparis where id = k.siparis_id for update;
  if s.durum <> 'onayli' then raise exception 'Adet yalnız onaylı siparişte azaltılır; taslakta kalemi düzenle'; end if;
  if p_yeni is null or p_yeni <= 0 then raise exception 'Yeni adet sıfırdan büyük olmalı; kalemi tümden kaldırmak için siparişi iptal et'; end if;
  if p_yeni >= k.miktar then raise exception 'Yeni adet şimdikinden küçük olmalı'; end if;
  if exists (select 1 from hakedis h join hakedis_kalem hk on hk.hakedis_id = h.id where hk.kalem_id = p_kalem and h.durum <> 'hazirlanacak') then raise exception 'Hakedişi gönderilmiş kalem azaltılamaz'; end if;
  select coalesce(sum(miktar), 0) into sevkli from sevk_kalem where kalem_id = p_kalem;
  if p_yeni < sevkli then raise exception 'Bu kalemden % adet sevk edildi; daha aza inilemez', (round(sevkli, 2)::float8)::text; end if;
  select * into u from urun where id = k.urun_id;
  fark := k.miktar - p_yeni;
  perform set_config('v2.ic', '1', true);

  if u.tur = 'uretim' then
    select count(*) filter (where miktar = 1), count(*) into n_tek, n_top from parca where kalem_id = p_kalem and iptal_at is null and not coalesce(yedek, false);
    if n_top = 1 and n_tek = 0 then
      -- Tek parça bütün miktarı taşıyor: parçanın miktarı ve adım süreleri küçülür.
      select id into pid from parca where kalem_id = p_kalem and iptal_at is null and not coalesce(yedek, false);
      if exists (select 1 from parca where id = pid and durum not in ('bekliyor', 'uretimde')) then raise exception 'Bu kalemin üretimi bitmiş; adet azaltılamaz'; end if;
      select max(biten) into net from adim where parca_id = pid and durum <> 'bitti';
      if coalesce(net, 0) >= p_yeni and coalesce(net, 0) > 0 then raise exception 'Bir bölümde % adet bitmiş; yeni adet bundan büyük olmalı', (round(net, 2)::float8)::text; end if;
      update adim set plan_dk = round(plan_dk * p_yeni / k.miktar, 2) where parca_id = pid and durum <> 'bitti' and plan_dk is not null;
      update parca set miktar = p_yeni where id = pid;
    elsif n_tek = n_top and fark = trunc(fark) and n_top >= fark then
      -- Her adet ayrı parça: fazla parçalar kalkar; sevk edilmiş parçaya dokunulmaz.
      kalan := fark::int;
      for r in select p.id, (p.durum = 'bekliyor' and not exists (select 1 from adim a where a.parca_id = p.id and (a.durum <> 'sirada' or a.biten > 0 or a.basla_at is not null))
                              and not exists (select 1 from olay o where o.parca_id = p.id)) as temiz
               from parca p where p.kalem_id = p_kalem and p.iptal_at is null and not coalesce(p.yedek, false) and p.durum in ('bekliyor', 'uretimde', 'hazir')
               order by (p.durum = 'hazir'), (p.durum = 'uretimde'), (select count(*) from adim a where a.parca_id = p.id and a.durum = 'bitti'), p.no desc loop
        exit when kalan = 0;
        if r.temiz then
          delete from adim where parca_id = r.id; delete from parca where id = r.id; sil := sil + 1;
        else
          delete from adim a where a.parca_id = r.id and a.durum = 'sirada' and a.biten = 0 and a.basla_at is null
            and not exists (select 1 from olay o where o.adim_id = a.id) and not exists (select 1 from sorun so where so.adim_id = a.id);
          update sorun set kapandi_at = now() where kapandi_at is null and adim_id in (select id from adim where parca_id = r.id);
          update adim set durum = 'bitti', iptal_at = now() where parca_id = r.id and durum <> 'bitti';
          update parca set iptal_at = now() where id = r.id; ipt := ipt + 1;
        end if;
        kalan := kalan - 1;
      end loop;
      if kalan > 0 then raise exception 'Kalan parçalar sevk edilmiş; bu kadar azaltılamaz'; end if;
    else
      raise exception 'Bu kalemin parça yapısı karışık; adedi üretim müdürüyle birlikte düzeltin';
    end if;
  elsif u.tur = 'hazir' then
    if exists (select 1 from stok_hareket where kalem_id = p_kalem and tip = 'cikis') then raise exception 'Sevk edilmiş hazır ürün azaltılamaz'; end if;
    select coalesce(sum(case tip when 'ayir' then miktar when 'ayir_iptal' then -miktar else 0 end), 0) into net from stok_hareket where kalem_id = p_kalem;
    birak := greatest(net - p_yeni, 0);
    if birak > 0 then
      update stok set ayrilan = ayrilan - birak where urun_id = u.id;
      insert into stok_hareket (urun_id, tip, miktar, kalem_id, kisi_id) values (u.id, 'ayir_iptal', birak, p_kalem, v2.kisi_id());
    end if;
  end if;

  update kalem set miktar = p_yeni where id = p_kalem;
  update hakedis_kalem hk set miktar = p_yeni from hakedis h where h.id = hk.hakedis_id and hk.kalem_id = p_kalem and h.durum = 'hazirlanacak';
  insert into olay (islem_no, kisi_id, tip, siparis_id, kalem_id, veri) values (p_islem, v2.kisi_id(), 'adet_azalt', s.id, p_kalem,
    jsonb_build_object('urun', u.kod, 'onceki', k.miktar, 'yeni', p_yeni, 'neden', left(trim(p_neden), 300), 'silinen_parca', sil, 'iptal_parca', ipt, 'stok_birakilan', birak));
  insert into bildirim (kisi_id, tur, baslik, metin, yol)
    select kk.id, 'bildir', 'Adet azaldı: ' || s.no,
      u.kod || ' ' || (round(k.miktar, 2)::float8)::text || ' → ' || (round(p_yeni, 2)::float8)::text
        || case when ipt > 0 then ' · başlanmış ' || ipt || ' parça atölyeden ayrılmalı' else '' end || ' · ' || left(trim(p_neden), 120), '/siparis/' || s.id
    from kisi kk where kk.aktif and kk.id is distinct from v2.kisi_id() and kk.rol::text in ('yonetici', 'uretim_mudur');
  return jsonb_build_object('ok', true, 'silinen_parca', sil, 'iptal_parca', ipt, 'stok_birakilan', birak); end $function$;
revoke all on function v2.kalem_adet_azalt(integer, numeric, text, uuid) from public, anon;
grant execute on function v2.kalem_adet_azalt(integer, numeric, text, uuid) to authenticated;

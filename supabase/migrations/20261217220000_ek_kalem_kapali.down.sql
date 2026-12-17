-- Geri al: ek kalem yine sadece onaylı siparişe, kargo_kapat eski haline.
create or replace function v2.siparis_ek_kalem(p_siparis integer, p_urun integer, p_miktar numeric, p_neden text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare s siparis; u record; kid int; i int; n int; pid int; bos numeric; al numeric; eksik numeric := 0;
begin
  if v2.rol() is null or v2.rol() not in ('yonetici','satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if coalesce(trim(p_neden),'') = '' then raise exception 'Ek kalem nedeni gerekli'; end if;
  if p_miktar is null or p_miktar <= 0 then raise exception 'Miktar sıfırdan büyük olmalı'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.durum <> 'onayli' then raise exception 'Ek kalem sadece onaylı ve açık siparişe eklenir'; end if;
  select * into u from urun where id = p_urun;
  if not found then raise exception 'Ürün bulunamadı'; end if;
  if u.tur = 'uretim' and not exists (select 1 from urun_rota where urun_id = u.id) then raise exception 'Ürün kartında rota yok: %', u.kod; end if;
  perform set_config('v2.ic','1',true);
  insert into kalem (siparis_id, urun_id, miktar) values (p_siparis, u.id, p_miktar) returning id into kid;
  if u.tur = 'uretim' then
    if u.birim in ('adet','takim') and p_miktar = trunc(p_miktar) and p_miktar <= 20 then n := p_miktar::int; else n := 1; end if;
    for i in 1..n loop
      insert into parca (kalem_id, no, miktar) values (kid, i, case when n = 1 then p_miktar else 1 end) returning id into pid;
      insert into adim (parca_id, sira, bolum_id, plan_dk, tahmini)
        select pid, ro.sira, ro.bolum_id, ro.plan_dk * case when n = 1 then p_miktar else 1 end, ro.tahmini from urun_rota ro where ro.urun_id = u.id;
    end loop;
  elsif u.tur = 'hazir' then
    insert into stok (urun_id) values (u.id) on conflict do nothing;
    select eldeki - ayrilan into bos from stok where urun_id = u.id for update;
    al := greatest(least(p_miktar, bos), 0);
    if al > 0 then update stok set ayrilan = ayrilan + al where urun_id = u.id;
      insert into stok_hareket (urun_id, tip, miktar, kalem_id, kisi_id) values (u.id, 'ayir', al, kid, v2.kisi_id()); end if;
    eksik := p_miktar - al;
  else
    insert into montaj_isi (siparis_id) values (p_siparis) on conflict (siparis_id) do nothing;
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, kalem_id, veri)
    values (p_islem, v2.kisi_id(), 'ek_kalem', p_siparis, kid, jsonb_build_object('urun', u.kod, 'miktar', p_miktar, 'neden', trim(p_neden), 'stok_eksik', eksik));
  return jsonb_build_object('ok', true, 'kalem', kid, 'stok_eksik', eksik);
end $function$;

create or replace function v2.kargo_kapat(p_siparis integer, p_kargo_no text, p_firma text, p_fatura_no text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
begin
  if v2.rol() is null or v2.rol() not in ('yonetici','satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if coalesce(trim(p_kargo_no), '') = '' then raise exception 'Kargo numarası gerekli'; end if;
  perform 1 from siparis where id = p_siparis and durum = 'onayli' and teslim in ('kargo','fabrika') for update;
  if not found then raise exception 'Sipariş onaylı kargo işi değil'; end if;
  if exists (select 1 from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.durum not in ('sevk','teslim')) then raise exception 'Sevk edilmemiş parça var'; end if;
  if exists (select 1 from kalem_ozet where siparis_id = p_siparis and tur = 'hazir' and kalan > 0) then raise exception 'Sevk edilmemiş hazır ürün var'; end if;
  insert into kargo (siparis_id, firma, kargo_no, fatura_no, kisi_id) values (p_siparis, p_firma, p_kargo_no, p_fatura_no, v2.kisi_id());
  update parca set durum = 'teslim' where kalem_id in (select id from kalem where siparis_id = p_siparis);
  update siparis set durum = 'kapandi' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'kapanis', p_siparis, jsonb_build_object('kargo_no', p_kargo_no));
  return jsonb_build_object('ok', true); end $function$;

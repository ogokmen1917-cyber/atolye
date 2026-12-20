-- Siparişte stoktan kullanma: üretilecek kalemin henüz başlanmamış parçaları depodaki stoktan karşılanır.
-- Parça "hazır" olur (sevke düşer), adımları bitti sayılır ama bitiş zamanı yazılmaz (bölüm hızını şişirmez); stoktan çıkış yazılır.
create or replace function v2.stoktan_karsila(p_kalem int, p_adet int, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare k kalem; s siparis; u urun; bos numeric; n int; pids int[]; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_adet is null or p_adet < 1 then raise exception 'Adet en az 1 olmalı'; end if;
  select * into k from kalem where id = p_kalem;
  if not found then raise exception 'Kalem bulunamadı'; end if;
  select * into s from siparis where id = k.siparis_id for update;
  if s.tur <> 'musteri' or s.durum <> 'onayli' then raise exception 'Yalnızca onaylı müşteri siparişinde stoktan kullanılır'; end if;
  select * into u from urun where id = k.urun_id;
  perform 1 from stok where urun_id = k.urun_id for update;
  select coalesce(eldeki - ayrilan, 0) into bos from stok where urun_id = k.urun_id;
  if coalesce(bos, 0) < 1 then raise exception 'Depoda % stoğu yok', u.kod; end if;
  -- Başlanmamış, tam adetlik parçalar (en büyük numaradan).
  select array_agg(id) into pids from (
    select p.id from parca p
    where p.kalem_id = p_kalem and p.durum = 'bekliyor' and p.miktar = 1
      and not exists (select 1 from adim a where a.parca_id = p.id and (a.durum <> 'sirada' or a.basla_at is not null or a.biten > 0))
    order by p.no desc limit least(p_adet, floor(bos)::int)) x;
  n := coalesce(array_length(pids, 1), 0);
  if n = 0 then raise exception 'Stoktan karşılanacak başlanmamış parça yok'; end if;
  update adim set durum = 'bitti', biten = 1, plan_gun = null where parca_id = any(pids);
  update parca set durum = 'hazir' where id = any(pids);
  update stok set eldeki = eldeki - n where urun_id = k.urun_id;
  insert into stok_hareket (urun_id, tip, miktar, kalem_id, kisi_id) values (k.urun_id, 'cikis', n, k.id, v2.kisi_id());
  insert into olay (islem_no, kisi_id, tip, siparis_id, kalem_id, veri)
    values (p_islem, v2.kisi_id(), 'stoktan_karsila', s.id, k.id, jsonb_build_object('urun', u.kod, 'adet', n, 'parcalar', to_jsonb(pids)));
  return jsonb_build_object('ok', true, 'adet', n);
end $function$;
revoke all on function v2.stoktan_karsila(int, int, uuid) from public, anon;
grant execute on function v2.stoktan_karsila(int, int, uuid) to authenticated;

-- Plan kartı ürünün depodaki boş stoğunu da taşısın (stoktan karşılama düğmesi için).
create or replace view v2.plan_kart with (security_invoker = true) as
  select k.id as kalem_id, a.bolum_id, a.sira, a.plan_gun, s.id as siparis_id, s.no, s.katalog, s.termin, u.kod as urun_kod, u.ad as urun,
    count(*)::int as adet, bool_or(a.durum = 'calisiyor') as calisiyor, s.tur,
    coalesce((select st.eldeki - st.ayrilan from v2.stok st where st.urun_id = k.urun_id), 0) as stok_bos
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
    join v2.siparis s on s.id = k.siparis_id left join v2.urun u on u.id = k.urun_id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')
  group by k.id, k.urun_id, a.bolum_id, a.sira, a.plan_gun, s.id, s.no, s.katalog, s.termin, u.kod, u.ad, s.tur;

-- Saha personelinde ekip seçmek zorunlu değil; sonradan listeden seçilir.
alter table v2.ik_personel drop constraint ik_personel_check1;

-- Maaşı yalnız maaş yetkisi olan yazar. Tutar olay günlüğüne yazılmaz.
create or replace function v2.ik_maas_yaz(p_personel integer, p_gecerli date, p_net numeric, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
begin
  if not v2.maas_gorur() then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_net is null or p_net <= 0 or p_net > 10000000 then raise exception 'Net maaş geçersiz'; end if;
  if p_gecerli is null then raise exception 'Geçerlilik tarihi seçilmeli'; end if;
  if not exists (select 1 from ik_personel where id = p_personel) then raise exception 'Personel bulunamadı'; end if;
  insert into ik_maas (personel_id, gecerli, net, tur, yazan)
    values (p_personel, p_gecerli, round(p_net, 2), coalesce((select tur from ik_maas where personel_id = p_personel order by gecerli desc limit 1), 'normal'), v2.kisi_id())
    on conflict (personel_id, gecerli) do update set net = excluded.net, yazan = excluded.yazan, at = now();
  return jsonb_build_object('ok', true);
end $$;
revoke all on function v2.ik_maas_yaz(integer, date, numeric, uuid) from public, anon;
grant execute on function v2.ik_maas_yaz(integer, date, numeric, uuid) to authenticated;

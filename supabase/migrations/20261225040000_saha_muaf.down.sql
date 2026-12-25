do $$ declare d text; b text; begin
  d := pg_get_functiondef('v2.eys_sayac()'::regprocedure);
  b := $a$ and not exists (select 1 from v2.siparis sm where sm.id = m.siparis_id and sm.saha_muaf_neden is not null)$a$;
  execute replace(d, b, '');
end $$;
drop function if exists v2.siparis_saha_muaf(integer, text, uuid);
create or replace function v2._saha_kilit() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$ begin
  if new.sahada_bas is not null and old.sahada_bas is null and v2.kisi_id() is not null
    and coalesce((select v from ik_ayar where k = 'saha_kilit'), 'acik') <> 'kapali'
    and not exists (select 1 from saha_dosya where siparis_id = new.siparis_id and durum in ('onayli', 'sahada')) then
    raise exception 'Saha formu onaylanmadan ekip sahaya çıkamaz'; end if;
  return new; end $$;
alter table v2.siparis drop column if exists saha_muaf_neden;

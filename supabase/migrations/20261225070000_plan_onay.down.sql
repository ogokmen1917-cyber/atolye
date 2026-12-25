do $$ declare d text; i int; j int; begin
  d := pg_get_functiondef('v2.plan_yaz(integer,text,text,uuid)'::regprocedure);
  i := position('      if t is not null and p_alan in (''sevk_plan'', ''randevu'') and exists' in d);
  if i > 0 then j := position(E'end if;\n' in substring(d from i)); execute overlay(d placing '' from i for j + 7); end if;
end $$;
drop function if exists v2.plan_onay_kaydir(integer, text, uuid);
drop function if exists v2.plan_onayla(integer[], uuid);
drop function if exists v2._plan_bildir(text[], integer, text, text, text);
drop function if exists v2.plan_onay_liste();
drop function if exists v2._plan_son_gun(integer);
alter table v2.siparis drop column if exists hazir_gun, drop column if exists plan_onay_at, drop column if exists plan_onay_kisi;

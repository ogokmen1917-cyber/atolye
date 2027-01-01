do $$
declare d text := pg_get_viewdef('v2.satis_liste'::regclass, true);
begin
  execute 'create or replace view v2.satis_liste with (security_invoker = true) as '
    || replace(d, 'WHEN h.durum = ANY (ARRAY[''gonderildi''::text, ''odendi''::text]) THEN', 'WHEN h.durum = ''odendi''::text THEN');
end $$;

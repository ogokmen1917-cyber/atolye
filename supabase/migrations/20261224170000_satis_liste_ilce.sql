-- Sipariş listelerinde ilçeye göre süzmek ve sıralamak için istasyonun ilçesi görünüme eklenir (son sütun).
do $$ declare d text; begin
  d := pg_get_viewdef('v2.satis_liste'::regclass, true);
  if position('fy.fiyatsiz AS fiyatsiz_kalem' in d) = 0 then raise exception 'satis_liste beklenen biçimde değil'; end if;
  if position('b.ilce' in d) > 0 then return; end if;
  d := replace(d, 'fy.fiyatsiz AS fiyatsiz_kalem', 'fy.fiyatsiz AS fiyatsiz_kalem,' || chr(10) || '    b.ilce');
  execute 'create or replace view v2.satis_liste with (security_invoker = true) as ' || d; end $$;

-- Hız: okuma izni kuralındaki v2.rol() her satırda değil, sorgu başına bir kez çalışsın. Kimin neyi göreceği değişmez.
-- Ölçüm (13.112 iş adımı): bolum_yuk 1.040 ms → 8 ms, siparis_acik_bolum 669 ms → 79 ms.
do $$
declare r record;
begin
  for r in select tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'v2' and tablename in ('adim', 'parca', 'kalem', 'siparis', 'bayi', 'montaj_isi', 'hakedis')
      and (coalesce(qual, '') || coalesce(with_check, '')) like '%v2.rol()%'
      and (coalesce(qual, '') || coalesce(with_check, '')) not like '%SELECT v2.rol()%'
  loop
    execute format('alter policy %I on v2.%I', r.policyname, r.tablename)
      || case when r.qual is not null then ' using (' || replace(r.qual, 'v2.rol()', '(select v2.rol())') || ')' else '' end
      || case when r.with_check is not null then ' with check (' || replace(r.with_check, 'v2.rol()', '(select v2.rol())') || ')' else '' end;
  end loop;
end $$;

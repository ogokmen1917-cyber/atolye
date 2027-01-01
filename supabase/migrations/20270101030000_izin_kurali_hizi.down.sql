do $$
declare r record;
begin
  for r in select tablename, policyname, qual, with_check from pg_policies
    where schemaname = 'v2' and tablename in ('adim', 'parca', 'kalem', 'siparis', 'bayi', 'montaj_isi', 'hakedis')
      and (coalesce(qual, '') || coalesce(with_check, '')) like '%SELECT v2.rol()%'
  loop
    execute format('alter policy %I on v2.%I', r.policyname, r.tablename)
      || case when r.qual is not null then ' using (' || regexp_replace(r.qual, '\( SELECT v2\.rol\(\) AS rol\)', 'v2.rol()', 'g') || ')' else '' end
      || case when r.with_check is not null then ' with check (' || regexp_replace(r.with_check, '\( SELECT v2\.rol\(\) AS rol\)', 'v2.rol()', 'g') || ')' else '' end;
  end loop;
end $$;

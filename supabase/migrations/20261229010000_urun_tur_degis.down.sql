drop function if exists v2.urun_tur_degis(int, text, uuid);
do $$
declare f text; a text[]; i int;
begin
  f := pg_get_functiondef('v2.bir_aktar()'::regprocedure);
  a := array[
    $a$select l.kalem_id, k.birim, k.tur as ktur, u.tur as utur from t_line l join kalem k on k.id = l.kalem_id join urun u on u.id = k.urun_id where l.no = i.no and l.lid = i.lid$a$,
    $a$select l.kalem_id, k.birim from t_line l join kalem k on k.id = l.kalem_id where l.no = i.no and l.lid = i.lid$a$,
    $a$from (select i.x, l.kalem_id, l.utur, n.n, (l.birim in$a$, $a$from (select i.x, l.kalem_id, n.n, (l.birim in$a$,
    $a$) n where l.ktur <> 'hizmet') z$a$, $a$) n) z$a$,
    $a$select z.x, z.kalem_id, z.utur, (row_number()$a$, $a$select z.x, z.kalem_id, (row_number()$a$,
    $a$else case when z.utur = 'hazir' then 'hazir' when exists (select 1 from jsonb_object_keys(coalesce(z.x->'ts'$a$, $a$else case when exists (select 1 from jsonb_object_keys(coalesce(z.x->'ts'$a$,
    $a$where p.parca_id is not null and not (p.utur = 'hazir' and not (ts ? ('s' || b.v)));$a$, $a$where p.parca_id is not null;$a$];
  for i in 1..array_length(a, 1) by 2 loop f := replace(f, a[i], a[i + 1]); end loop;
  execute f;
end $$;

do $$ declare d text; a1 text; b1 text; a2 text; b2 text; begin
  d := pg_get_functiondef('v2.montaj_ziyaret_kaydet(integer,date,text,jsonb,uuid,jsonb)'::regprocedure);
  a1 := $a$if p_kalemler is null or jsonb_typeof(p_kalemler) <> 'array' or jsonb_array_length(p_kalemler) = 0 then raise exception 'En az bir kalem yaz'; end if;$a$;
  b1 := $a$if p_kalemler is null or jsonb_typeof(p_kalemler) <> 'array' then raise exception 'En az bir kalem yaz'; end if;$a$;
  a2 := $a$if not exists (select 1 from montaj_ziyaret_kalem where ziyaret_id = zid) then raise exception 'En az bir kalem yaz'; end if;$a$;
  if position(b1 in d) = 0 then raise exception 'montaj_ziyaret_kaydet beklenen metni içermiyor'; end if;
  d := replace(d, b1, a1);
  d := regexp_replace(d, 'if not exists \(select 1 from montaj_ziyaret_kalem where ziyaret_id = zid\) then\s+if nullif.*?end if;\s+update montaj_ziyaret set bos_sebep.*?''satis''\);\s+end if;', a2);
  execute d;
end $$;
alter table v2.montaj_ziyaret drop column if exists bos_sebep;

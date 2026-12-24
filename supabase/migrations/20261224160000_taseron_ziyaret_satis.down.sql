do $$ declare d text; b int; s int; begin
  d := pg_get_functiondef('v2.montaj_ziyaret_kaydet'::regproc);
  b := position('if v2.rol() is null or not (v2.rol()::text in' in d); s := position('and e.taseron)) then raise exception ''Yetki yok''; end if;' in d);
  if b > 0 and s > b then
    d := left(d, b - 1) || 'if v2.rol() is null or v2.rol()::text not in (''montaj'', ''saha'', ''yonetici'', ''uretim_mudur'') then raise exception ''Yetki yok''; end if;' || substr(d, s + length('and e.taseron)) then raise exception ''Yetki yok''; end if;'));
    execute d;
  end if; end $$;
alter table v2.ekip drop column if exists taseron;

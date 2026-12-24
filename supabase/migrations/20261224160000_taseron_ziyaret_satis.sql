-- Taşeron ekibinin hesabı yoktur; ziyaretini ofis yazar. Satış yalnızca taşeron işlerine ziyaret yazabilir.
alter table v2.ekip add column taseron boolean not null default false;
update v2.ekip set taseron = true where ad = 'Taşeron';
do $$ declare d text; k text := 'if v2.rol() is null or v2.rol()::text not in (''montaj'', ''saha'', ''yonetici'', ''uretim_mudur'') then raise exception ''Yetki yok''; end if;'; begin
  d := pg_get_functiondef('v2.montaj_ziyaret_kaydet'::regproc);
  if position(k in d) = 0 then raise exception 'montaj_ziyaret_kaydet beklenen biçimde değil'; end if;
  d := replace(d, k, 'if v2.rol() is null or not (v2.rol()::text in (''montaj'', ''saha'', ''yonetici'', ''uretim_mudur'')
      or v2.rol()::text = ''satis'' and exists (select 1 from montaj_isi m join ekip e on e.id = m.ekip_id where m.siparis_id = p_siparis and e.taseron)) then raise exception ''Yetki yok''; end if;');
  execute d; end $$;

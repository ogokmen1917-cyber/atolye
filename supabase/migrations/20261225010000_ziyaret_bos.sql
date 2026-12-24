-- Ekip gitti ama iş yapamadı: adetsiz ziyaret sebebiyle yazılır (boşa giden sefer İş Özeti'nde görünür).
alter table v2.montaj_ziyaret add column if not exists bos_sebep text check (bos_sebep is null or char_length(bos_sebep) between 2 and 120);

do $$ declare d text; a1 text; b1 text; a2 text; b2 text; begin
  d := pg_get_functiondef('v2.montaj_ziyaret_kaydet(integer,date,text,jsonb,uuid,jsonb)'::regprocedure);
  a1 := $a$if p_kalemler is null or jsonb_typeof(p_kalemler) <> 'array' or jsonb_array_length(p_kalemler) = 0 then raise exception 'En az bir kalem yaz'; end if;$a$;
  b1 := $a$if p_kalemler is null or jsonb_typeof(p_kalemler) <> 'array' then raise exception 'En az bir kalem yaz'; end if;$a$;
  a2 := $a$if not exists (select 1 from montaj_ziyaret_kalem where ziyaret_id = zid) then raise exception 'En az bir kalem yaz'; end if;$a$;
  b2 := $a$if not exists (select 1 from montaj_ziyaret_kalem where ziyaret_id = zid) then
    if nullif(trim(coalesce(p_ek->>'bos_sebep', '')), '') is null then raise exception 'En az bir kalem yaz'; end if;
    update montaj_ziyaret set bos_sebep = left(trim(p_ek->>'bos_sebep'), 120) where id = zid;
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select kk.id, 'bildir', 'Montaj ekibi iş yapamadan döndü: ' || v_no, left(trim(p_ek->>'bos_sebep'), 120), '/siparis/' || p_siparis
      from kisi kk where kk.aktif and kk.id is distinct from ben and kk.rol::text in ('yonetici', 'satis');
  end if;$a$;
  if position(a1 in d) = 0 or position(a2 in d) = 0 then raise exception 'montaj_ziyaret_kaydet beklenen metni içermiyor'; end if;
  execute replace(replace(d, a1, b1), a2, b2);
end $$;

-- İş Özeti için ziyarete araç, kişi sayısı ve saatler eklenir. Hepsi isteğe bağlıdır; eski ziyaretlerde boş kalır.
alter table v2.montaj_ziyaret
  add column arac_id int references v2.arac(id) on delete set null,
  add column kisi_sayisi smallint check (kisi_sayisi between 1 and 30),
  add column cikis time, add column baslama time, add column bitis time, add column donus time;
create index montaj_ziyaret_arac_ix on v2.montaj_ziyaret (arac_id);

do $$ declare d text; a text := 'p_islem uuid)'; b text := 'returning id into zid;'; begin
  d := pg_get_functiondef('v2.montaj_ziyaret_kaydet'::regproc);
  if position(a in d) = 0 or position(b in d) = 0 then raise exception 'montaj_ziyaret_kaydet beklenen biçimde değil'; end if;
  d := replace(d, a, 'p_islem uuid, p_ek jsonb DEFAULT NULL::jsonb)');
  d := replace(d, b, b || '
  if p_ek is not null then
    update montaj_ziyaret set arac_id = (select id from arac where id = nullif(p_ek->>''arac'', '''')::int), kisi_sayisi = nullif(p_ek->>''kisi'', '''')::smallint,
      cikis = nullif(p_ek->>''cikis'', '''')::time, baslama = nullif(p_ek->>''baslama'', '''')::time, bitis = nullif(p_ek->>''bitis'', '''')::time, donus = nullif(p_ek->>''donus'', '''')::time
      where id = zid;
    if exists (select 1 from montaj_ziyaret where id = zid and (bitis < baslama or baslama < cikis or donus < bitis)) then raise exception ''Saatler sırayla olmalı''; end if;
  end if;');
  drop function v2.montaj_ziyaret_kaydet(integer, date, text, jsonb, uuid);
  execute d;
  revoke all on function v2.montaj_ziyaret_kaydet(integer, date, text, jsonb, uuid, jsonb) from public, anon;
  grant execute on function v2.montaj_ziyaret_kaydet(integer, date, text, jsonb, uuid, jsonb) to authenticated;
end $$;
notify pgrst, 'reload schema';

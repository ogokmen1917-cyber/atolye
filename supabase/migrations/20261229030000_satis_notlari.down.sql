drop function if exists v2.urun_hizli_ekle(text, text, text, text, uuid);
do $$
declare f text;
begin
  f := pg_get_functiondef('v2.siparis_onayla(integer,uuid)'::regprocedure);
  execute replace(f, $a$if v2.survey_gerekli_mi(s) and not exists (select 1 from musteri_onay where siparis_id = p_siparis) then raise exception 'Müşteri onayı kaydedilmemiş'$a$, $a$if not exists (select 1 from musteri_onay where siparis_id = p_siparis) then raise exception 'Müşteri onayı kaydedilmemiş'$a$);
end $$;
revoke execute on function v2._n(text) from authenticated;

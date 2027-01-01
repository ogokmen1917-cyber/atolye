-- Ödeme takibi yok: hakedişi gönderilen iş biter (asama = 'tamam') ve Kapalı Siparişler'e geçer.
do $$
declare d text := pg_get_viewdef('v2.satis_liste'::regclass, true);
begin
  if position('WHEN h.durum = ''odendi''::text THEN' in d) = 0 then raise exception 'satis_liste beklenen metinde değil'; end if;
  execute 'create or replace view v2.satis_liste with (security_invoker = true) as '
    || replace(d, 'WHEN h.durum = ''odendi''::text THEN', 'WHEN h.durum = ANY (ARRAY[''gonderildi''::text, ''odendi''::text]) THEN');
end $$;

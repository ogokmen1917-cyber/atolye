-- Geri alma: bir_aktar ve bir_bayi_aktar ada göre eşlemeye döner, sonra eş ad tablosu kalkar.
do $$ declare d text; begin
  d := pg_get_functiondef('v2.bir_aktar'::regproc);
  d := replace(d, 'and _bayi_bul(o.e->>''bayi'') is not null', 'and exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))');
  d := replace(d, '_bayi_bul(o.e->>''bayi'') is null', 'not exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))');
  d := replace(d, '_bayi_bul(o.e->>''bayi'')', '(select b.id from bayi b where _n(b.ad) = _n(o.e->>''bayi'') order by b.id limit 1)');
  execute d;
  d := pg_get_functiondef('v2.bir_bayi_aktar'::regproc);
  d := replace(d, ' or x.id = (select e.bayi_id from bayi_es_ad e where e.ad_n = _n(t.ad))', '');
  execute d; end $$;
drop function if exists v2._bayi_bul(text);
drop index if exists v2.bayi_ad_n_ix;
drop table if exists v2.bayi_es_ad;

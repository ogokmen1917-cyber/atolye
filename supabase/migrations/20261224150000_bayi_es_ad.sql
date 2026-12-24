-- Birleştirilen bayilerin eski adları. 1.0 aktarımı bayiyi adından bulur; eski ad kalan bayiye bağlanır ki aktarım silinen kaydı yeniden açmasın.
create table v2.bayi_es_ad (ad_n text primary key, bayi_id int not null references v2.bayi(id) on delete cascade, eski_ad text not null, at timestamptz not null default now());
alter table v2.bayi_es_ad enable row level security;
revoke all on v2.bayi_es_ad from public, anon, authenticated;
create index bayi_es_ad_bayi_ix on v2.bayi_es_ad (bayi_id);
create index bayi_ad_n_ix on v2.bayi (v2._n(ad));

create function v2._bayi_bul(p_ad text) returns int language sql stable security definer set search_path to 'v2', 'pg_temp'
  as $f$ select coalesce((select e.bayi_id from bayi_es_ad e where e.ad_n = _n(p_ad)), (select b.id from bayi b where _n(b.ad) = _n(p_ad) order by b.id limit 1)) $f$;
revoke all on function v2._bayi_bul(text) from public, anon, authenticated;

-- bir_aktar ve bir_bayi_aktar: bayi önce eş adlardan, sonra adından bulunur.
do $$ declare d text; k text := '_n(x.ad) = _n(t.ad) or t.kod is not null and x.uhk_kodu = t.kod'; begin
  d := pg_get_functiondef('v2.bir_aktar'::regproc);
  if position('not exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))' in d) = 0 or position('(select b.id from bayi b where _n(b.ad) = _n(o.e->>''bayi'') order by b.id limit 1)' in d) = 0 or position('and exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))' in d) = 0 then raise exception 'bir_aktar beklenen biçimde değil'; end if;
  d := replace(d, 'not exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))', '_bayi_bul(o.e->>''bayi'') is null');
  d := replace(d, '(select b.id from bayi b where _n(b.ad) = _n(o.e->>''bayi'') order by b.id limit 1)', '_bayi_bul(o.e->>''bayi'')');
  d := replace(d, 'and exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>''bayi''))', 'and _bayi_bul(o.e->>''bayi'') is not null');
  if position('_n(b.ad)' in d) > 0 then raise exception 'bir_aktar içinde ada göre başka eşleme kaldı'; end if;
  execute d;
  d := pg_get_functiondef('v2.bir_bayi_aktar'::regproc);
  if (length(d) - length(replace(d, k, ''))) / length(k) <> 2 then raise exception 'bir_bayi_aktar beklenen biçimde değil'; end if;
  d := replace(d, k, k || ' or x.id = (select e.bayi_id from bayi_es_ad e where e.ad_n = _n(t.ad))');
  execute d; end $$;

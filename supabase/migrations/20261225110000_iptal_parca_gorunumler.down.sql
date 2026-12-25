do $$ declare g record; d text; opt text; begin
  for g in select * from (values
    ('satis_liste', E'WHERE ((k.siparis_id = s.id) AND (p.iptal_at IS NULL))) pc ON (true))', E'WHERE (k.siparis_id = s.id)) pc ON (true))'),
    ('kalem_durum', E'LEFT JOIN v2.parca p ON (((p.kalem_id = k.id) AND (p.iptal_at IS NULL))))', E'LEFT JOIN v2.parca p ON ((p.kalem_id = k.id)))'),
    ('kalem_ozet', E'WHERE ((p.kalem_id = k.id) AND (p.iptal_at IS NULL) AND ', E'WHERE ((p.kalem_id = k.id) AND '),
    ('depo_urun', E'AND (p.durum <> ''teslim''::v2.parca_durum_t) AND (p.iptal_at IS NULL))', E'AND (p.durum <> ''teslim''::v2.parca_durum_t))')
  ) t(ad, eski, yeni) loop
    d := pg_get_viewdef(('v2.' || g.ad)::regclass);
    select array_to_string(reloptions, ', ') into opt from pg_class where oid = ('v2.' || g.ad)::regclass;
    execute format('create or replace view v2.%I as %s', g.ad, replace(d, g.eski, g.yeni));
    if opt is not null then execute format('alter view v2.%I set (%s)', g.ad, opt); end if;
  end loop;
end $$;

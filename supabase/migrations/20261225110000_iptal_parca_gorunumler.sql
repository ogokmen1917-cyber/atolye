-- İptal işaretli parça (iptal_at dolu) sayımlara girmez: sipariş aşaması, kalem ilerlemesi, hazır miktar ve stok işi üretimi.
do $$ declare g record; d text; y text; opt text; begin
  for g in select * from (values
    ('satis_liste', E'WHERE (k.siparis_id = s.id)) pc ON (true))', E'WHERE ((k.siparis_id = s.id) AND (p.iptal_at IS NULL))) pc ON (true))', 1),
    ('kalem_durum', E'LEFT JOIN v2.parca p ON ((p.kalem_id = k.id)))', E'LEFT JOIN v2.parca p ON (((p.kalem_id = k.id) AND (p.iptal_at IS NULL))))', 1),
    ('kalem_ozet', E'WHERE ((p.kalem_id = k.id) AND ', E'WHERE ((p.kalem_id = k.id) AND (p.iptal_at IS NULL) AND ', 3),
    ('depo_urun', E'AND (p.durum <> ''teslim''::v2.parca_durum_t))', E'AND (p.durum <> ''teslim''::v2.parca_durum_t) AND (p.iptal_at IS NULL))', 1)
  ) t(ad, eski, yeni, adet) loop
    d := pg_get_viewdef(('v2.' || g.ad)::regclass);
    if (length(d) - length(replace(d, g.eski, ''))) / length(g.eski) <> g.adet then raise exception '% görünümü beklenen metni % kez içermiyor', g.ad, g.adet; end if;
    y := replace(d, g.eski, g.yeni);
    select array_to_string(reloptions, ', ') into opt from pg_class where oid = ('v2.' || g.ad)::regclass;
    execute format('create or replace view v2.%I as %s', g.ad, y);
    if opt is not null then execute format('alter view v2.%I set (%s)', g.ad, opt); end if;
  end loop;
end $$;

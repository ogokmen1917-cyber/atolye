drop function v2.istasyon_listesi_aktar(jsonb, uuid);
drop index v2.bayi_bayi_kodu_ix;
alter table v2.bayi drop column istasyon_tipi;
alter table v2.bayi drop column bayi_kodu;

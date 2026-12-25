-- siparis_iptal'in önceki hali 20261225030000_siparis_iptal_onayli.sql dosyasındadır; geri dönmek için o dosyadaki işlev yeniden çalıştırılır.
create or replace view v2.depo_bekleyen as
 SELECT p.id AS parca_id, s.id AS siparis_id, s.no AS siparis_no, u.kod, u.ad, p.no AS parca_no, p.miktar, s.teslim
   FROM v2.parca p JOIN v2.kalem k ON k.id = p.kalem_id JOIN v2.siparis s ON s.id = k.siparis_id JOIN v2.urun u ON u.id = k.urun_id
  WHERE p.durum = 'hazir'::v2.parca_durum_t;
alter table v2.adim drop column if exists iptal_at;
alter table v2.parca drop column if exists iptal_at;

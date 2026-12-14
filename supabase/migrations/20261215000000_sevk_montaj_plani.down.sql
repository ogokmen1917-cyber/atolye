-- Geri alma: plan_yaz kalkar, üç alan silinir (içlerindeki planlar da gider).
drop function if exists v2.plan_yaz(integer, text, text, uuid);
drop index if exists v2.montaj_isi_sevk_plan_ix;
alter table v2.montaj_isi drop constraint if exists montaj_isi_plan_bitis_ck;
alter table v2.montaj_isi drop column if exists sevk_plan, drop column if exists plan_bitis;
alter table v2.siparis drop column if exists proje_turu;

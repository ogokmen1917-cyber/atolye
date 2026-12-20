drop function if exists v2.plan_tasi(int, int, int, date, date, int, uuid);
drop view if exists v2.plan_kart;
drop view if exists v2.bolum_hiz;
drop index if exists v2.adim_plan_ix;
alter table v2.adim drop column if exists plan_gun;

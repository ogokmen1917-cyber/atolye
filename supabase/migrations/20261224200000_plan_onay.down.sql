-- Geri alış: plan onay akışı kalkar.
drop trigger if exists plan_durum_koru on v2.montaj_isi;
drop function if exists v2._plan_durum_koru();
drop function if exists v2.plan_durum_degis(integer, text, text, uuid);
alter table v2.montaj_isi drop column if exists plan_durum, drop column if exists plan_not, drop column if exists plan_gonderen_id,
  drop column if exists plan_gonder_at, drop column if exists plan_onaylayan_id, drop column if exists plan_onay_at;

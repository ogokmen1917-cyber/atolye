drop function if exists v2.bir_teslim_aktar();
drop trigger if exists sevk_kapanis_teslim on v2.siparis;
drop function if exists v2._sevk_kapanis_teslim();
drop function if exists v2.sevk_teslim(int, text, timestamptz, text, text, uuid);
drop index if exists v2.sevk_yolda_ix;
drop index if exists v2.sevk_teslim_kisi_ix;
alter table v2.sevk drop constraint if exists sevk_teslim_ck,
  drop column if exists teslim_at, drop column if exists teslim_alan, drop column if exists teslim_not,
  drop column if exists teslim_kisi_id, drop column if exists teslim_foto;

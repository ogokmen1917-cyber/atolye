update v2.bildirim set tur = 'sistem' where tur = 'plan';
alter table v2.bildirim drop constraint bildirim_tur_check;
alter table v2.bildirim add constraint bildirim_tur_check check (tur in ('mesaj', 'gorev', 'gecikme', 'bildir', 'sistem'));

-- Plan onayı, ürettiği bildirimi 'plan' türüyle yazıyordu; bildirim tablosu bu türü kabul etmediği için
-- sevkiyat ve montaj planı onaya gönderemiyordu. Tür listeye eklenir; veri değişmez.
alter table v2.bildirim drop constraint bildirim_tur_check;
alter table v2.bildirim add constraint bildirim_tur_check check (tur in ('mesaj', 'gorev', 'gecikme', 'bildir', 'sistem', 'plan'));

drop function if exists v2.hesap_durumum();
drop function if exists v2.kullanici_guncelle(int, text, text[], boolean, uuid);
drop function if exists v2.hesap_reddet(uuid, uuid);
drop function if exists v2.hesap_onayla(uuid, int, text, text, text[], uuid);
drop function if exists v2.kullanicilar();
drop function if exists v2.hesap_bekleyen();
drop function if exists v2._yonetici_mi();
drop table if exists v2.hesap_karar;

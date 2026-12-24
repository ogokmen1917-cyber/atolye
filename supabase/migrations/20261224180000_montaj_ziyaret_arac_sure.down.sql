-- İşlev altı değişkenli kalır (p_ek boş geçilebilir); sütunlar kalkınca p_ek verilen çağrı hata verir, o yüzden önce web eski sürüme alınmalıdır.
drop index if exists v2.montaj_ziyaret_arac_ix;
alter table v2.montaj_ziyaret drop column if exists arac_id, drop column if exists kisi_sayisi, drop column if exists cikis, drop column if exists baslama, drop column if exists bitis, drop column if exists donus;

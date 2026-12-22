-- Geri alma. 'ik' rolü numaralandırmadan silinemez; kullanılmadığı sürece zararsızdır. Kova boş değilse önce dosyaları Depolama ekranından sil.
drop policy if exists "ik dosya okur" on storage.objects;
drop policy if exists "ik dosya yukler" on storage.objects;
drop policy if exists "ik dosya siler" on storage.objects;
drop table if exists v2.ik_iz, v2.ik_hedef, v2.ik_maliyet, v2.ik_dokuman, v2.ik_olay, v2.ik_gorev, v2.ik_mesai, v2.ik_izin, v2.ik_belge, v2.ik_belge_tur, v2.ik_personel, v2.ik_ayar cascade;
drop function if exists v2.ik_kisiler(), v2.ik_kvkk_tamam(uuid), v2.ik_personel_ekle(text,text,text,smallint,int,date,numeric,boolean,uuid), v2.ik_personel_cikis(int,date,uuid), v2.ik_mesai_yaz(jsonb,uuid), v2.ik_mesai_karar(int[],text,uuid),
  v2.ik_maliyet_yaz(smallint,date,numeric,numeric,numeric,numeric,uuid), v2.ik_resmi_yil(int,uuid), v2._ik_resmi(int), v2._is_gunu(date), v2._ik_kaza(), v2._ik_iz(), v2._ik_islem(uuid), v2.ik_mesai_girer(int), v2.ik_mi(), v2.secg_mi();

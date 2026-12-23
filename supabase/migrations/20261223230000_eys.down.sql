-- Entegre yönetim sistemini geri alır. Makine, saha dosyası ve bakım kayıtları silinir; 'eys' kovasındaki dosyalar kalır (elle silinir).
drop policy if exists "eys okur" on storage.objects; drop policy if exists "eys yukler" on storage.objects; drop policy if exists "eys siler" on storage.objects;
drop trigger if exists saha_kilit on v2.montaj_isi; drop trigger if exists saha_plan on v2.montaj_isi; drop trigger if exists eski on v2.ik_belge;
drop policy if exists kalite_oku on v2.ik_olay; drop policy if exists kalite_degistir on v2.ik_olay; drop policy if exists herkes_oku on v2.ik_dokuman;
drop table if exists v2.eys_madde, v2.saha_ek, v2.saha_dosya, v2.ik_okuma, v2.ik_belge_eski, v2.ik_zimmet, v2.makine_yetki, v2.makine_dosya, v2.makine_gunluk, v2.makine_ariza, v2.makine_bakim, v2.makine_plan cascade;
delete from v2.ik_olay where tur in ('uygunsuzluk', 'sikayet', 'kontrol', 'tetkik');
alter table v2.ik_olay drop constraint ik_olay_tur_check, drop column karar, drop column makine_id, drop column foto;
alter table v2.ik_olay add constraint ik_olay_tur_check check (tur in ('ramak', 'kaza', 'tehlike', 'cevre'));
drop policy if exists secg_yaz on v2.makine; drop policy if exists secg_ekle on v2.makine; drop trigger if exists iz on v2.makine;
delete from v2.makine where tur in ('olcu', 'el');
alter table v2.makine drop constraint makine_tur_check; alter table v2.makine add constraint makine_tur_check check (tur in ('uretim', 'destek', 'tesis')); alter table v2.makine drop column seri_no;
alter table v2.ik_dokuman drop column rev, drop column herkes;
delete from v2.ik_belge where tur_id in (select id from v2.ik_belge_tur where sutun = 'meslek' and kisa in ('Kaynak', 'Teyit'));
delete from v2.ik_belge_tur where sutun = 'meslek' and kisa in ('Kaynak', 'Teyit');
alter table v2.ik_belge_tur drop column kisa, drop column sutun;
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'v2'::regnamespace and p.proname in ('makine_bakim_bitir', 'makine_ariza_bildir', 'makine_ariza_kapat', 'makine_yetki_oner', 'makine_yetki_karar', 'makine_yetkililer', 'kalite_gorur', 'saha_ekip_ozet', 'eys_sayac', 'saha_ekip', 'saha_yaz', 'saha_gonder', 'saha_karar', 'saha_duzelt', 'saha_risk', 'saha_basla', 'saha_kapat', 'saha_ek_olur', '_sonraki', '_makine_periyodik', '_ik_belge_eski', '_marka', '_saha_kilit', '_saha_plan_degisti', 'makine_yonetir', 'saha_gorur') loop
    execute 'drop function ' || f; end loop; end $$;

-- Dosya deposu ("dosyalar" kovası) yetkileri daraltılır.
-- Eski durum: uygulamaya kayıtlı her kullanıcı (private.is_app_user()) kovadaki HER dosyayı
-- okuyabiliyor, yükleyebiliyor ve SİLEBİLİYORDU. Geri almak için: 20261214180000_dosyalar_kova_yetki.down.sql
--
-- Yeni kurallar
--  1.x klasörleri (v2/ dışındaki her şey: siparis/, belge/, montaj/, gorsel/, urun/ ...)
--    okuma ve yükleme: değişmedi (1.x kullanıcısı).
--    silme: dosyayı yükleyen kişi, admin, ya da 1.x'te o kaydı değiştirme yetkisi olan kişi
--      siparis/                   -> private.can_write('OIMG') (sipariş modülünde yazma)
--      belge/, montaj/            -> private.can_write('ORD')  (sipariş veya montaj modülünde yazma)
--      gorsel/, urun/             -> private.can_write('IMG')  (katalog veya sipariş modülünde yazma)
--  v2/ klasörü: yalnız 2.0 kişileri (v2.kisi) okur ve yükler;
--    silme: 2.0 yöneticisi ya da dosyayı yükleyen 2.0 kişisi.

drop policy if exists "izinli dosya okur"   on storage.objects;
drop policy if exists "izinli dosya yukler" on storage.objects;
drop policy if exists "izinli dosya siler"  on storage.objects;

-- ---- 1.x
create policy "1x dosya okur" on storage.objects for select to authenticated
  using (bucket_id = 'dosyalar' and name not like 'v2/%' and (select private.is_app_user()));

create policy "1x dosya yukler" on storage.objects for insert to authenticated
  with check (bucket_id = 'dosyalar' and name not like 'v2/%' and (select private.is_app_user()));

create policy "1x dosya siler" on storage.objects for delete to authenticated
  using (
    bucket_id = 'dosyalar' and name not like 'v2/%' and (select private.is_app_user())
    and (
      owner_id = (select auth.uid())::text
      or (select private.my_rol()) = 'admin'
      or (split_part(name, '/', 1) = 'siparis' and (select private.can_write('OIMG')))
      or (split_part(name, '/', 1) in ('belge', 'montaj') and (select private.can_write('ORD')))
      or (split_part(name, '/', 1) in ('gorsel', 'urun') and (select private.can_write('IMG')))
    )
  );

-- ---- 2.0
create policy "v2 dosya okur" on storage.objects for select to authenticated
  using (bucket_id = 'dosyalar' and name like 'v2/%' and (select v2.rol()) is not null);

create policy "v2 dosya yukler" on storage.objects for insert to authenticated
  with check (bucket_id = 'dosyalar' and name like 'v2/%' and (select v2.rol()) is not null);

create policy "v2 dosya siler" on storage.objects for delete to authenticated
  using (
    bucket_id = 'dosyalar' and name like 'v2/%'
    and (
      (select v2.rol()) = 'yonetici'
      or (owner_id = (select auth.uid())::text and (select v2.rol()) is not null)
    )
  );

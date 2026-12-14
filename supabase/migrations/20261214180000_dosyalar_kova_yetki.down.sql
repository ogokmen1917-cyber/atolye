-- Geri alma: 14 Aralık 2026 öncesindeki kova politikalarına döner (herkes her dosyayı siler).
drop policy if exists "1x dosya okur"   on storage.objects;
drop policy if exists "1x dosya yukler" on storage.objects;
drop policy if exists "1x dosya siler"  on storage.objects;
drop policy if exists "v2 dosya okur"   on storage.objects;
drop policy if exists "v2 dosya yukler" on storage.objects;
drop policy if exists "v2 dosya siler"  on storage.objects;

create policy "izinli dosya okur" on storage.objects for select to authenticated
  using ((bucket_id = 'dosyalar') and (select private.is_app_user()));
create policy "izinli dosya yukler" on storage.objects for insert to authenticated
  with check ((bucket_id = 'dosyalar') and (select private.is_app_user()));
create policy "izinli dosya siler" on storage.objects for delete to authenticated
  using ((bucket_id = 'dosyalar') and (select private.is_app_user()));

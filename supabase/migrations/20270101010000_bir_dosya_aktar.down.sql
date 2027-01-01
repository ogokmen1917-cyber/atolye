-- Açılan dosya kayıtları kalır (depodaki dosyalara dokunulmaz); yalnız fonksiyon, izin ve indeks geri alınır.
drop policy if exists "v2 eski dosya okur" on storage.objects;
drop function if exists v2.bir_dosya_aktar();
drop index if exists v2.dosya_yol_idx;

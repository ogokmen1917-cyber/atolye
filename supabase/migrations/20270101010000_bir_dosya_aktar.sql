-- 1.x sipariş ekleri ve montaj fotoğrafları 2.0'da görünsün. Dosyalar aynı depoda durur; yalnız kaydı açılır, kopyalanmaz.
-- Tekrar çalıştırılabilir: aynı yol ikinci kez eklenmez, hiçbir şey silinmez.
create index if not exists dosya_yol_idx on v2.dosya (yol);

create or replace function v2.bir_dosya_aktar() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_ek int; v_foto int;
begin
  insert into v2.dosya (siparis_id, tip, yol, at)
  select distinct on (e ->> 'path') s.id, 'diger', e ->> 'path', to_timestamp((e ->> 't')::numeric / 1000)
  from public.app_state a
  cross join lateral jsonb_array_elements(a.data) x
  cross join lateral jsonb_array_elements(case when jsonb_typeof(x -> 'att') = 'array' then x -> 'att' else '[]'::jsonb end) e
  join v2.siparis s on s.no = x ->> 'sipno' and not s.aktarim_disi
  where a.key = 'ORD' and coalesce(e ->> 'path', '') <> '' and (e ->> 't') ~ '^\d+$'
    and not exists (select 1 from v2.dosya d where d.yol = e ->> 'path')
  order by e ->> 'path';
  get diagnostics v_ek = row_count;

  insert into v2.dosya (siparis_id, tip, yol, at)
  select distinct on (f ->> 'path') s.id, 'montaj_foto', f ->> 'path', to_timestamp((f ->> 't')::numeric / 1000)
  from public.app_state a
  cross join lateral jsonb_each(a.data) t(k, v)
  cross join lateral jsonb_array_elements(case when jsonb_typeof(t.v -> 'foto') = 'array' then t.v -> 'foto' else '[]'::jsonb end) f
  join v2.siparis s on s.no = substring(t.k from '#(.+)$') and not s.aktarim_disi
  where a.key = 'MT' and coalesce(f ->> 'path', '') <> '' and (f ->> 't') ~ '^\d+$'
    and not exists (select 1 from v2.dosya d where d.yol = f ->> 'path')
  order by f ->> 'path';
  get diagnostics v_foto = row_count;

  return jsonb_build_object('ek', v_ek, 'montaj_foto', v_foto);
end $$;
revoke all on function v2.bir_dosya_aktar() from public, anon, authenticated;

-- 1.x hesabı olmayan 2.0 kullanıcısı da, kaydı 2.0'da olan eski dosyayı (ve küçük resmini) açabilsin.
create policy "v2 eski dosya okur" on storage.objects for select to authenticated
using (
  bucket_id = 'dosyalar' and name not like 'v2/%' and (select v2.rol()) is not null
  and exists (select 1 from v2.dosya d where d.yol = regexp_replace(objects.name, '\.th\.jpg$', '') or d.yol = objects.name)
);

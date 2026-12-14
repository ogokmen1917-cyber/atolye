-- 20261214190000_anon_kalintilari.sql değişikliğini geri alır.
grant insert, select, update, delete, truncate, references, trigger on table public.push_sub to anon;

alter policy "oku" on v2.fiyat_liste to public;
alter policy "oku" on v2.fiyat_satir to public;
alter policy "not okur" on public.notlar to public;
alter policy "not gunceller" on public.notlar to public;

grant execute on function private.app_state_keep() to public;
grant execute on function private.app_state_history_prune() to public;
grant execute on function private.can_read(text) to public;
grant execute on function private.kanal_erisim(text) to public;

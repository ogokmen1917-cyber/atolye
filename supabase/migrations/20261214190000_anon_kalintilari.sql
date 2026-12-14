-- Anonim (girişsiz) erişim kalıntılarını temizler. Test raporu, güvenlik madde 7.
-- Eski durum:
--   public.push_sub: anon rolüne tüm tablo yetkileri verilmişti (RLS yalnız authenticated
--     için kural tanımladığından anon zaten satır göremiyordu).
--   v2.fiyat_liste "oku", v2.fiyat_satir "oku", public.notlar "not okur" ve "not gunceller"
--     kuralları PUBLIC rolüne tanımlıydı (koşullar girişsiz kullanıcıya zaten satır vermiyordu).
--   private.app_state_keep, app_state_history_prune, can_read, kanal_erisim: PUBLIC'e EXECUTE
--     açıktı (anon'un private şemasına erişimi olmadığından fiilen kullanılamıyordu).
-- Davranış değişmez; yalnızca girişsiz kullanıcıya hiçbir kapı bırakılmaz.
-- Geri alma: 20261214190000_anon_kalintilari.down.sql

revoke all on table public.push_sub from anon;

alter policy "oku" on v2.fiyat_liste to authenticated;
alter policy "oku" on v2.fiyat_satir to authenticated;
alter policy "not okur" on public.notlar to authenticated;
alter policy "not gunceller" on public.notlar to authenticated;

revoke execute on function private.app_state_keep() from public, anon;
revoke execute on function private.app_state_history_prune() from public, anon;
revoke execute on function private.can_read(text) from public, anon;
revoke execute on function private.kanal_erisim(text) from public, anon;
grant execute on function private.app_state_keep() to authenticated, service_role;
grant execute on function private.app_state_history_prune() to authenticated, service_role;
grant execute on function private.can_read(text) to authenticated, service_role;
grant execute on function private.kanal_erisim(text) to authenticated, service_role;

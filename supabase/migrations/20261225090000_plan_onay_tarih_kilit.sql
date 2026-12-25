-- Sevk günü ve montaj randevusu hangi ekrandan yazılırsa yazılsın, üretim sürerken hazır olacağı günden önce olamaz.
create or replace function v2._montaj_hazir_kilit() returns trigger
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare h date; begin
  if (new.randevu is not distinct from old.randevu or new.randevu is null) and (new.sevk_plan is not distinct from old.sevk_plan or new.sevk_plan is null) then return new; end if;
  select sp.hazir_gun into h from siparis sp cross join lateral v2._plan_son_gun(sp.id) x where sp.id = new.siparis_id and sp.hazir_gun is not null and x.acik > 0;
  if h is null then return new; end if;
  if (new.randevu is distinct from old.randevu and new.randevu < h) or (new.sevk_plan is distinct from old.sevk_plan and new.sevk_plan < h) then
    raise exception 'Bu iş % günü hazır olacak; daha erken bir gün seçilemez', to_char(h, 'DD.MM.YYYY');
  end if;
  return new; end $$;
revoke all on function v2._montaj_hazir_kilit() from public, anon, authenticated;
create trigger hazir_kilit before update of randevu, sevk_plan on v2.montaj_isi for each row execute function v2._montaj_hazir_kilit();

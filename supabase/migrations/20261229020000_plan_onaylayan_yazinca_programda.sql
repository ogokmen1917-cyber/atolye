-- Yönetici ya da üretim müdürü taslak (ya da geri çevrilmiş) bir işin ekibini ya da gününü yazınca plan doğrudan
-- programa girer; kendi yazdığını kendine onaya göndermesi gerekmez. Diğer kurallar aynı.
create or replace function v2._plan_durum_koru()
 returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$ begin
  if coalesce(current_setting('v2.plan_izin', true), '') <> '1' then
    new.plan_durum := old.plan_durum; new.plan_not := old.plan_not; new.plan_gonderen_id := old.plan_gonderen_id; new.plan_gonder_at := old.plan_gonder_at;
    new.plan_onaylayan_id := old.plan_onaylayan_id; new.plan_onay_at := old.plan_onay_at;
    if old.plan_durum = 'programda' and new.durum <> 'kapandi' and v2.rol() is not null and v2.rol() not in ('yonetici','uretim_mudur')
       and (new.ekip_id, new.randevu, new.plan_bitis, new.sevk_plan) is distinct from (old.ekip_id, old.randevu, old.plan_bitis, old.sevk_plan) then
      -- Hiç planlanmamış iş (akıştan önce açılmış) ilk yazışta taslak olur; montaj hazır olunca kendisi gönderir.
      if old.ekip_id is null and old.randevu is null and old.sevk_plan is null then new.plan_durum := 'taslak'; return new; end if;
      new.plan_durum := 'onay_bekliyor'; new.plan_not := null; new.plan_gonderen_id := v2.kisi_id(); new.plan_gonder_at := now();
      new.plan_onaylayan_id := null; new.plan_onay_at := null;
    elsif old.plan_durum in ('taslak','geri_cevrildi') and new.durum <> 'kapandi' and v2.rol() in ('yonetici','uretim_mudur')
       and (new.ekip_id, new.randevu, new.plan_bitis, new.sevk_plan) is distinct from (old.ekip_id, old.randevu, old.plan_bitis, old.sevk_plan)
       and (new.randevu is not null or new.sevk_plan is not null) then
      new.plan_durum := 'programda'; new.plan_not := null; new.plan_onaylayan_id := v2.kisi_id(); new.plan_onay_at := now();
    end if;
  end if;
  return new; end $function$;

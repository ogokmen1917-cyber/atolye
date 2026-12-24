-- Sevk ve Montaj Planı onay akışı: montaj planı yazar ve sevke gönderir, sevkiyat onaylar ya da geri çevirir, onaylanan plan programa girer.
-- Var olan kayıtlar "programda" sayılır (sütun bu varsayılanla eklenir, satırlar güncellenmez); yeni montaj işleri "taslak" başlar.
alter table v2.montaj_isi
  add column if not exists plan_durum text not null default 'programda' check (plan_durum in ('taslak','onay_bekliyor','programda','geri_cevrildi')),
  add column if not exists plan_not text,
  add column if not exists plan_gonderen_id int references v2.kisi(id),
  add column if not exists plan_gonder_at timestamptz,
  add column if not exists plan_onaylayan_id int references v2.kisi(id),
  add column if not exists plan_onay_at timestamptz;
alter table v2.montaj_isi alter column plan_durum set default 'taslak';

-- Plan durumu yalnız plan_durum_degis işleviyle değişir. Onaylı planda ekip ya da gün değişirse (sevkiyat ve yönetici dışında) plan yeniden onaya düşer.
create or replace function v2._plan_durum_koru() returns trigger
 language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$ begin
  if coalesce(current_setting('v2.plan_izin', true), '') <> '1' then
    new.plan_durum := old.plan_durum; new.plan_not := old.plan_not; new.plan_gonderen_id := old.plan_gonderen_id; new.plan_gonder_at := old.plan_gonder_at;
    new.plan_onaylayan_id := old.plan_onaylayan_id; new.plan_onay_at := old.plan_onay_at;
    if old.plan_durum = 'programda' and new.durum <> 'kapandi' and v2.rol() is not null and v2.rol() not in ('yonetici','sevkiyat')
       and (new.ekip_id, new.randevu, new.plan_bitis, new.sevk_plan) is distinct from (old.ekip_id, old.randevu, old.plan_bitis, old.sevk_plan) then
      -- Hiç planlanmamış iş (akıştan önce açılmış) ilk yazışta taslak olur; montaj hazır olunca kendisi gönderir.
      if old.ekip_id is null and old.randevu is null and old.sevk_plan is null then new.plan_durum := 'taslak'; return new; end if;
      new.plan_durum := 'onay_bekliyor'; new.plan_not := null; new.plan_gonderen_id := v2.kisi_id(); new.plan_gonder_at := now();
      new.plan_onaylayan_id := null; new.plan_onay_at := null;
    end if;
  end if;
  return new; end $function$;
drop trigger if exists plan_durum_koru on v2.montaj_isi;
create trigger plan_durum_koru before update on v2.montaj_isi for each row execute function v2._plan_durum_koru();

-- p_adim: 'gonder' (montaj, sevkiyat, yönetici) · 'onayla' ve 'geri' (sevkiyat, yönetici; geri çevirirken sebep zorunlu).
create or replace function v2.plan_durum_degis(p_siparis integer, p_adim text, p_not text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare m montaj_isi; r v2.rol_t := v2.rol(); ben int := v2.kisi_id(); yeni text; no_ text; neden text := nullif(trim(coalesce(p_not, '')), '');
begin
  if r is null or r not in ('yonetici','sevkiyat','montaj') then raise exception 'Yetki yok'; end if;
  if p_adim not in ('gonder','onayla','geri') then raise exception 'Adım tanımsız'; end if;
  if p_adim in ('onayla','geri') and r not in ('yonetici','sevkiyat') then raise exception 'Planı yalnız sevkiyat ve yönetici onaylar'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select * into m from montaj_isi where siparis_id = p_siparis for update;
  if not found then raise exception 'Montaj kaydı yok'; end if;
  if m.durum = 'kapandi' then raise exception 'Montaj kapanmış'; end if;
  if p_adim = 'gonder' then
    if m.plan_durum not in ('taslak','geri_cevrildi') then raise exception 'Plan zaten gönderilmiş'; end if;
    if m.ekip_id is null or m.randevu is null then raise exception 'Önce ekibi ve montaj gününü yaz'; end if;
    yeni := 'onay_bekliyor';
  elsif p_adim = 'onayla' then
    if m.plan_durum <> 'onay_bekliyor' then raise exception 'Onay bekleyen plan yok'; end if;
    yeni := 'programda';
  else
    if m.plan_durum <> 'onay_bekliyor' then raise exception 'Onay bekleyen plan yok'; end if;
    if neden is null then raise exception 'Neden geri çevirdiğini yaz'; end if;
    if length(neden) > 300 then raise exception 'Sebep çok uzun'; end if;
    yeni := 'geri_cevrildi';
  end if;
  perform set_config('v2.plan_izin', '1', true);
  update montaj_isi set plan_durum = yeni,
    plan_not = case when p_adim = 'geri' then neden when p_adim = 'gonder' then null else plan_not end,
    plan_gonderen_id = case when p_adim = 'gonder' then ben else plan_gonderen_id end,
    plan_gonder_at = case when p_adim = 'gonder' then now() else plan_gonder_at end,
    plan_onaylayan_id = case when p_adim = 'onayla' then ben when p_adim = 'gonder' then null else plan_onaylayan_id end,
    plan_onay_at = case when p_adim = 'onayla' then now() when p_adim = 'gonder' then null else plan_onay_at end
  where id = m.id;
  perform set_config('v2.plan_izin', '', true);
  select s.no into no_ from siparis s where s.id = p_siparis;
  -- Bildirim: gönderince sevkiyat ve yöneticilere, karar verilince planı gönderene.
  if p_adim = 'gonder' then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select k.id, 'plan', 'Plan onay bekliyor: ' || no_, 'Montaj planı sevke gönderildi.', '/sevk/plan?g=tum&q=' || no_
      from kisi k where k.aktif and k.rol in ('sevkiyat','yonetici') and k.id is distinct from ben;
  elsif m.plan_gonderen_id is not null and m.plan_gonderen_id is distinct from ben then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      values (m.plan_gonderen_id, 'plan', case when p_adim = 'onayla' then 'Plan onaylandı: ' else 'Plan geri çevrildi: ' end || no_, neden, '/sevk/plan?g=tum&q=' || no_);
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, ben, 'plan_durum', p_siparis, jsonb_build_object('adim', p_adim, 'onceki', m.plan_durum, 'yeni', yeni, 'not', neden));
  return jsonb_build_object('ok', true, 'durum', yeni);
end $function$;
revoke all on function v2.plan_durum_degis(integer, text, text, uuid) from public, anon;
grant execute on function v2.plan_durum_degis(integer, text, text, uuid) to authenticated;
revoke all on function v2._plan_durum_koru() from public, anon, authenticated;

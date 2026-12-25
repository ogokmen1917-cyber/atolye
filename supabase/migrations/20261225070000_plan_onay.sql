-- Planı Onayla: üretim planı onaylanınca siparişin "hazır olacağı gün" kilitlenir; Sevkiyat ve Montaj bu günü görür.
alter table v2.siparis add column hazir_gun date, add column plan_onay_at timestamptz,
  add column plan_onay_kisi integer references v2.kisi(id) on delete set null;

-- Siparişin açık üretim adımlarının son plan günü, plansız ve açık adım sayısı.
create or replace function v2._plan_son_gun(p_siparis integer, out son date, out plansiz integer, out acik integer)
language sql stable security definer set search_path to 'v2', 'pg_temp' as $$
  select max(a.plan_gun), (count(*) filter (where a.plan_gun is null))::int, count(*)::int
  from adim a join parca p on p.id = a.parca_id join kalem k on k.id = p.kalem_id
  where k.siparis_id = p_siparis and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde') $$;
revoke all on function v2._plan_son_gun(integer) from public, anon, authenticated;

-- Onaylı planlar: Sevkiyat ve Montaj ekranı buradan okur. kaydi: plan onaydan sonra değişmiş ama yeniden onaylanmamış.
create or replace function v2.plan_onay_liste()
returns table (siparis_id integer, hazir_gun date, gercek_gun date, kaydi boolean, onay_at timestamptz)
language sql stable security definer set search_path to 'v2', 'pg_temp' as $$
  select s.id, s.hazir_gun, x.son, (x.son is distinct from s.hazir_gun or x.plansiz > 0), s.plan_onay_at
  from siparis s cross join lateral v2._plan_son_gun(s.id) x
  where v2.rol() is not null and s.durum = 'onayli' and s.hazir_gun is not null and x.acik > 0 $$;
revoke all on function v2.plan_onay_liste() from public, anon;
grant execute on function v2.plan_onay_liste() to authenticated;

create or replace function v2._plan_bildir(p_roller text[], p_siparis integer, p_baslik text, p_metin text, p_yol text) returns void
language sql security definer set search_path to 'v2', 'pg_temp' as $$
  insert into bildirim (kisi_id, tur, baslik, metin, yol)
  select kk.id, 'bildir', p_baslik, p_metin, p_yol from kisi kk
  where kk.aktif and kk.id is distinct from v2.kisi_id() and (kk.rol::text = any(p_roller)
    or kk.id = (select sorumlu_id from siparis where id = p_siparis and 'sorumlu' = any(p_roller))) $$;
revoke all on function v2._plan_bildir(text[], integer, text, text, text) from public, anon, authenticated;

create or replace function v2.plan_onayla(p_siparisler integer[], p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare sid int; s siparis; x record; n int := 0; gec int := 0; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if coalesce(array_length(p_siparisler, 1), 0) = 0 then raise exception 'Onaylanacak sipariş seçilmedi'; end if;
  foreach sid in array p_siparisler loop
    select * into s from siparis where id = sid for update;
    if not found or s.durum <> 'onayli' then raise exception 'Sipariş üretimde değil'; end if;
    select * into x from v2._plan_son_gun(sid);
    if x.acik = 0 then raise exception '%: üretimde açık adım yok', s.no; end if;
    if x.plansiz > 0 then raise exception '%: planlanmamış % adım var, önce hepsini güne yerleştir', s.no, x.plansiz; end if;
    update siparis set hazir_gun = x.son, plan_onay_at = now(), plan_onay_kisi = v2.kisi_id() where id = sid;
    insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'plan_onay', sid, jsonb_build_object('hazir_gun', x.son, 'onceki', s.hazir_gun));
    n := n + 1;
    if s.termin is not null and x.son > s.termin then
      gec := gec + 1;
      perform v2._plan_bildir(array['sorumlu', 'yonetici'], sid, 'Plan termini aşıyor: ' || s.no,
        'Hazır olacağı gün ' || to_char(x.son, 'DD.MM.YYYY') || ', müşteri termini ' || to_char(s.termin, 'DD.MM.YYYY'), '/siparis/' || sid);
    end if;
  end loop;
  perform v2._plan_bildir(array['sevkiyat', 'montaj'], null, 'Üretim planı onaylandı', n || ' siparişin hazır olacağı gün belli oldu', '/sevk?g=hazirlanan');
  return jsonb_build_object('ok', true, 'adet', n, 'gec', gec); end $$;
revoke all on function v2.plan_onayla(integer[], uuid) from public, anon;
grant execute on function v2.plan_onayla(integer[], uuid) to authenticated;

-- Onaylı plan kaydırıldıysa: neden olmadan yalnız farkı söyler; nedenle yeni günü yazar ve ekiplere bildirir.
-- Plansız adım kaldıysa onay kalkar.
create or replace function v2.plan_onay_kaydir(p_siparis integer, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare s siparis; x record; m montaj_isi; nd text := left(trim(coalesce(p_neden, '')), 200); metin text; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.hazir_gun is null or s.durum <> 'onayli' then return jsonb_build_object('ok', true, 'degisti', false); end if;
  select * into x from v2._plan_son_gun(p_siparis);
  if x.acik = 0 or (x.plansiz = 0 and x.son = s.hazir_gun) then return jsonb_build_object('ok', true, 'degisti', false); end if;
  select * into m from montaj_isi where siparis_id = p_siparis;
  if char_length(nd) < 3 then
    return jsonb_build_object('neden_gerek', true, 'no', s.no, 'eski', s.hazir_gun, 'yeni', case when x.plansiz = 0 then x.son end, 'sevk_plan', m.sevk_plan, 'randevu', m.randevu);
  end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if x.plansiz > 0 then
    update siparis set hazir_gun = null, plan_onay_at = null, plan_onay_kisi = null where id = p_siparis;
    metin := 'Plan onayı kalktı (önceki hazır günü ' || to_char(s.hazir_gun, 'DD.MM') || ') · ' || nd;
  else
    update siparis set hazir_gun = x.son, plan_onay_at = now(), plan_onay_kisi = v2.kisi_id() where id = p_siparis;
    metin := 'Hazır olacağı gün ' || to_char(s.hazir_gun, 'DD.MM') || ' → ' || to_char(x.son, 'DD.MM') || ' oldu · ' || nd
      || case when m.sevk_plan is not null and m.sevk_plan < x.son then ' · sevk planı (' || to_char(m.sevk_plan, 'DD.MM') || ') yenilenmeli' else '' end
      || case when m.randevu is not null and m.randevu < x.son then ' · montaj randevusu (' || to_char(m.randevu, 'DD.MM') || ') yenilenmeli' else '' end;
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'plan_onay_kaydi', p_siparis,
    jsonb_build_object('eski', s.hazir_gun, 'yeni', case when x.plansiz = 0 then x.son end, 'neden', nd));
  perform v2._plan_bildir(array['sevkiyat', 'montaj', 'sorumlu', 'yonetici'], p_siparis, 'Üretim planı değişti: ' || s.no, metin, '/siparis/' || p_siparis);
  return jsonb_build_object('ok', true, 'degisti', true, 'yeni', case when x.plansiz = 0 then x.son end); end $$;
revoke all on function v2.plan_onay_kaydir(integer, text, uuid) from public, anon;
grant execute on function v2.plan_onay_kaydir(integer, text, uuid) to authenticated;

-- Sevk günü ve montaj randevusu, üretim sürerken hazır olacağı günden önceye verilemez.
do $$ declare d text; a text := E'      t := d::date;\n'; begin
  d := pg_get_functiondef('v2.plan_yaz(integer,text,text,uuid)'::regprocedure);
  if position(a in d) = 0 then raise exception 'plan_yaz beklenen metni içermiyor'; end if;
  execute replace(d, a, a || E'      if t is not null and p_alan in (''sevk_plan'', ''randevu'') and exists (select 1 from siparis sp cross join lateral v2._plan_son_gun(sp.id) x where sp.id = p_siparis and sp.hazir_gun is not null and x.acik > 0 and t < sp.hazir_gun)\n        then raise exception ''Bu iş % günü hazır olacak; daha erken bir gün seçilemez'', (select to_char(hazir_gun, ''DD.MM.YYYY'') from siparis where id = p_siparis); end if;\n');
end $$;

-- Montaj ziyareti: ekip sahaya her gidişinde kalem kalem ne taktığını, neyin hasarlı çıktığını, neyin gelmediğini yazar.
-- Hasarlı çıkan üretim kalemi için aynı kalemin altında bedelsiz yedek parça açılır (ek kalem değil; hakedişe ikinci kez girmez).
-- Sipariş tek seferde kapanır: ziyaret yazılmış işte bütün kalemler takılmadan kapanış yapılamaz. Kısmi hakediş yoktur.
alter table v2.parca add column yedek boolean not null default false;

create table v2.montaj_ziyaret (
  id serial primary key,
  siparis_id int not null references v2.siparis(id) on delete cascade,
  ekip_id int references v2.ekip(id),
  gun date not null,
  notu text check (notu is null or length(notu) <= 1000),
  kisi_id int references v2.kisi(id),
  at timestamptz not null default now()
);
create index montaj_ziyaret_siparis_ix on v2.montaj_ziyaret (siparis_id, gun);
create table v2.montaj_ziyaret_kalem (
  ziyaret_id int not null references v2.montaj_ziyaret(id) on delete cascade,
  kalem_id int not null references v2.kalem(id) on delete cascade,
  takilan numeric not null default 0 check (takilan >= 0),
  hasarli numeric not null default 0 check (hasarli >= 0),
  gelmeyen numeric not null default 0 check (gelmeyen >= 0),
  primary key (ziyaret_id, kalem_id),
  check (takilan + hasarli + gelmeyen > 0)
);

-- Kalem bazında toplam: sipariş edilen, takılan, hasarlı, gelmeyen. Hizmet kalemleri montajda sayılmaz.
create view v2.montaj_kalem_durum with (security_invoker = true) as
  select k.siparis_id, k.id as kalem_id, k.miktar, coalesce(sum(z.takilan), 0) as takilan, coalesce(sum(z.hasarli), 0) as hasarli, coalesce(sum(z.gelmeyen), 0) as gelmeyen
  from v2.kalem k left join v2.montaj_ziyaret_kalem z on z.kalem_id = k.id
  where k.tur::text <> 'hizmet' group by k.siparis_id, k.id, k.miktar;

create or replace function v2.montaj_ziyaret_kaydet(p_siparis int, p_gun date, p_not text, p_kalemler jsonb, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare ben int := v2.kisi_id(); zid int; x record; k record; n int; i int; pid int; sonno int; yedek int := 0; sorunlu boolean := false; v_no text; tamam boolean; begin
  if v2.rol() is null or v2.rol()::text not in ('montaj', 'saha', 'yonetici', 'uretim_mudur') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  select no into v_no from siparis where id = p_siparis and durum = 'onayli' for update;
  if not found then raise exception 'Sipariş onaylı değil'; end if;
  if p_gun is null or p_gun > (now() at time zone 'Europe/Istanbul')::date then raise exception 'Ziyaret günü ileri bir tarih olamaz'; end if;
  if p_kalemler is null or jsonb_typeof(p_kalemler) <> 'array' or jsonb_array_length(p_kalemler) = 0 then raise exception 'En az bir kalem yaz'; end if;
  insert into montaj_ziyaret (siparis_id, ekip_id, gun, notu, kisi_id)
    values (p_siparis, (select ekip_id from montaj_isi where siparis_id = p_siparis), p_gun, nullif(trim(coalesce(p_not, '')), ''), ben) returning id into zid;
  for x in select (e->>'kalem')::int as kalem, coalesce((e->>'takilan')::numeric, 0) as takilan, coalesce((e->>'hasarli')::numeric, 0) as hasarli, coalesce((e->>'gelmeyen')::numeric, 0) as gelmeyen from jsonb_array_elements(p_kalemler) e loop
    if x.takilan + x.hasarli + x.gelmeyen = 0 then continue; end if;
    select kl.id, kl.miktar, kl.tur::text as tur, kl.urun_id, u.kod, u.birim::text as birim into k from kalem kl join urun u on u.id = kl.urun_id where kl.id = x.kalem and kl.siparis_id = p_siparis;
    if not found or k.tur = 'hizmet' then raise exception 'Kalem bu siparişte yok'; end if;
    if x.takilan < 0 or x.hasarli < 0 or x.gelmeyen < 0 then raise exception 'Adet eksi olamaz'; end if;
    if x.takilan + coalesce((select sum(takilan) from montaj_ziyaret_kalem where kalem_id = k.id), 0) > k.miktar then raise exception 'Takılan adet sipariş adedini geçiyor: %', k.kod; end if;
    insert into montaj_ziyaret_kalem (ziyaret_id, kalem_id, takilan, hasarli, gelmeyen) values (zid, k.id, x.takilan, x.hasarli, x.gelmeyen);
    if x.hasarli > 0 or x.gelmeyen > 0 then sorunlu := true; end if;
    -- Hasarlı üretim kalemi: aynı kalemin altında yedek parça, kendi rotasıyla yeniden üretime düşer.
    if x.hasarli > 0 and k.tur = 'uretim' and exists (select 1 from urun_rota where urun_id = k.urun_id) then
      if x.hasarli = trunc(x.hasarli) and x.hasarli <= 20 then n := x.hasarli::int; else n := 1; end if;
      select coalesce(max(no), 0) into sonno from parca where kalem_id = k.id;
      for i in 1..n loop
        insert into parca (kalem_id, no, miktar, yedek) values (k.id, sonno + i, case when n = 1 then x.hasarli else 1 end, true) returning id into pid;
        insert into adim (parca_id, sira, bolum_id, plan_dk, tahmini)
          select pid, ro.sira, ro.bolum_id, ro.plan_dk * case when n = 1 then x.hasarli else 1 end, ro.tahmini from urun_rota ro where ro.urun_id = k.urun_id;
        yedek := yedek + 1;
      end loop;
    end if;
  end loop;
  if not exists (select 1 from montaj_ziyaret_kalem where ziyaret_id = zid) then raise exception 'En az bir kalem yaz'; end if;
  tamam := not exists (select 1 from montaj_kalem_durum where siparis_id = p_siparis and takilan < miktar);
  if sorunlu then
    insert into bildirim (kisi_id, tur, baslik, metin, yol)
      select kk.id, 'bildir', 'Montajda hasarlı ya da eksik: ' || v_no, case when yedek > 0 then yedek || ' yedek parça üretime düştü' else 'Ziyaret kaydına bak' end, '/siparis/' || p_siparis
      from kisi kk where kk.aktif and kk.id is distinct from ben and kk.rol::text in ('yonetici', 'uretim_mudur', 'satis');
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, ben, 'montaj_ziyaret', p_siparis, jsonb_build_object('ziyaret', zid, 'yedek', yedek, 'tamam', tamam));
  return jsonb_build_object('ok', true, 'ziyaret', zid, 'yedek', yedek, 'tamam', tamam); end $$;

-- Kapanış: ziyaret yazılmış işte bütün kalemler takılmış olmalı. Ziyaret yazılmamış (eski ya da aktarılmış) işte kural eskisi gibi.
create or replace function v2.montaj_kapat(p_siparis integer, p_teslim_alan text, p_islem uuid) returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
begin
  if v2.rol() is null or v2.rol() not in ('montaj','saha','yonetici') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  perform 1 from siparis where id = p_siparis and durum = 'onayli' for update;
  if not found then raise exception 'Sipariş onaylı değil'; end if;
  if exists (select 1 from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.durum not in ('sevk','teslim')) then raise exception 'Sevk edilmemiş parça var'; end if;
  if exists (select 1 from kalem_ozet where siparis_id = p_siparis and tur = 'hazir' and kalan > 0) then raise exception 'Sevk edilmemiş hazır ürün var'; end if;
  if exists (select 1 from montaj_ziyaret where siparis_id = p_siparis) and exists (select 1 from montaj_kalem_durum where siparis_id = p_siparis and takilan < miktar) then raise exception 'Takılmamış kalem var'; end if;
  if coalesce(trim(p_teslim_alan), '') = '' then raise exception 'Teslim alan adı gerekli'; end if;
  update parca set durum = 'teslim' where kalem_id in (select id from kalem where siparis_id = p_siparis);
  update montaj_isi set durum = 'kapandi', teslim_alan = p_teslim_alan, kapandi_at = now() where siparis_id = p_siparis;
  update siparis set durum = 'kapandi' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'kapanis', p_siparis, jsonb_build_object('teslim_alan', p_teslim_alan));
  return jsonb_build_object('ok', true); end $function$;

do $$ declare t text; begin
  foreach t in array array['montaj_ziyaret', 'montaj_ziyaret_kalem'] loop
    execute format('alter table v2.%I enable row level security', t);
    execute format('revoke all on v2.%I from public, anon, authenticated', t);
    execute format('grant select on v2.%I to authenticated', t);
    execute format('create policy oku on v2.%I for select to authenticated using ((select v2.kisi_id()) is not null)', t);
  end loop; end $$;
revoke all on v2.montaj_kalem_durum from public, anon;
grant select on v2.montaj_kalem_durum to authenticated;
revoke all on function v2.montaj_ziyaret_kaydet(int, date, text, jsonb, uuid) from public, anon;
grant execute on function v2.montaj_ziyaret_kaydet(int, date, text, jsonb, uuid) to authenticated;

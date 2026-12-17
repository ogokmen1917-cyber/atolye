-- Sevkiyat bazında teslim: sevkiyatçı "Teslim Edildi" der, o sevkiyatın parçaları teslime geçer, iş yolda görünmez.
-- Sipariş kapanmaz; montajlı işi montaj ekibi, kargoyu kargo girişi kapatır (kapanışta açık sevkiyatlar da teslim sayılır).
alter table v2.sevk
  add column teslim_at timestamptz,
  add column teslim_alan text,
  add column teslim_not text,
  add column teslim_kisi_id int references v2.kisi(id),
  add column teslim_foto text,
  add constraint sevk_teslim_ck check (teslim_at is null or teslim_alan is not null);
create index sevk_yolda_ix on v2.sevk (at) where teslim_at is null;
create index sevk_teslim_kisi_ix on v2.sevk (teslim_kisi_id);

create or replace function v2.sevk_teslim(p_sevk int, p_teslim_alan text, p_at timestamptz, p_not text, p_foto text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare v sevk; n int;
begin
  if v2.rol() is null or v2.rol() not in ('sevkiyat','yonetici') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if coalesce(btrim(p_teslim_alan), '') = '' then raise exception 'Teslim alanın adı gerekli'; end if;
  select * into v from sevk where id = p_sevk for update;
  if not found then raise exception 'Sevkiyat bulunamadı'; end if;
  if v.teslim_at is not null then raise exception 'Bu sevkiyatın teslimi zaten girilmiş'; end if;
  if p_at is null or p_at < v.at - interval '1 minute' or p_at > now() + interval '10 minutes' then raise exception 'Teslim zamanı sevk çıkışından önce ya da ileri bir tarih olamaz'; end if;
  if p_foto is not null and p_foto !~ ('^v2/dosya/' || v.siparis_id || '/') then raise exception 'Fotoğraf yolu geçersiz'; end if;
  update sevk set teslim_at = p_at, teslim_alan = btrim(p_teslim_alan), teslim_not = nullif(btrim(p_not), ''), teslim_kisi_id = v2.kisi_id(), teslim_foto = p_foto where id = p_sevk;
  update parca set durum = 'teslim' where durum = 'sevk' and id in (select parca_id from sevk_parca where sevk_id = p_sevk);
  get diagnostics n = row_count;
  if p_foto is not null then
    insert into dosya (siparis_id, tip, yol, surum)
      values (v.siparis_id, 'teslim_foto', p_foto, coalesce((select max(surum) from dosya where siparis_id = v.siparis_id and tip = 'teslim_foto'), 0) + 1);
  end if;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri)
    values (p_islem, v2.kisi_id(), 'sevk_teslim', v.siparis_id, jsonb_build_object('sevk', p_sevk, 'teslim_alan', btrim(p_teslim_alan), 'parca', n, 'at', p_at));
  return jsonb_build_object('ok', true, 'parca', n);
end $function$;
revoke all on function v2.sevk_teslim(int, text, timestamptz, text, text, uuid) from public, anon;
grant execute on function v2.sevk_teslim(int, text, timestamptz, text, text, uuid) to authenticated;

-- Montaj ya da kargo ile iş kapanınca teslimi girilmemiş sevkiyatlar da teslim sayılır.
create or replace function v2._sevk_kapanis_teslim() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
begin
  update sevk v set teslim_at = greatest(v.at, now()),
      teslim_alan = coalesce((select m.teslim_alan from montaj_isi m where m.siparis_id = new.id), 'Sipariş kapanışı'),
      teslim_kisi_id = v2.kisi_id()
    where v.siparis_id = new.id and v.teslim_at is null;
  return new;
end $function$;
create trigger sevk_kapanis_teslim after update of durum on v2.siparis for each row
  when (new.durum = 'kapandi' and old.durum is distinct from 'kapandi') execute function v2._sevk_kapanis_teslim();

-- 1.0'daki teslim bilgisini (SH.tes) ve kapanmış işleri sevkiyatlara işler. Tekrar çalıştırılabilir; yeni teslim girer, eskisini bozmaz.
create or replace function v2.bir_teslim_aktar() returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare a int; b int; c int;
begin
  perform set_config('v2.ic', '1', true);
  with sh as (
    select substring(x->>'key' from '#([^#]+)$') as no, v2._ms(x->'dt') as at, nullif(btrim(x->'tes'->>'ad'), '') as alan, v2._ms(x->'tes'->'t') as tt
    from public.app_state s, jsonb_array_elements(s.data) x where s.key = 'SH' and x->'tes' is not null and jsonb_typeof(x->'tes') = 'object')
  update sevk v set teslim_at = greatest(coalesce(sh.tt, v.at), v.at), teslim_alan = coalesce(sh.alan, '1.0 kaydı')
    from sh join siparis s on upper(s.no) = upper(sh.no)
    where v.siparis_id = s.id and abs(extract(epoch from v.at - sh.at)) < 1 and v.teslim_at is null;
  get diagnostics a = row_count;
  update sevk v set teslim_at = greatest(v.at, coalesce(m.kapandi_at, k.kapandi_at, v.at)), teslim_alan = coalesce(m.teslim_alan, 'Sipariş kapanışı')
    from siparis s left join montaj_isi m on m.siparis_id = s.id left join kargo k on k.siparis_id = s.id
    where v.siparis_id = s.id and s.durum in ('kapandi', 'iptal') and v.teslim_at is null;
  get diagnostics b = row_count;
  update parca p set durum = 'teslim' from sevk_parca sp join sevk v on v.id = sp.sevk_id
    where p.id = sp.parca_id and p.durum = 'sevk' and v.teslim_at is not null;
  get diagnostics c = row_count;
  return jsonb_build_object('bir_teslimli', a, 'kapanmis_is', b, 'teslime_gecen_parca', c,
    'yolda', (select count(*) from sevk where teslim_at is null));
end $function$;
revoke all on function v2.bir_teslim_aktar() from public, anon, authenticated;

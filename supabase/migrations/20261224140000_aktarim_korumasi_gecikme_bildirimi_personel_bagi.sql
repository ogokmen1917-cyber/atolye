-- 1) 2.0'da yürüyen iş 1.0 aktarımıyla ezilmez. Montaj ziyareti yazılan sipariş kendiliğinden aktarım dışına çıkar.
alter table v2.siparis add column aktarim_disi boolean not null default false;
comment on column v2.siparis.aktarim_disi is '2.0''da yürüyen iş: 1.0 aktarımı bu siparişin parça, adım, sevk ve montaj kayıtlarına dokunmaz.';

create or replace function v2._ziyaret_aktarim_disi() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ begin update siparis set aktarim_disi = true where id = new.siparis_id and not aktarim_disi; return new; end $$;
revoke all on function v2._ziyaret_aktarim_disi() from public, anon, authenticated;
create trigger aktarim_disi after insert on v2.montaj_ziyaret for each row execute function v2._ziyaret_aktarim_disi();

-- bir_aktar: 1.0 verisi okunduktan hemen sonra aktarım dışı siparişlerin satırları ayıklanır.
do $$ declare d text; isaret text := 'create temp table t_tm on commit drop as select x from public.app_state a, jsonb_array_elements(a.data) x where a.key = ''TM'';'; begin
  d := pg_get_functiondef('v2.bir_aktar'::regproc);
  if position(isaret in d) = 0 then raise exception 'bir_aktar beklenen biçimde değil'; end if;
  if position('aktarim_disi' in d) > 0 then return; end if;
  d := replace(d, isaret, isaret || '
  -- 2.0''da yürüyen işler (montaj ziyareti yazılmış ya da elle işaretlenmiş) 1.0''dan güncellenmez.
  delete from t_ord o using siparis s where upper(s.no) = upper(o.no) and s.aktarim_disi;
  delete from t_item i using siparis s where upper(s.no) = upper(i.no) and s.aktarim_disi;
  delete from t_sh h using siparis s where upper(s.no) = upper(h.no) and s.aktarim_disi;
  delete from t_mt m using siparis s where upper(s.no) = upper(m.no) and s.aktarim_disi;');
  execute d; end $$;

-- 2) Kullanıcı hesabı ile personel kartı bağı. Adı birebir aynı ve tek olanlar kendiliğinden bağlanır.
alter table v2.ik_personel add column kisi_id int unique references v2.kisi(id) on delete set null;
update v2.ik_personel p set kisi_id = k.id from v2.kisi k
  where p.kisi_id is null and upper(btrim(k.ad) collate "tr-TR-x-icu") = upper(btrim(p.ad) collate "tr-TR-x-icu")
    and (select count(*) from v2.kisi k2 where upper(btrim(k2.ad) collate "tr-TR-x-icu") = upper(btrim(p.ad) collate "tr-TR-x-icu")) = 1
    and (select count(*) from v2.ik_personel p2 where upper(btrim(p2.ad) collate "tr-TR-x-icu") = upper(btrim(p.ad) collate "tr-TR-x-icu")) = 1;

-- 3) Geciken iş bildirimi: her sabah, termini dün dolan açık işler için sorumluya ve yöneticilere tek bildirim.
create or replace function v2.bildirim_gecikme() returns int language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $$ declare bugun date := (now() at time zone 'Europe/Istanbul')::date; n int; begin
  with yeni as (
    select s.id, s.no, s.sorumlu_id from siparis s join satis_liste l on l.siparis_id = s.id
    where s.durum = 'onayli' and l.asama <> 'hakedis' and s.termin = bugun - 1),
  alici as (
    select y.sorumlu_id as kisi_id, y.no from yeni y where y.sorumlu_id is not null
    union select k.id, y.no from yeni y cross join kisi k where k.aktif and k.rol::text = 'yonetici'),
  ozet as (select a.kisi_id, count(*) as adet, string_agg(a.no, ', ' order by a.no) as nolar from alici a join kisi k on k.id = a.kisi_id and k.aktif group by a.kisi_id)
  insert into bildirim (kisi_id, tur, baslik, metin, yol)
    select o.kisi_id, 'gecikme', case when o.adet = 1 then 'Termini geçen 1 iş' else 'Termini geçen ' || o.adet || ' iş' end, left(o.nolar, 140), '/satis?gecik=1' from ozet o
    where not exists (select 1 from bildirim b where b.kisi_id = o.kisi_id and b.tur = 'gecikme' and (b.at at time zone 'Europe/Istanbul')::date = bugun);
  get diagnostics n = row_count; return n; end $$;
revoke all on function v2.bildirim_gecikme() from public, anon, authenticated;
select cron.schedule('atolye2-gecikme-bildirimi', '5 5 * * *', $$select v2.bildirim_gecikme()$$);

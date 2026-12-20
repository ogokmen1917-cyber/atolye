-- 1) Sorumlu temsilci: 1.0'dan gelen siparişlerde temsilci "açan" alanına yazılmış, "sorumlu" boş kalmıştı.
--    Satış rolündeki açan kişi, sorumlu boşsa sorumlu olur (yeni kayıtlarda da varsayılan).
create or replace function v2._sorumlu_varsayilan() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
begin
  if new.sorumlu_id is null and new.acan_id is not null and exists (select 1 from kisi k where k.id = new.acan_id and k.rol = 'satis') then
    new.sorumlu_id := new.acan_id;
  end if;
  return new;
end $function$;
create trigger sorumlu_varsayilan before insert on v2.siparis for each row execute function v2._sorumlu_varsayilan();
update v2.siparis s set sorumlu_id = s.acan_id
  where s.sorumlu_id is null and s.acan_id is not null and exists (select 1 from v2.kisi k where k.id = s.acan_id and k.rol = 'satis');

-- 2) 1.0 fiyatları: her siparişin satır fiyatı 1.0'daki gibi bulunur (önce siparişe sabitlenen fiyat OF.p,
--    yoksa sipariş tarihinde geçerli 1.0 fiyat listesi) ve 2.0'da siparişe özel fiyat (kalem_fiyat) olarak yazılır.
--    Var olan kalem_fiyat'a dokunulmaz; tekrar çalıştırılabilir.
create or replace function v2.bir_fiyat_aktar() returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare n int; r jsonb := '{}';
begin
  create temp table t_fo on commit drop as
    select coalesce(nullif(btrim(e->>'sipno'), ''), e->>'ref') as no, e
    from public.app_state a, jsonb_array_elements(a.data) e where a.key = 'ORD' and coalesce(nullif(btrim(e->>'sipno'), ''), e->>'ref') is not null;
  create temp table t_fc on commit drop as select x from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'CAT';
  create temp table t_fl on commit drop as select x from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'FL' and coalesce(x->>'tas', 'false') <> 'true';
  create temp table t_of on commit drop as select k, v from public.app_state a, jsonb_each(a.data) o(k, v) where a.key = 'OF';
  create temp table t_fs on commit drop as
    select o.no, o.e, l.x, l.pos, l.x->>'id' as lid, nullif(btrim(l.x->>'kod'), '') as kod,
      coalesce(nullif(l.x->>'pid', ''), (select c.x->>'id' from t_fc c where l.x->>'kod' is not null and upper(btrim(c.x->>'kod')) = upper(btrim(l.x->>'kod')) limit 1)) as pid,
      null::int as urun_id
    from t_fo o, jsonb_array_elements(coalesce(o.e->'lines', '[]')) with ordinality l(x, pos);
  update t_fs t set urun_id = coalesce(
    (select u.id from urun u where t.kod is not null and upper(u.kod) = upper(t.kod) order by u.id limit 1),
    (select u.id from urun u where t.pid is not null and u.kod = 'K-' || t.pid order by u.id limit 1),
    (select u.id from t_fc c join urun u on u.kod = coalesce(nullif(btrim(c.x->>'kod'), ''), 'K-' || (c.x->>'id')) where c.x->>'id' = t.pid limit 1));
  create temp table t_ff on commit drop as
    select k.id as kalem_id, k.miktar,
      coalesce(
        nullif(o.v->'p'->>f.lid, '')::numeric,
        (select nullif(l.x->'p'->>f.pid, '')::numeric from t_fl l
          where _n(l.x->>'mu') = _n(f.e->>'musteri') and (l.x->>'bas')::numeric <= (f.e->>'dt')::numeric
            and (l.x->>'bit' is null or (f.e->>'dt')::numeric <= (l.x->>'bit')::numeric + 86400000)
            and l.x->'p' ? f.pid
          order by (l.x->>'bas')::numeric desc limit 1)) as fiyat
    from (select f.*, row_number() over (partition by f.no, f.urun_id order by f.pos) as sira from t_fs f where f.urun_id is not null) f
    join siparis s on upper(s.no) = upper(f.no)
    join (select k.*, row_number() over (partition by k.siparis_id, k.urun_id order by k.id) as sira from kalem k) k
      on k.siparis_id = s.id and k.urun_id = f.urun_id and k.sira = f.sira
    left join t_of o on o.k = f.e->>'ino';
  insert into kalem_fiyat (kalem_id, birim_fiyat, tutar)
    select kalem_id, round(fiyat, 2), round(round(fiyat, 2) * miktar, 2) from t_ff
    where fiyat is not null and fiyat >= 0 and not exists (select 1 from kalem_fiyat x where x.kalem_id = t_ff.kalem_id);
  get diagnostics n = row_count; r := r || jsonb_build_object('fiyatlanan_kalem', n);
  r := r || jsonb_build_object('fiyatsiz_kalem', (select count(*) from t_ff where fiyat is null));
  return r;
end $function$;
revoke all on function v2.bir_fiyat_aktar() from public, anon, authenticated;

-- 3) Sipariş tutarı: siparişe özel fiyat yoksa sipariş tarihinde geçerli 2.0 fiyat listesinden hesaplanır.
--    Fiyatı bulunamayan kalem sayısı ayrı sütunda (raporda "Fiyat girilmedi" için). Sütunlar sona eklenir.
create or replace view v2.satis_liste with (security_invoker = true) as
 SELECT s.id AS siparis_id, s.no, s.katalog AS kategori, s.teslim, s.durum, s.termin, s.onay_at, s.bayi_id, b.ad AS bayi, b.il, b.yetkili, b.telefon, m.ad AS musteri,
    sv.durum AS survey_durum, sv.tarih AS survey_tarih, v2.survey_gerekli_mi(s.*) AS survey_gerekli, (mo.id IS NOT NULL) AS onay_kayitli, (mo.belge_yol IS NOT NULL) AS onay_belgeli,
    pc.toplam AS parca_toplam, pc.hazir AS parca_hazir, pc.sevk AS parca_sevk,
    CASE WHEN (pc.toplam > 0) THEN (round(((100.0 * (pc.hazir)::numeric) / (pc.toplam)::numeric)))::integer WHEN (s.durum = 'kapandi'::v2.sip_durum_t) THEN 100 ELSE 0 END AS ilerleme,
    ( SELECT (count(*))::integer AS count FROM v2.sevk x WHERE (x.siparis_id = s.id)) AS sevk_sayisi,
    mj.randevu AS montaj_randevu, e.ad AS montaj_ekip, mj.durum AS montaj_durum,
    ( SELECT (count(*))::integer AS count FROM v2.dosya d WHERE ((d.siparis_id = s.id) AND (d.tip = 'montaj_foto'::text))) AS montaj_foto,
    kg.kargo_no, h.durum AS hakedis_durum, h.tutar AS hakedis_tutar,
    fy.tutar AS tutar,
    CASE WHEN (s.durum = 'iptal'::v2.sip_durum_t) THEN 'iptal'::text
         WHEN (s.durum = 'taslak'::v2.sip_durum_t) THEN CASE WHEN (v2.survey_gerekli_mi(s.*) AND (COALESCE(sv.durum, 'bekliyor'::text) <> ALL (ARRAY['yapildi'::text, 'atlandi'::text]))) THEN 'survey'::text ELSE 'onay'::text END
         WHEN (s.durum = 'kapandi'::v2.sip_durum_t) THEN CASE WHEN (h.durum = 'odendi'::text) THEN 'tamam'::text ELSE 'hakedis'::text END
         WHEN (COALESCE(pc.hazir, 0) < COALESCE(pc.toplam, 0)) THEN 'uretim'::text
         WHEN ((COALESCE(pc.sevk, 0) < COALESCE(pc.toplam, 0)) OR (EXISTS ( SELECT 1 FROM v2.kalem_ozet o WHERE ((o.siparis_id = s.id) AND (o.tur = 'hazir'::v2.tur_t) AND (o.kalan > (0)::numeric))))) THEN 'sevk'::text
         WHEN (s.teslim = ANY (ARRAY['kargo'::v2.teslim_t, 'fabrika'::v2.teslim_t])) THEN 'kargo'::text ELSE 'montaj'::text END AS asama,
    fy.fiyatsiz AS fiyatsiz_kalem
   FROM v2.siparis s JOIN v2.bayi b ON b.id = s.bayi_id
     LEFT JOIN v2.musteri m ON m.id = b.musteri_id LEFT JOIN v2.survey sv ON sv.siparis_id = s.id LEFT JOIN v2.musteri_onay mo ON mo.siparis_id = s.id
     LEFT JOIN v2.montaj_isi mj ON mj.siparis_id = s.id LEFT JOIN v2.ekip e ON e.id = mj.ekip_id LEFT JOIN v2.kargo kg ON kg.siparis_id = s.id
     LEFT JOIN v2.hakedis h ON h.siparis_id = s.id
     LEFT JOIN LATERAL ( SELECT (count(*))::integer AS toplam,
            (count(*) FILTER (WHERE (p.durum = ANY (ARRAY['hazir'::v2.parca_durum_t, 'sevk'::v2.parca_durum_t, 'teslim'::v2.parca_durum_t]))))::integer AS hazir,
            (count(*) FILTER (WHERE (p.durum = ANY (ARRAY['sevk'::v2.parca_durum_t, 'teslim'::v2.parca_durum_t]))))::integer AS sevk
           FROM v2.parca p JOIN v2.kalem k ON k.id = p.kalem_id WHERE k.siparis_id = s.id) pc ON true
     LEFT JOIN LATERAL ( SELECT sum(COALESCE(f.tutar, round(k.miktar * g.birim_fiyat, 2))) AS tutar,
            (count(*) FILTER (WHERE f.kalem_id IS NULL AND g.birim_fiyat IS NULL))::integer AS fiyatsiz
           FROM v2.kalem k LEFT JOIN v2.kalem_fiyat f ON f.kalem_id = k.id
             LEFT JOIN LATERAL v2.gecerli_fiyat(k.urun_id, COALESCE(s.fatura_musteri_id, b.musteri_id), COALESCE(s.siparis_tarihi, (s.onay_at AT TIME ZONE 'Europe/Istanbul')::date, (s.olusturma AT TIME ZONE 'Europe/Istanbul')::date)) g ON f.kalem_id IS NULL
          WHERE k.siparis_id = s.id) fy ON true;

-- v2.bir_aktar düzeltmesi: 1.0'da montajı bitmiş ama yeniden üretime açılmış iş (sevk bekleyen parçası var) kapanmaz;
-- daha önce kapatılmışsa yeniden açılır (sipariş onaylı, montaj bekliyor, aktarımın açtığı boş hakediş geri alınır).
create or replace function v2.bir_aktar() returns jsonb
language plpgsql security definer set search_path = v2, pg_temp as $$
declare r jsonb := '{}'; n int;
begin
  perform set_config('v2.ic', '1', true);

  -- 1.0 verisi
  create temp table t_ord on commit drop as
    select coalesce(nullif(btrim(e->>'sipno'), ''), e->>'ref') as no, e, (e ? 'iptal') as iptal
    from public.app_state a, jsonb_array_elements(a.data) e where a.key = 'ORD' and coalesce(nullif(btrim(e->>'sipno'), ''), e->>'ref') is not null;
  create temp table t_cat on commit drop as select x from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'CAT';
  create temp table t_item on commit drop as
    select x, substring(x->>'o' from '#([^#]+)$') as no, x->>'lid' as lid,
           row_number() over (partition by substring(x->>'o' from '#([^#]+)$'), x->>'lid' order by (x->>'id')::numeric) as pno
    from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'I';
  create temp table t_sh on commit drop as
    select x, substring(x->>'key' from '#([^#]+)$') as no from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'SH';
  create temp table t_mt on commit drop as
    select substring(j.key from '#([^#]+)$') as no, j.value as v from public.app_state a, jsonb_each(a.data) j where a.key = 'MT';
  create temp table t_tm on commit drop as select x from public.app_state a, jsonb_array_elements(a.data) x where a.key = 'TM';

  -- Müşteri
  insert into musteri (ad, garanti_yil)
    select distinct on (_n(o.e->>'musteri')) btrim(o.e->>'musteri'), coalesce(nullif(regexp_replace(o.e->>'gar', '[^0-9]', '', 'g'), '')::int2, 2)
    from t_ord o where btrim(coalesce(o.e->>'musteri', '')) not in ('', '—')
      and not exists (select 1 from musteri m where _n(m.ad) = _n(o.e->>'musteri') or (_n(m.ad) = 'SIEMENS' and _n(o.e->>'musteri') = 'SİEMENS'));
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_musteri', n);

  -- Bayi (yalnız yoksa açılır; var olanın bilgisi 2.0'da düzenlenmiş olabilir, dokunulmaz)
  insert into bayi (ad, il, adres, yetkili, telefon, musteri, musteri_id)
    select distinct on (_n(o.e->>'bayi')) btrim(o.e->>'bayi'), nullif(btrim(o.e->>'il'), ''), nullif(btrim(o.e->>'adres'), ''),
      nullif(nullif(btrim(split_part(o.e->>'yetkili', '·', 1)), ''), '—'), nullif(btrim(split_part(o.e->>'yetkili', '·', 2)), ''),
      nullif(btrim(o.e->>'musteri'), ''),
      (select m.id from musteri m where _n(m.ad) = _n(o.e->>'musteri') or (_n(m.ad) = 'SIEMENS' and _n(o.e->>'musteri') = 'SİEMENS') order by m.id limit 1)
    from t_ord o where btrim(coalesce(o.e->>'bayi', '')) <> '' and not exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>'bayi'))
    order by _n(o.e->>'bayi'), (o.e->>'dt')::numeric desc;
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_bayi', n);

  -- Satırlar ve ürün kartı
  create temp table t_line on commit drop as
    select o.no, l.x, l.pos, l.x->>'id' as lid, nullif(btrim(l.x->>'kod'), '') as kod, l.x->>'pid' as pid, null::int as urun_id, null::int as kalem_id
    from t_ord o, jsonb_array_elements(coalesce(o.e->'lines', '[]')) with ordinality l(x, pos);
  update t_line t set urun_id = coalesce(
    (select u.id from urun u where t.kod is not null and upper(u.kod) = upper(t.kod) order by u.id limit 1),
    (select u.id from urun u where t.pid is not null and u.kod = 'K-' || t.pid order by u.id limit 1));
  insert into urun (kod, ad, katalog, tur, birim)
    select distinct on (c.x->>'id') coalesce(nullif(btrim(c.x->>'kod'), ''), 'K-' || (c.x->>'id')), coalesce(nullif(btrim(c.x->>'ad'), ''), 'Ürün'),
      nullif(c.x->>'cg', ''),
      case when c.x->>'hz' = 'true' or jsonb_array_length(coalesce(c.x->'rt', '[]')) = 0 then 'hizmet' else 'uretim' end::tur_t,
      case when _n(c.x->>'u') in ('TAKIM','SET') then 'takim' when _n(c.x->>'u') = 'M2' then 'm2'
           when _n(c.x->>'u') in ('MTÜL','MTUL','MT','M','METRE') then 'mtul' when _n(c.x->>'u') = 'KM' then 'km'
           when _n(c.x->>'u') = '%' then 'is' else 'adet' end::birim_t
    from t_line t join t_cat c on c.x->>'id' = t.pid
    where t.urun_id is null and not exists (select 1 from urun u where u.kod = coalesce(nullif(btrim(c.x->>'kod'), ''), 'K-' || (c.x->>'id')));
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_urun', n);
  insert into urun_rota (urun_id, sira, bolum_id)
    select u.id, b.i, b.v::int2 from t_cat c join urun u on u.kod = coalesce(nullif(btrim(c.x->>'kod'), ''), 'K-' || (c.x->>'id'))
      cross join lateral jsonb_array_elements_text(coalesce(c.x->'rt', '[]')) with ordinality b(v, i)
    where u.tur = 'uretim' and not exists (select 1 from urun_rota ro where ro.urun_id = u.id)
      and exists (select 1 from t_line t where t.pid = c.x->>'id' and t.urun_id is null);
  update t_line t set urun_id = coalesce(
    (select u.id from urun u where t.kod is not null and upper(u.kod) = upper(t.kod) order by u.id limit 1),
    (select u.id from urun u where t.pid is not null and u.kod = 'K-' || t.pid order by u.id limit 1),
    (select u.id from t_cat c join urun u on u.kod = coalesce(nullif(btrim(c.x->>'kod'), ''), 'K-' || (c.x->>'id')) where c.x->>'id' = t.pid limit 1))
  where urun_id is null;
  select count(*) into n from t_line where urun_id is null; r := r || jsonb_build_object('urunsuz_satir', n);

  -- Yeni sipariş
  insert into siparis (no, bayi_id, katalog, teslim, termin_gun, olusturma, siparis_tarihi, aciklama, acan_id, cizimci_id, durum)
    select o.no, (select b.id from bayi b where _n(b.ad) = _n(o.e->>'bayi') order by b.id limit 1), nullif(o.e->>'kg', ''),
      case o.e->>'tsl' when 'kargo' then 'kargo' when 'teslim' then 'fabrika' when 'fob' then 'fabrika' else 'montajli' end::teslim_t,
      coalesce(nullif(o.e->>'td', '')::numeric::int, 7), coalesce(_ms(o.e->'dt'), now()), _ms(o.e->'dt')::date,
      nullif(btrim(concat_ws(E'\n\n', nullif(btrim(o.e->>'aciklama'), ''), nullif(btrim(o.e->>'nt'), ''))), ''),
      (select k.id from kisi k where _n(k.ad) = _n(o.e->>'temsilci') limit 1),
      (select k.id from kisi k where k.rol = 'cizim' and length(btrim(o.e->>'cizimci')) >= 3 and _n(k.ad) like _n(o.e->>'cizimci') || '%' order by k.id limit 1),
      'taslak'
    from t_ord o where not exists (select 1 from siparis s where upper(s.no) = upper(o.no))
      and exists (select 1 from bayi b where _n(b.ad) = _n(o.e->>'bayi'));
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_siparis', n);

  -- Kalem: aynı üründen n. satır ↔ n. kalem. Eksik olan eklenir.
  create temp table t_esle on commit drop as
    select t.no, t.lid, t.urun_id, s.id as sid, row_number() over (partition by t.no, t.urun_id order by t.pos) as sira,
           greatest(coalesce(nullif(regexp_replace(replace(coalesce(t.x->>'adet', t.x->>'n', '1'), ',', '.'), '[^0-9.]', '', 'g'), '')::numeric, 1), 0.001) as miktar
    from t_line t join siparis s on upper(s.no) = upper(t.no) where t.urun_id is not null;
  insert into kalem (siparis_id, urun_id, tur, birim, miktar)
    select e.sid, e.urun_id, u.tur, u.birim, e.miktar from t_esle e join urun u on u.id = e.urun_id
    where e.sira > (select count(*) from kalem k where k.siparis_id = e.sid and k.urun_id = e.urun_id)
    order by e.sid, e.sira;
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_kalem', n);
  update t_line t set kalem_id = k.id from t_esle e
    join (select k.*, row_number() over (partition by k.siparis_id, k.urun_id order by k.id) as sira from kalem k) k
      on k.siparis_id = e.sid and k.urun_id = e.urun_id and k.sira = e.sira
    where e.no = t.no and e.lid = t.lid;

  -- Parça ve adımlar
  -- 1.0'da aynı siparişte iki satır aynı kimliği alabiliyor; üretim kaydı adı tutan satıra bağlanır.
  -- Onaydaki kural gibi: adet/takım ve en çok 20 ise kayıt adet kadar parçaya bölünür (her biri 1), değilse tek parça.
  create temp table t_p on commit drop as
    select z.x, z.kalem_id, (row_number() over (partition by z.kalem_id order by (z.x->>'id')::numeric, g.i))::int2 as pno,
      case when z.bol then 1 else z.n end as miktar,
      case z.x->>'st' when 'sevk' then 'sevk' when 'hazir' then 'hazir'
        else case when exists (select 1 from jsonb_object_keys(coalesce(z.x->'ts', '{}')) k where k ~ '^[sb][0-9]+$') then 'uretimde' else 'bekliyor' end end::parca_durum_t as durum,
      null::int as parca_id
    from (select i.x, l.kalem_id, n.n, (l.birim in ('adet', 'takim') and n.n = trunc(n.n) and n.n between 1 and 20) as bol
          from t_item i cross join lateral (
            select l.kalem_id, k.birim from t_line l join kalem k on k.id = l.kalem_id where l.no = i.no and l.lid = i.lid
            order by (coalesce(i.x->>'ad', '') like '%' || coalesce(l.x->>'tanim', '')) desc, l.pos limit 1) l
          cross join lateral (select greatest(coalesce(nullif(regexp_replace(replace(coalesce(i.x->>'n', '1'), ',', '.'), '[^0-9.]', '', 'g'), '')::numeric, 1), 0.001) as n) n) z
    cross join lateral generate_series(1, case when z.bol then z.n::int else 1 end) g(i);
  insert into parca (kalem_id, no, miktar, durum)
    select distinct on (p.kalem_id, p.pno) p.kalem_id, p.pno, p.miktar, p.durum from t_p p where not exists (select 1 from parca x where x.kalem_id = p.kalem_id and x.no = p.pno);
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_parca', n);
  update t_p p set parca_id = x.id from parca x where x.kalem_id = p.kalem_id and x.no = p.pno;
  update parca x set durum = p.durum, miktar = p.miktar from t_p p
    where x.id = p.parca_id and (x.durum is distinct from p.durum or x.miktar is distinct from p.miktar) and not (x.durum = 'teslim' and p.durum = 'sevk');
  get diagnostics n = row_count; r := r || jsonb_build_object('guncel_parca', n);

  create temp table t_a on commit drop as
    select p.parca_id, b.i::int2 as sira, b.v::int2 as bolum_id, ts,
      case when ts ? ('s' || b.v) then 'bitti'
           when (p.x->>'b') = b.v and p.x->>'st' = 'uretim' and ts ? ('b' || b.v) then 'calisiyor'
           else 'sirada' end::adim_durum_t as durum,
      case when ts ? ('s' || b.v) or ((p.x->>'b') = b.v and ts ? ('b' || b.v)) then coalesce(_ms(ts->('b' || b.v)), _ms(ts->('e' || b.v))) end as basla,
      _ms(ts->('s' || b.v)) as bitis, _ms(ts->('e' || b.v)) as gecis,
      case when ts ? ('s' || b.v) then p.miktar else 0 end as biten,
      (select ro.plan_dk * p.miktar from kalem k join urun_rota ro on ro.urun_id = k.urun_id and ro.bolum_id = b.v::int2 where k.id = p.kalem_id order by ro.sira limit 1) as plan_dk
    from t_p p cross join lateral (select coalesce(p.x->'ts', '{}') as ts) z
      cross join lateral jsonb_array_elements_text(coalesce(p.x->'rt', '[]')) with ordinality b(v, i)
    where p.parca_id is not null;
  insert into adim (parca_id, sira, bolum_id, durum, basla_at, bitis_at, son_gecis_at, biten, plan_dk)
    select a.parca_id, a.sira, a.bolum_id, a.durum, a.basla, a.bitis, a.gecis, a.biten, a.plan_dk from t_a a
    where not exists (select 1 from adim x where x.parca_id = a.parca_id and x.sira = a.sira);
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_adim', n);
  update adim x set bolum_id = a.bolum_id, durum = a.durum, basla_at = coalesce(a.basla, x.basla_at), bitis_at = coalesce(a.bitis, x.bitis_at),
      son_gecis_at = coalesce(a.gecis, x.son_gecis_at), biten = greatest(a.biten, case when a.durum = 'bitti' then x.biten else 0 end)
    from t_a a where x.parca_id = a.parca_id and x.sira = a.sira
      and (x.durum, x.bolum_id, x.bitis_at, x.basla_at) is distinct from (a.durum, a.bolum_id, coalesce(a.bitis, x.bitis_at), coalesce(a.basla, x.basla_at));
  get diagnostics n = row_count; r := r || jsonb_build_object('guncel_adim', n);

  -- Sipariş durumu: iptal; üretimi başlayan taslak onaylanır.
  update siparis s set durum = 'iptal' from t_ord o where upper(o.no) = upper(s.no) and o.iptal and s.durum <> 'iptal';
  update siparis s set durum = 'onayli', onay_at = coalesce(s.onay_at, x.bas, now()), termin = coalesce(s.termin, (coalesce(x.bas, now()) at time zone 'Europe/Istanbul')::date + s.termin_gun)
    from (select o.no, min(_ms(i.x->'ts'->'uretim')) as bas from t_ord o join t_item i on i.no = o.no where not o.iptal group by o.no) x
    where upper(x.no) = upper(s.no) and s.durum = 'taslak';
  get diagnostics n = row_count; r := r || jsonb_build_object('onaylanan', n);

  -- Sevk
  create temp table t_s on commit drop as
    select h.x, s.id as sid, _ms(h.x->'dt') as at, null::int as sevk_id from t_sh h join siparis s on upper(s.no) = upper(h.no) where _ms(h.x->'dt') is not null;
  update t_s t set sevk_id = (select v.id from sevk v where v.siparis_id = t.sid and abs(extract(epoch from v.at - t.at)) < 1 order by v.id limit 1);
  insert into sevk (siparis_id, at, plaka, sofor, arac, aciklama)
    select t.sid, t.at, nullif(btrim(left(t.x->>'plk', 20)), ''), nullif(btrim(left(t.x->>'sfr', 80)), ''), nullif(btrim(t.x->>'vt'), ''), nullif(btrim(left(t.x->>'not', 500)), '')
    from t_s t where t.sevk_id is null;
  get diagnostics n = row_count; r := r || jsonb_build_object('yeni_sevk', n);
  update t_s t set sevk_id = (select v.id from sevk v where v.siparis_id = t.sid and abs(extract(epoch from v.at - t.at)) < 1 order by v.id limit 1) where sevk_id is null;
  update sevk v set plaka = coalesce(v.plaka, nullif(btrim(left(t.x->>'plk', 20)), '')), sofor = coalesce(v.sofor, nullif(btrim(left(t.x->>'sfr', 80)), '')),
      arac = coalesce(v.arac, nullif(btrim(t.x->>'vt'), '')), aciklama = coalesce(v.aciklama, nullif(btrim(left(t.x->>'not', 500)), ''))
    from t_s t where v.id = t.sevk_id and (v.plaka is null and coalesce(t.x->>'plk', '') <> '' or v.sofor is null and coalesce(t.x->>'sfr', '') <> '' or v.arac is null and coalesce(t.x->>'vt', '') <> '');
  insert into sevk_parca (sevk_id, parca_id)
    select distinct on (p.parca_id) t.sevk_id, p.parca_id from t_p p join t_s t on (t.x->>'id') = (p.x->>'ship') and t.sevk_id is not null
    where p.parca_id is not null and not exists (select 1 from sevk_parca x where x.parca_id = p.parca_id);
  get diagnostics n = row_count; r := r || jsonb_build_object('sevke_baglanan_parca', n);

  -- Montaj
  -- 1.0'da kapanmış işe yeniden üretim açıldıysa (sevk bekleyen parça varsa) iş 2.0'da yeniden açılır.
  create temp table t_ac on commit drop as
    select s.id from siparis s where s.durum = 'kapandi'
      and exists (select 1 from t_item i where upper(i.no) = upper(s.no) and i.x->>'st' <> 'sevk');
  delete from hakedis_kalem where hakedis_id in (select h.id from hakedis h join t_ac t on t.id = h.siparis_id where h.durum = 'hazirlanacak');
  delete from hakedis where siparis_id in (select id from t_ac) and durum = 'hazirlanacak';
  update montaj_isi m set durum = 'bekliyor', kapandi_at = null, teslim_alan = null, randevu = null, sahada_bas = null, sahada_bit = null, plan_bitis = null, sevk_plan = null
    where m.siparis_id in (select id from t_ac);
  update siparis set durum = 'onayli' where id in (select id from t_ac);
  get diagnostics n = row_count; r := r || jsonb_build_object('yeniden_acilan', n);

  insert into montaj_isi (siparis_id)
    select s.id from siparis s where s.durum = 'onayli' and s.teslim = 'montajli' and not exists (select 1 from montaj_isi m where m.siparis_id = s.id)
      and exists (select 1 from t_ord o where upper(o.no) = upper(s.no));
  update montaj_isi m set
      ekip_id = coalesce(m.ekip_id, case when x.v->>'st' <> 'bitti' then (select e.id from t_tm t join ekip e on _n(e.ad) = _n(t.x->>'ad') where (t.x->>'id') = (x.v->>'team') limit 1) end),
      randevu = coalesce(m.randevu, case when x.v->>'st' <> 'bitti' then (_ms(x.v->'plan') at time zone 'Europe/Istanbul')::date end),
      durum = case when m.durum = 'kapandi' then m.durum when x.v->>'st' = 'bitti' then m.durum when x.v->>'st' = 'planlandi' or x.v->>'team' is not null then 'planlandi' else m.durum end
    from siparis s, t_mt x where m.siparis_id = s.id and upper(x.no) = upper(s.no) and m.durum <> 'kapandi';

  -- Montajı 1.0'da biten iş kapanır: parçalar teslim, montaj kapandı, sipariş kapandı (hakediş tetikleyiciyle açılır).
  create temp table t_kapa on commit drop as
    select s.id, coalesce(_ms(x.v->'bitis'), now()) as bitis,
      (select nullif(btrim(h.x->'tes'->>'ad'), '') from t_sh h where upper(h.no) = upper(s.no) and h.x->'tes' is not null order by (h.x->>'dt')::numeric desc limit 1) as alan
    from siparis s join t_mt x on upper(x.no) = upper(s.no) where x.v->>'st' = 'bitti' and s.durum = 'onayli'
      and not exists (select 1 from t_item i where upper(i.no) = upper(s.no) and i.x->>'st' <> 'sevk');
  update parca set durum = 'teslim' where kalem_id in (select k.id from kalem k join t_kapa t on t.id = k.siparis_id);
  update montaj_isi m set durum = 'kapandi', kapandi_at = t.bitis, teslim_alan = coalesce(m.teslim_alan, t.alan),
      sahada_bit = coalesce(m.sahada_bit, (t.bitis at time zone 'Europe/Istanbul')::date)
    from t_kapa t where m.siparis_id = t.id;
  update siparis s set durum = 'kapandi' from t_kapa t where s.id = t.id;
  get diagnostics n = row_count; r := r || jsonb_build_object('kapanan', n);

  -- Hakediş 1.0'da kesildiyse gönderildi.
  update hakedis h set durum = 'gonderildi', gonderildi_at = coalesce(h.gonderildi_at, x.t)
    from (select s.id, max(_ms(hk->'t')) as t from t_ord o join siparis s on upper(s.no) = upper(o.no)
            join public.app_state a on a.key = 'OF' cross join lateral jsonb_array_elements(coalesce(a.data->(o.e->>'ino')->'hk', '[]')) hk
          group by s.id) x
    where h.siparis_id = x.id and h.durum = 'hazirlanacak';
  get diagnostics n = row_count; r := r || jsonb_build_object('hakedisi_gonderilen', n);

  return r || jsonb_build_object('siparis_1x', (select count(*) from t_ord), 'siparis_v2', (select count(*) from siparis));
end $$;

revoke all on function v2.bir_aktar() from public, anon, authenticated;
revoke all on function v2._n(text) from public, anon;
revoke all on function v2._ms(jsonb) from public, anon;

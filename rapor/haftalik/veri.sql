-- Haftalık üretim raporu verisi (salt okuma). Tek JSON döner.
-- Tahmini bitiş: her bölümün son 4 haftadaki günlük hızıyla (biten adım / 20 iş günü), açık adımlar
-- termin sırasına göre kuyruğa dizilir; sipariş, en geç biten bölümündeki günde + kalan her ek bölüm için yarım gün aktarma payıyla biter.
-- İşin bütün açık adımları Üretim Planı'nda bir güne yerleşmişse tahmini bitiş en geç plan günüdür (Haftalık Masa ile aynı).
with
gun as (select (now() at time zone 'Europe/Istanbul')::date as bugun),
acik as (
  select s.id sid, s.no, a.id aid, a.bolum_id, a.durum, a.plan_gun, coalesce(sl.termin, t.ic_termin, '2999-01-01') oncelik, t.uretime_giris
  from v2.adim a join v2.parca p on p.id = a.parca_id join v2.kalem k on k.id = p.kalem_id
  join v2.siparis s on s.id = k.siparis_id join v2.satis_liste sl on sl.siparis_id = s.id
  left join v2.siparis_ic_termin t on t.siparis_id = s.id
  where s.durum = 'onayli' and a.durum <> 'bitti' and p.durum in ('bekliyor', 'uretimde')),
hiz as (
  select b.id bolum_id, b.ad, greatest(count(a.id) filter (where a.bitis_at > now() - interval '28 days') / 20.0, 1) gunluk,
    count(a.id) filter (where a.bitis_at > now() - interval '7 days') son7
  from v2.bolum b left join v2.adim a on a.bolum_id = b.id group by 1, 2),
kuyruk as (
  select x.*, row_number() over (partition by x.bolum_id order by (x.durum = 'calisiyor') desc, x.plan_gun nulls last, x.oncelik, x.uretime_giris nulls last, x.sid, x.aid) sira from acik x),
sip_bolum as (
  select k.sid, k.bolum_id, max(k.sira) son_sira, count(*) adim from kuyruk k group by 1, 2),
tahmin as (
  select sb.sid, max(ceil(sb.son_sira / h.gunluk)) + (count(*) - 1) * 0.5 is_gunu, count(*) bolum_sayisi
  from sip_bolum sb join hiz h using (bolum_id) group by 1),
-- iş günü ekleme (Pzt-Cmt; Pazar tatil)
tarih as (
  select t.sid, (select d::date from generate_series((select bugun from gun) + 1, (select bugun from gun) + 400, interval '1 day') d
     where extract(isodow from d) < 7 offset greatest(ceil(t.is_gunu)::int - 1, 0) limit 1) bitis, t.is_gunu, t.bolum_sayisi
  from tahmin t),
planli as (
  select sid, max(plan_gun) son_plan from acik group by sid having bool_and(plan_gun is not null)),
uretim as (
  select sl.siparis_id, sl.no, sl.bayi, sl.il, sl.kategori, sl.teslim, sl.termin, sl.parca_toplam, sl.parca_hazir, sl.ilerleme,
    case when pl.son_plan is not null then greatest(pl.son_plan, (select bugun from gun)) else tr.bitis end tahmini, tr.bolum_sayisi,
    (select string_agg(ab.ad, ', ' order by ab.ilk_sira) from v2.siparis_acik_bolum ab where ab.siparis_id = sl.siparis_id) bolumler,
    case when sl.termin is null then 'terminsiz' when sl.termin < (select bugun from gun) then 'gecikti'
         when case when pl.son_plan is not null then greatest(pl.son_plan, (select bugun from gun)) else tr.bitis end > sl.termin then 'riskli' else 'yolunda' end risk
  from v2.satis_liste sl left join tarih tr on tr.sid = sl.siparis_id left join planli pl on pl.sid = sl.siparis_id
  where sl.durum = 'onayli' and sl.siparis_id in (select sid from acik)),
sevk_bek as (
  select sl.siparis_id, sl.no, sl.bayi, sl.il, sl.kategori, sl.teslim, sl.termin, sl.parca_toplam, sl.parca_hazir, sl.parca_sevk,
    (select count(*) from v2.parca p join v2.kalem k on k.id = p.kalem_id where k.siparis_id = sl.siparis_id and p.durum = 'hazir') hazir_bekleyen
  from v2.satis_liste sl where sl.durum = 'onayli' and exists (select 1 from v2.parca p join v2.kalem k on k.id = p.kalem_id where k.siparis_id = sl.siparis_id and p.durum = 'hazir')),
yolda as (
  select v.id, v.at, sl.no, sl.bayi, sl.il, sl.teslim, coalesce(v.kargo_firma, v.arac) arac, v.plaka,
    (select bugun from gun) - (v.at at time zone 'Europe/Istanbul')::date gun, (select count(*) from v2.sevk_parca sp where sp.sevk_id = v.id) parca
  from v2.sevk v join v2.satis_liste sl on sl.siparis_id = v.siparis_id where v.teslim_at is null and v.at > '2020-01-01'),
montaj as (
  select m.durum, m.randevu, sl.no, sl.bayi, sl.il, e.ad ekip, sl.asama
  from v2.montaj_isi m join v2.satis_liste sl on sl.siparis_id = m.siparis_id left join v2.ekip e on e.id = m.ekip_id
  where m.durum in ('bekliyor', 'planlandi') and sl.durum = 'onayli')
select jsonb_build_object(
  'bugun', (select bugun from gun),
  'uretim', coalesce((select jsonb_agg(to_jsonb(u) order by u.tahmini nulls last, u.termin nulls last) from uretim u), '[]'),
  'bolum', (select jsonb_agg(jsonb_build_object('ad', h.ad, 'acik', (select count(*) from acik a where a.bolum_id = h.bolum_id),
              'calisiyor', (select count(*) from acik a where a.bolum_id = h.bolum_id and a.durum = 'calisiyor'),
              'gunluk', round(h.gunluk, 1), 'son7', h.son7,
              'gun_is', round((select count(*) from acik a where a.bolum_id = h.bolum_id) / h.gunluk, 1)) order by h.bolum_id)
            from hiz h where h.son7 > 0 or exists (select 1 from acik a where a.bolum_id = h.bolum_id)),
  'son7', jsonb_build_object(
     'biten_adim', (select count(*) from v2.adim where bitis_at > now() - interval '7 days'),
     'giren_siparis', (select count(*) from v2.siparis_ic_termin where uretime_giris > (select bugun from gun) - 7),
     'sevk', (select count(*) from v2.sevk where at > now() - interval '7 days'),
     'sevk_parca', (select count(*) from v2.sevk_parca sp join v2.sevk v on v.id = sp.sevk_id where v.at > now() - interval '7 days'),
     'teslim', (select count(*) from v2.sevk where teslim_at > now() - interval '7 days' and teslim_kisi_id is not null),
     'montaj_kapanan', (select count(*) from v2.montaj_isi where kapandi_at > now() - interval '7 days')),
  'sevk_bekleyen', coalesce((select jsonb_agg(to_jsonb(s) order by s.termin nulls last) from sevk_bek s), '[]'),
  'yolda', coalesce((select jsonb_agg(to_jsonb(y) order by y.gun desc) from yolda y), '[]'),
  'montaj_ozet', jsonb_build_object('bekliyor', (select count(*) from montaj where durum = 'bekliyor'), 'planlandi', (select count(*) from montaj where durum = 'planlandi'),
     'sevkli_bekliyor', (select count(*) from montaj where durum = 'bekliyor' and asama in ('montaj', 'sevk'))),
  'montaj', coalesce((select jsonb_agg(jsonb_build_object('randevu', m.randevu, 'no', m.no, 'bayi', m.bayi, 'il', m.il, 'ekip', m.ekip) order by m.randevu nulls last) from montaj m where m.durum = 'planlandi'), '[]')
) as rapor;

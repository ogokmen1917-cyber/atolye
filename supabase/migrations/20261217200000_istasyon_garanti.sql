-- İstasyon garanti listesi (müşterinin verdiği liste): market ve kurumsal kimlik için istasyon bazında garanti başlangıcı.
-- Tarihi okunamayan satır da saklanır (ham_tarih), başlangıcı boş kalır; satış ekibi düzeltir.
create table v2.istasyon_garanti (
  id serial primary key,
  kapsam text not null check (kapsam in ('market', 'kurumsal')),
  marka text,
  istasyon text not null,
  il text,
  ilce text,
  uhk_kod text,
  baslangic date,
  garanti_yil int2 not null default 5 check (garanti_yil between 1 and 20),
  ham_tarih text,
  kaynak text,
  eklendi_at timestamptz not null default now()
);
create index on v2.istasyon_garanti (uhk_kod);
create index on v2.istasyon_garanti (v2._n(istasyon));

alter table v2.istasyon_garanti enable row level security;
create policy oku on v2.istasyon_garanti for select to authenticated using (true);
revoke all on v2.istasyon_garanti from anon, public;
grant select on v2.istasyon_garanti to authenticated;

create trigger denetim after insert or update or delete on v2.istasyon_garanti for each row execute function v2._denetle();

-- Bitiş ve "garantide mi" hesabı
create view v2.istasyon_garanti_durum with (security_invoker = true) as
  select g.*, (g.baslangic + make_interval(years => g.garanti_yil))::date as bitis,
    case when g.baslangic is null then 'tarih_yok'
         when g.baslangic > current_date then 'ileri_tarih'
         when (g.baslangic + make_interval(years => g.garanti_yil))::date >= current_date then 'garantide'
         else 'bitti' end as durum
  from v2.istasyon_garanti g;
grant select on v2.istasyon_garanti_durum to authenticated;

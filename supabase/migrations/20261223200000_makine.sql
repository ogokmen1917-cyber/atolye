-- Makine ve ekipman envanteri (MAKİNE LİSTESİ, MY-P01-F01). Tezgah = iş yapılan yer; makine = oradaki ekipman.
-- Bir makine en çok bir tezgaha bağlanır; destek (vinç, forklift, kompresör) ve tesis varlıkları tezgahsızdır.
-- Katalog değerleri (ozellik) doğrulanmış kapasite değildir; sahada ölçülen sınırlar saha_limit'e ayrı yazılır.
create table v2.makine (
  id serial primary key,
  aktarim_kodu text unique,                 -- ilk yükleme anahtarı (OR-R15-001…); tekrar yüklemede eşleşme buradan
  envanter_no int,
  demirbas_kodu text,                       -- A-03, Ç-15… (boş olabilir)
  ad text not null,
  marka text,
  model text,
  konum text,                               -- listedeki birim: Alüminyum, Çelikhane, Mobilya, Folyo, Plexi, Depo…
  guc_kw numeric,                           -- listedeki güç sütunu; optik çıkış ya da pres kuvveti değildir
  envanter_aciklama text,
  notlar text[] not null default '{}',
  tur text not null default 'uretim' check (tur in ('uretim', 'destek', 'tesis')),
  islem_kodu text,                          -- press_brake, shearing, metal_laser… (rota adayları buradan)
  islem text,
  malzemeler text[] not null default '{}',
  uygulama text,
  referans_turu text,                       -- manufacturer, dealer, family, conflict… (güven düzeyi)
  teknik_not text,
  ozellik jsonb not null default '[]',      -- [{metric, value, unit}] katalog/satıcı değerleri
  kaynaklar text[] not null default '{}',
  kontrol_listesi text[] not null default '{}',
  saha_durum text not null default 'bekliyor' check (saha_durum in ('bekliyor', 'dogrulandi')),
  saha_limit jsonb not null default '[]',   -- [{islem, malzeme, olcu, deger, birim, tarih, kisi_id}]
  bolum_id smallint references v2.bolum(id),
  tezgah_id int references v2.tezgah(id),
  durum text not null default 'calisiyor' check (durum in ('calisiyor', 'arizali', 'bakimda', 'kullanim_disi')),
  periyodik_son date,                       -- yasal periyodik kontrol (kaldırma, basınçlı kap vb.)
  periyodik_sonraki date,
  olusturma timestamptz not null default now()
);
create index on v2.makine (bolum_id);
create index on v2.makine (tezgah_id);
create index on v2.makine (islem_kodu);
alter table v2.makine enable row level security;
create policy oku on v2.makine for select using (v2.rol() is not null);
create policy yaz on v2.makine for all using (v2.rol() = any (array['yonetici'::v2.rol_t, 'uretim_mudur'::v2.rol_t])) with check (v2.rol() = any (array['yonetici'::v2.rol_t, 'uretim_mudur'::v2.rol_t]));
revoke all on v2.makine from anon;
grant select, insert, update, delete on v2.makine to authenticated;
grant usage on sequence v2.makine_id_seq to authenticated;

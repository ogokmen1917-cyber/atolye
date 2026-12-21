-- Ürün reçetesi (malzeme listesi): şartnameden çıkarılan satırlar. Kontrol edilene kadar "kontrol bekliyor"; üretim ve fiyatı etkilemez.
create table v2.urun_recete (
  id bigint generated always as identity primary key,
  urun_id int not null references v2.urun(id) on delete cascade,
  sira smallint not null,
  malzeme text not null check (length(malzeme) between 1 and 200),
  grup text check (length(grup) <= 80),
  olcu text check (length(olcu) <= 120),
  miktar numeric check (miktar is null or miktar >= 0),
  birim text check (length(birim) <= 20),
  kaynak text check (length(kaynak) <= 300),
  kontrol boolean not null default false,
  olusturma timestamptz not null default now(),
  unique (urun_id, sira)
);
alter table v2.urun_recete enable row level security;
create policy urun_recete_oku on v2.urun_recete for select to authenticated using (true);
revoke all on v2.urun_recete from public, anon;
grant select on v2.urun_recete to authenticated;

-- Sahadaki araçlar: plaka, model ve hangi ekipte olduğu. Ekibi boş araç şirketindir. Plakalar buraya yazılmaz, yalnız canlı veritabanında durur.
create table v2.arac (
  id serial primary key,
  plaka text not null unique check (plaka = upper(plaka) and length(plaka) between 5 and 20),
  model text check (length(model) <= 80),
  ekip_id int references v2.ekip(id) on delete set null,
  aktif boolean not null default true,
  olustu_at timestamptz not null default now()
);
create index arac_ekip on v2.arac (ekip_id);
alter table v2.arac enable row level security;
create policy oku on v2.arac for select to authenticated using ((select v2.rol()) is not null);
create policy yaz on v2.arac for all to authenticated using ((select v2.rol()) in ('yonetici', 'montaj')) with check ((select v2.rol()) in ('yonetici', 'montaj'));
revoke all on v2.arac from anon, public;
grant select, insert, update, delete on v2.arac to authenticated;
grant usage, select on sequence v2.arac_id_seq to authenticated;

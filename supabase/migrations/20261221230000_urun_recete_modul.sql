alter table v2.urun_recete add column modul text check (length(modul) <= 100);
comment on column v2.urun_recete.modul is 'Satır ana ürünün bir alt modülünden geliyorsa modül adı ve adedi (ör. Banko modül 3 ×1)';

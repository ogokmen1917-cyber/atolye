-- Sevk ve montaj planını artık yönetici ve üretim müdürü onaylar (önce: yönetici ve sevkiyat).
-- Onaylı planı bu iki rol dışında biri değiştirirse plan yeniden onaya düşer.
do $$
declare f text; g text;
begin
  f := pg_get_functiondef('v2.plan_durum_degis(integer,text,text,uuid)'::regprocedure);
  if position($a$r not in ('yonetici','sevkiyat','montaj')$a$ in f) = 0 or position($a$r not in ('yonetici','sevkiyat') then raise exception 'Planı yalnız sevkiyat ve yönetici onaylar'$a$ in f) = 0
     or position($a$k.rol in ('sevkiyat','yonetici')$a$ in f) = 0 then raise exception 'plan_durum_degis beklenen metni içermiyor'; end if;
  f := replace(f, $a$r not in ('yonetici','sevkiyat','montaj')$a$, $a$r not in ('yonetici','uretim_mudur','sevkiyat','montaj')$a$);
  f := replace(f, $a$r not in ('yonetici','sevkiyat') then raise exception 'Planı yalnız sevkiyat ve yönetici onaylar'$a$, $a$r not in ('yonetici','uretim_mudur') then raise exception 'Planı yalnız yönetici ve üretim müdürü onaylar'$a$);
  f := replace(f, $a$k.rol in ('sevkiyat','yonetici')$a$, $a$k.rol in ('uretim_mudur','yonetici')$a$);
  f := replace(f, 'Montaj planı sevke gönderildi.', 'Montaj planı onaya gönderildi.');
  execute f;
  g := pg_get_functiondef('v2._plan_durum_koru()'::regprocedure);
  if position($a$v2.rol() not in ('yonetici','sevkiyat')$a$ in g) = 0 then raise exception '_plan_durum_koru beklenen metni içermiyor'; end if;
  execute replace(g, $a$v2.rol() not in ('yonetici','sevkiyat')$a$, $a$v2.rol() not in ('yonetici','uretim_mudur')$a$);
end $$;

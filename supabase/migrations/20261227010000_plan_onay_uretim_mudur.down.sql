do $$
declare f text; g text;
begin
  f := pg_get_functiondef('v2.plan_durum_degis(integer,text,text,uuid)'::regprocedure);
  f := replace(f, $a$r not in ('yonetici','uretim_mudur','sevkiyat','montaj')$a$, $a$r not in ('yonetici','sevkiyat','montaj')$a$);
  f := replace(f, $a$r not in ('yonetici','uretim_mudur') then raise exception 'Planı yalnız yönetici ve üretim müdürü onaylar'$a$, $a$r not in ('yonetici','sevkiyat') then raise exception 'Planı yalnız sevkiyat ve yönetici onaylar'$a$);
  f := replace(f, $a$k.rol in ('uretim_mudur','yonetici')$a$, $a$k.rol in ('sevkiyat','yonetici')$a$);
  f := replace(f, 'Montaj planı onaya gönderildi.', 'Montaj planı sevke gönderildi.');
  execute f;
  g := pg_get_functiondef('v2._plan_durum_koru()'::regprocedure);
  execute replace(g, $a$v2.rol() not in ('yonetici','uretim_mudur')$a$, $a$v2.rol() not in ('yonetici','sevkiyat')$a$);
end $$;

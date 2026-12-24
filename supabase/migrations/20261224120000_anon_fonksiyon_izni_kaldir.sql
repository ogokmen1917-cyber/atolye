-- Girişsiz (anon) rolün v2 şemasında çalıştırma izni kalan fonksiyonlar kapatılır. Şemaya erişimi zaten yok; izin yalnız kalıntıdır.
do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'v2'::regnamespace and has_function_privilege('anon', p.oid, 'execute') loop
    execute 'revoke all on function ' || f || ' from public, anon';
    if (select proname from pg_proc where oid = f) not like '\_%' then execute 'grant execute on function ' || f || ' to authenticated'; end if;
  end loop; end $$;

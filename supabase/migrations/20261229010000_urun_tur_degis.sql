-- Ürün kartında tek tıkla tür değişimi: Üretim / Hazır Ürün / Hizmet.
-- Hizmet ya da hazır ürün yapılınca kartın rotası ve malzeme bağları silinir; siparişlerdeki başlanmamış atölye adımları kalkar.
--  * Hizmet: hiç ilerlememiş parçalar silinir, iz bırakmış olanlar "hazır" olur, üretim kalemleri "hizmet" olur.
--  * Hazır ürün: kalem türü değişmez (sevkleri parça üzerinden); bekleyen parçalar "hazır" olur.
--    Yeni siparişler ürünü hazır ürün olarak alır ve stoktan düşer.
--  * Üretim: yalnız tür değişir; rota kartta yeniden girilir.
create or replace function v2.urun_tur_degis(p_urun int, p_tur text, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare u urun; n_adim int := 0; n_sil int := 0; n_hazir int := 0; begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'uretim_mudur', 'cizim') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if p_tur is null or p_tur not in ('uretim', 'hazir', 'hizmet') then raise exception 'Tür seç'; end if;
  select * into u from urun where id = p_urun for update;
  if not found then raise exception 'Ürün bulunamadı'; end if;
  if u.tur::text = p_tur then return jsonb_build_object('ok', true, 'ayni', true); end if;
  perform set_config('v2.ic', '1', true);
  if p_tur <> 'uretim' then  -- tür koruması rota ya da malzeme bağı varken hizmet/hazır yaptırmaz
    delete from urun_rota where urun_id = p_urun; delete from urun_malzeme where urun_id = p_urun;
  end if;
  update urun set tur = p_tur::tur_t, toplam_sure_dk = case when p_tur = 'uretim' then toplam_sure_dk end where id = p_urun;
  if p_tur <> 'uretim' then
    create temp table _k on commit drop as select k.id from kalem k where k.urun_id = p_urun and k.tur = 'uretim';
    delete from adim a using parca p where p.id = a.parca_id and a.durum = 'sirada' and p.kalem_id in (select id from _k);
    get diagnostics n_adim = row_count;
    if p_tur = 'hizmet' then
      delete from parca p where p.kalem_id in (select id from _k) and p.durum = 'bekliyor'
        and not exists (select 1 from adim a where a.parca_id = p.id)
        and not exists (select 1 from sevk_parca s where s.parca_id = p.id)
        and not exists (select 1 from olay o where o.parca_id = p.id);
      get diagnostics n_sil = row_count;
    end if;
    update parca p set durum = 'hazir' where p.kalem_id in (select id from _k) and p.durum in ('bekliyor', 'uretimde')
      and not exists (select 1 from adim a where a.parca_id = p.id and a.durum <> 'bitti');
    get diagnostics n_hazir = row_count;
    if p_tur = 'hizmet' then update kalem set tur = 'hizmet' where id in (select id from _k); end if;
    drop table _k;
  end if;
  insert into olay (islem_no, kisi_id, tip, veri) values (p_islem, v2.kisi_id(), 'urun_tur',
    jsonb_build_object('urun', u.kod, 'eski', u.tur, 'yeni', p_tur, 'kalkan_adim', n_adim, 'silinen_parca', n_sil, 'hazir_parca', n_hazir));
  return jsonb_build_object('ok', true, 'kalkan_adim', n_adim, 'silinen_parca', n_sil, 'hazir_parca', n_hazir);
end $function$;
revoke all on function v2.urun_tur_degis(int, text, uuid) from public, anon;
grant execute on function v2.urun_tur_degis(int, text, uuid) to authenticated;

-- 1.0 aktarımı: 2.0'da hizmet yapılmış kaleme parça/adım açmaz; hazır ürün yapılmış ürüne bekleyen adım yazmaz, parçasını hazır sayar.
do $$
declare f text; a text[]; i int;
begin
  f := pg_get_functiondef('v2.bir_aktar()'::regprocedure);
  a := array[
    $a$select l.kalem_id, k.birim from t_line l join kalem k on k.id = l.kalem_id where l.no = i.no and l.lid = i.lid$a$,
    $a$select l.kalem_id, k.birim, k.tur as ktur, u.tur as utur from t_line l join kalem k on k.id = l.kalem_id join urun u on u.id = k.urun_id where l.no = i.no and l.lid = i.lid$a$,
    $a$from (select i.x, l.kalem_id, n.n, (l.birim in$a$, $a$from (select i.x, l.kalem_id, l.utur, n.n, (l.birim in$a$,
    $a$) n) z$a$, $a$) n where l.ktur <> 'hizmet') z$a$,
    $a$select z.x, z.kalem_id, (row_number()$a$, $a$select z.x, z.kalem_id, z.utur, (row_number()$a$,
    $a$else case when exists (select 1 from jsonb_object_keys(coalesce(z.x->'ts'$a$, $a$else case when z.utur = 'hazir' then 'hazir' when exists (select 1 from jsonb_object_keys(coalesce(z.x->'ts'$a$,
    $a$where p.parca_id is not null;$a$, $a$where p.parca_id is not null and not (p.utur = 'hazir' and not (ts ? ('s' || b.v)));$a$];
  for i in 1..array_length(a, 1) by 2 loop
    if (length(f) - length(replace(f, a[i], ''))) / length(a[i]) <> 1 then raise exception 'bir_aktar beklenen metni bir kez içermiyor: %', a[i]; end if;
    f := replace(f, a[i], a[i + 1]);
  end loop;
  execute f;
end $$;

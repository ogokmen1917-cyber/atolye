-- Geri alma: fonksiyon eski dört parametreli haline döner, şoför ve not alanları silinir (plaka kalır, önceden vardı).
drop function if exists v2.sevk_olustur(integer, integer[], jsonb, uuid, text, text, text);
create or replace function v2.sevk_olustur(p_siparis integer, p_parcalar integer[], p_hazir jsonb, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare sid int; x int; e record; k kalem; ayr numeric; cik numeric; m numeric; begin
  if v2.rol() is null or v2.rol() not in ('sevkiyat','yonetici') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  perform 1 from siparis where id = p_siparis and durum = 'onayli' for update;
  if not found then raise exception 'Sipariş onaylı değil'; end if;
  if coalesce(array_length(p_parcalar, 1), 0) = 0 and coalesce(p_hazir, '{}') = '{}' then raise exception 'Yüklenecek bir şey seçilmedi'; end if;
  insert into sevk (siparis_id, kisi_id) values (p_siparis, v2.kisi_id()) returning id into sid;
  foreach x in array coalesce(p_parcalar, '{}') loop
    update parca set durum = 'sevk' where id = x and durum = 'hazir' and kalem_id in (select id from kalem where siparis_id = p_siparis);
    if not found then raise exception 'Parça % sevke hazır değil', x; end if;
    insert into sevk_parca values (sid, x);
  end loop;
  for e in select key::int as kid, value::numeric as m from jsonb_each_text(coalesce(p_hazir, '{}')) loop
    select * into k from kalem where id = e.kid and siparis_id = p_siparis and tur = 'hazir';
    if not found then raise exception 'Kalem % bu siparişin hazır kalemi değil', e.kid; end if;
    perform 1 from stok where urun_id = k.urun_id for update;
    select coalesce(sum(miktar) filter (where tip = 'ayir'), 0) - coalesce(sum(miktar) filter (where tip = 'ayir_iptal'), 0), coalesce(sum(miktar) filter (where tip = 'cikis'), 0)
      into ayr, cik from stok_hareket where kalem_id = k.id;
    if e.m <= 0 or e.m > ayr - cik then raise exception 'Kalem % için ayrılmış miktar yetersiz', e.kid; end if;
    update stok set eldeki = eldeki - e.m, ayrilan = ayrilan - e.m where urun_id = k.urun_id;
    insert into stok_hareket (urun_id, tip, miktar, kalem_id, kisi_id) values (k.urun_id, 'cikis', e.m, k.id, v2.kisi_id());
    insert into sevk_kalem values (sid, k.id, e.m);
  end loop;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'sevk', p_siparis, jsonb_build_object('sevk', sid, 'parcalar', to_jsonb(p_parcalar), 'hazir', p_hazir));
  return jsonb_build_object('ok', true, 'sevk', sid); end $function$;
revoke all on function v2.sevk_olustur(integer, integer[], jsonb, uuid) from public, anon;
grant execute on function v2.sevk_olustur(integer, integer[], jsonb, uuid) to authenticated;
alter table v2.sevk drop column if exists sofor, drop column if exists aciklama;

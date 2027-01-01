-- Montajda "Bitti": ziyaret, teslim alan ve tutanak istemeden montajı kapatır, sipariş hakedişe düşer. Montaj ve yönetici yapar.
-- Hazır olup sevki işaretlenmemiş parçalar için sevk kaydı da burada düşer. Üretimde parça ya da stoktan gidecek ürün varsa kapanmaz.
create or replace function v2.montaj_bitti(p_siparis integer, p_islem uuid)
 returns jsonb language plpgsql security definer set search_path to 'v2', 'pg_temp'
as $function$
declare n int; sid int; h int := 0; begin
  if v2.rol() is null or v2.rol() not in ('montaj', 'yonetici') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  perform 1 from siparis where id = p_siparis and durum = 'onayli' and teslim = 'montajli' for update;
  if not found then raise exception 'Sipariş onaylı montaj işi değil'; end if;
  select count(*) into n from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.iptal_at is null and p.durum not in ('hazir', 'sevk', 'teslim');
  if n > 0 then raise exception '% parça hâlâ üretimde görünüyor; önce üretimi ilerlet', n; end if;
  if exists (select 1 from kalem_ozet where siparis_id = p_siparis and tur = 'hazir' and kalan > 0) then raise exception 'Stoktan gönderilecek ürün var; önce Sevkiyat ekranından sevk et'; end if;
  select count(*) into h from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.iptal_at is null and p.durum = 'hazir';
  if h > 0 then
    insert into sevk (siparis_id, kisi_id, aciklama) values (p_siparis, v2.kisi_id(), 'Montaj bitti denince kaydedildi') returning id into sid;
    insert into sevk_parca select sid, p.id from parca p join kalem k on k.id = p.kalem_id where k.siparis_id = p_siparis and p.iptal_at is null and p.durum = 'hazir';
  end if;
  update parca set durum = 'teslim' where iptal_at is null and durum <> 'teslim' and kalem_id in (select id from kalem where siparis_id = p_siparis);
  update montaj_isi set durum = 'kapandi', kapandi_at = now() where siparis_id = p_siparis;
  update siparis set durum = 'kapandi' where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'kapanis', p_siparis, jsonb_build_object('hizli', true, 'sevk', sid, 'sevk_parca', h));
  return jsonb_build_object('ok', true, 'sevk_parca', h);
end $function$;
revoke all on function v2.montaj_bitti(integer, uuid) from public, anon;
grant execute on function v2.montaj_bitti(integer, uuid) to authenticated;

-- Hakediş: gönderildikten sonra düzeltme (satış ve yönetici), ek kalemde liste fiyatı, fiyat listesini ekrana veren işlev.
alter table v2.hakedis add column if not exists duzeltme_at timestamptz, add column if not exists duzelten_id int references v2.kisi(id);
comment on column v2.hakedis.duzeltme_at is 'Hakediş gönderildikten sonra kalemleri en son ne zaman düzeltildi';

do $$
declare d text; e text;
  P text[][] := array[
    ['n_deg int := 0; t numeric; begin', 'n_deg int := 0; t numeric; lid int; mid int; begin'],
    ['if h.durum <> ''hazirlanacak'' then raise exception ''Gönderilmiş hakediş değiştirilemez''; end if;',
     'if h.durum not in (''hazirlanacak'',''gonderildi'') then raise exception ''Ödenmiş hakediş değiştirilemez''; end if;
  select coalesce(sp.fatura_musteri_id, b.musteri_id) into mid from siparis sp join bayi b on b.id = sp.bayi_id where sp.id = h.siparis_id;'],
    ['insert into hakedis_kalem (hakedis_id, urun_id, kaynak, birim, miktar, birim_fiyat, aciklama)',
     'lid := null;
      -- Fiyat yazılmadıysa bugünkü fiyat listesinden alınır.
      if bf is null then select g.liste_id, round(g.birim_fiyat, 2) into lid, bf from v2.gecerli_fiyat(u.id, mid, (now() at time zone ''Europe/Istanbul'')::date) g; end if;
      insert into hakedis_kalem (hakedis_id, urun_id, kaynak, birim, miktar, birim_fiyat, aciklama, fiyat_liste_id)'],
    ['values (p_hakedis, u.id, ''ek'', u.birim, m, bf, nullif(trim(s->>''aciklama''), ''''));',
     'values (p_hakedis, u.id, ''ek'', u.birim, m, bf, nullif(trim(s->>''aciklama''), ''''), lid);'],
    ['update hakedis set tutar = t where id = p_hakedis;',
     'if h.durum = ''gonderildi'' and t <= 0 then raise exception ''Gönderilmiş hakedişin tutarı sıfır olamaz''; end if;
  update hakedis set tutar = t, duzeltme_at = case when h.durum = ''gonderildi'' then now() else duzeltme_at end,
    duzelten_id = case when h.durum = ''gonderildi'' then v2.kisi_id() else duzelten_id end where id = p_hakedis;'],
    ['v2.kisi_id(), ''hakedis_kalem'', h.siparis_id,', 'v2.kisi_id(), case when h.durum = ''gonderildi'' then ''hakedis_duzeltme'' else ''hakedis_kalem'' end, h.siparis_id,']];
begin
  select pg_get_functiondef('v2.hakedis_kalem_kaydet(integer,jsonb,uuid)'::regprocedure) into d;
  for i in 1 .. array_length(P, 1) loop
    if position(P[i][1] in d) = 0 then raise exception 'hakedis_kalem_kaydet: beklenen metin yok (%)', i; end if;
    d := replace(d, P[i][1], P[i][2]);
  end loop;
  execute d;
end $$;

-- Bir hakedişin müşterisi için bugün geçerli liste fiyatları: Kalem Ekle penceresi ve Excel karşılaştırması bunu okur.
create or replace function v2.hakedis_fiyatlar(p_hakedis integer)
 returns table(urun_id integer, birim_fiyat numeric)
 language plpgsql stable security definer set search_path to 'v2', 'pg_temp'
as $function$
declare mid int; gun date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if v2.rol() is null or v2.rol() not in ('yonetici','satis') then raise exception 'Yetki yok'; end if;
  select coalesce(sp.fatura_musteri_id, b.musteri_id) into mid from hakedis h join siparis sp on sp.id = h.siparis_id join bayi b on b.id = sp.bayi_id where h.id = p_hakedis;
  return query
    select distinct on (s.urun_id) s.urun_id, round(s.birim_fiyat, 2) from fiyat_satir s join fiyat_liste l on l.id = s.liste_id
    where l.musteri_id = mid and l.durum in ('yururlukte','kapandi') and l.gecerli_bas <= gun and (l.gecerli_bit is null or gun <= l.gecerli_bit)
    order by s.urun_id, l.gecerli_bas desc;
end $function$;
revoke all on function v2.hakedis_fiyatlar(integer) from public, anon;
grant execute on function v2.hakedis_fiyatlar(integer) to authenticated;

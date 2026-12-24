-- Geri alış: hakedis_kalem_kaydet eski haline döner, işlev ve sütunlar kalkar.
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
  for i in reverse array_length(P, 1) .. 1 loop
    if position(P[i][2] in d) = 0 then raise exception 'hakedis_kalem_kaydet: beklenen metin yok (%)', i; end if;
    d := replace(d, P[i][2], P[i][1]);
  end loop;
  execute d;
end $$;
drop function if exists v2.hakedis_fiyatlar(integer);
alter table v2.hakedis drop column if exists duzeltme_at, drop column if exists duzelten_id;

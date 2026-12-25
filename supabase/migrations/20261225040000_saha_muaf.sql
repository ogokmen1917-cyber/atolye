-- Küçük işte saha formu gerekmez: işi açan (yönetici ya da satış) muaf tutar, sebebi yazar; İK listede görür.
alter table v2.siparis add column if not exists saha_muaf_neden text check (saha_muaf_neden is null or char_length(saha_muaf_neden) between 3 and 200);

create or replace function v2._saha_kilit() returns trigger language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$ begin
  if new.sahada_bas is not null and old.sahada_bas is null and v2.kisi_id() is not null
    and coalesce((select v from ik_ayar where k = 'saha_kilit'), 'acik') <> 'kapali'
    and not exists (select 1 from siparis where id = new.siparis_id and saha_muaf_neden is not null)
    and not exists (select 1 from saha_dosya where siparis_id = new.siparis_id and durum in ('onayli', 'sahada')) then
    raise exception 'Saha formu onaylanmadan ekip sahaya çıkamaz'; end if;
  return new; end $$;

create or replace function v2.siparis_saha_muaf(p_siparis integer, p_neden text, p_islem uuid) returns jsonb
language plpgsql security definer set search_path to 'v2', 'pg_temp' as $$
declare s siparis; n text := nullif(trim(coalesce(p_neden, '')), ''); begin
  if v2.rol() is null or v2.rol() not in ('yonetici', 'satis') then raise exception 'Yetki yok'; end if;
  if v2._tekrar(p_islem) then return jsonb_build_object('tekrar', true); end if;
  if n is not null and char_length(n) < 3 then raise exception 'Muafiyet sebebi yazılmalı'; end if;
  select * into s from siparis where id = p_siparis for update;
  if not found then raise exception 'Sipariş bulunamadı'; end if;
  if s.durum not in ('taslak', 'onayli') then raise exception 'Kapanmış ya da iptal edilmiş siparişte değişmez'; end if;
  update siparis set saha_muaf_neden = left(n, 200) where id = p_siparis;
  insert into olay (islem_no, kisi_id, tip, siparis_id, veri) values (p_islem, v2.kisi_id(), 'saha_muaf', p_siparis, jsonb_build_object('neden', n, 'onceki', s.saha_muaf_neden));
  return jsonb_build_object('ok', true, 'muaf', n is not null); end $$;
revoke all on function v2.siparis_saha_muaf(integer, text, uuid) from public, anon;
grant execute on function v2.siparis_saha_muaf(integer, text, uuid) to authenticated;

-- Menüdeki "saha" sayacı muaf işleri saymaz.
do $$ declare d text; a text; b text; begin
  d := pg_get_functiondef('v2.eys_sayac()'::regprocedure);
  a := $a$and not exists (select 1 from v2.saha_dosya d where d.siparis_id = m.siparis_id and d.durum <> 'taslak')$a$;
  b := a || $a$ and not exists (select 1 from v2.siparis sm where sm.id = m.siparis_id and sm.saha_muaf_neden is not null)$a$;
  if position(a in d) = 0 then raise exception 'eys_sayac beklenen metni içermiyor'; end if;
  execute replace(d, a, b);
end $$;

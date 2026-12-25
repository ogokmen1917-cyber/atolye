drop function if exists v2.ik_maas_yaz(integer, date, numeric, uuid);
-- Ekipsiz saha personeli varsa önce ekip atanmalı.
alter table v2.ik_personel add constraint ik_personel_check1 check (yer <> 'saha' or ekip_id is not null);

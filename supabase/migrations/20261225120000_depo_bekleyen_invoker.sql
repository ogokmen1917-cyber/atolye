-- depo_bekleyen görünümü 20261225080000'de "create or replace" ile yeniden yazılırken security_invoker seçeneğini yitirdi.
-- Diğer bütün v2 görünümleri gibi okuyanın yetkisiyle çalışmalı; yoksa rolü olmayan bir hesap da satırları görür.
alter view v2.depo_bekleyen set (security_invoker = true);

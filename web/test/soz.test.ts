import { test } from "node:test";
import assert from "node:assert/strict";
import { sozOku } from "../src/lib/rapor-soz.ts";

const IL = ["ANKARA", "İSTANBUL", "ADANA/SARIÇAM", "ŞIRNAK"], KAT = ["OPET Kurumsal Kimlik", "OPET Market", "Siemens"];
const oku = (t: string) => sozOku(t, IL, KAT, "2026-12-13");

test("rapor, il ve dönem birlikte okunur", () => {
  const r = oku("bu ay Ankara'da geciken işler");
  assert.equal(r?.yol, "/rapor/termin?il=ANKARA&donem=ay");
  assert.equal(r?.etiket, "Termin Raporu · Ankara · Bu Ay");
  assert.equal(r?.guclu, true);
});
test("parçalı sevk, sevk raporuyla karışmaz", () => {
  assert.equal(oku("parçalı sevk")?.yol, "/rapor/parcali");
  assert.equal(oku("geçen ay sevk edilenler")?.yol, "/rapor/sevk?donem=gecenay");
});
test("ay adı tarih aralığına çevrilir", () => {
  assert.equal(oku("kasım satış")?.yol, "/rapor/satis?bas=2026-11-01&bit=2026-11-30");
  assert.equal(oku("şubat 2025 hakediş")?.yol, "/rapor/hakedis?bas=2025-02-01&bit=2025-02-28");
});
test("müşteri ve Türkçe harfli il tanınır", () => {
  assert.equal(oku("market montaj şırnak")?.yol, "/rapor/montaj?il=%C5%9EIRNAK&kat=OPET+Market");
  assert.equal(oku("siemens kapasite")?.yol, "/rapor/kapasite?kat=Siemens");
  assert.equal(oku("adana üretim")?.yol, "/rapor/uretim?il=ADANA%2FSARI%C3%87AM");
});
test("rapor adı yoksa öneri zayıftır; tanınmayan cümle öneri vermez", () => {
  assert.equal(oku("istanbul")?.guclu, false);
  assert.equal(oku("istanbul")?.yol, "/rapor/satis?il=%C4%B0STANBUL");
  assert.equal(oku("kızılay istasyonu"), null);
  assert.equal(oku("SIP-15826"), null);
});

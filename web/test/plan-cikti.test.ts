// Sevk Planı çıktısının saf hesapları: gruplama, başlık cümlesi, hafta adı ve PDF satır bölme.
import { test } from "node:test";
import assert from "node:assert/strict";
import { aralik, planBelge, planCumle, planGrupla, type PlanSatir } from "../src/lib/plan-ortak.ts";
import { satirla } from "../src/lib/plan-pdf.ts";

const s = (o: Partial<PlanSatir>): PlanSatir => ({ sid: 1, no: "SIP-1", bayi: "A", il: "Ankara", ilce: "", kategori: null, proje: "", aciklama: "", ekip: 1, ekipAd: "Ekip 1", sevk: null, randevu: null, bitis: null, durum: { ton: "gri", ad: "" }, hazir: 4, toplam: 4, sevkEdilen: 0, eksik: null, eksikler: [], ne: "", termin: null, planDurum: "programda", planNot: "", ...o });

test("günü geçen ayrı durur, malzemesi giden hiç görünmez, Pazar haftaya dahildir", () => {
  const L = [s({ sid: 1, sevk: "2026-12-30" }), s({ sid: 2, sevk: "2027-01-03" }), s({ sid: 3, sevk: "2027-01-05" }), s({ sid: 4, sevk: "2027-01-02", sevkEdilen: 4 }), s({ sid: 5 }), s({ sid: 6, hazir: 1, eksik: { yer: "x", adet: 3 } })];
  const r = planGrupla(L, { bugun: "2027-01-02", bas: "2026-12-28", son: "2027-01-03" });
  assert.deepEqual(r.gruplar.map((g) => [g.k, g.L.map((x) => x.sid)]), [["gec", [1]], ["2027-01-03", [2]]]);
  assert.deepEqual(r.gunsuz.map((x) => x.sid), [5, 6]);
  assert.deepEqual(r.gitti.map((x) => x.sid), [4]);
  assert.equal(planCumle(r.gruplar, "Bu hafta"), "Bu hafta 1 iş, 1 ekip çıkıyor. 1 işin günü geçti, gitmedi.");
  const sonra = planGrupla(L, { bugun: "2027-01-02", bas: "2027-01-04", son: "2027-01-10", gecen: false });
  assert.deepEqual(sonra.gruplar.map((g) => g.k), ["2027-01-05"]);
});
test("cümle: eksik ve ekipsiz iş söylenir, boş hafta söylenir", () => {
  const { gruplar } = planGrupla([s({ sevk: "2027-01-05", eksik: { yer: "", adet: 2 }, hazir: 2 }), s({ sid: 2, sevk: "2027-01-06", ekip: null, ekipAd: "" })], { bugun: "2027-01-04" });
  assert.equal(planCumle(gruplar, "Bu hafta"), "Bu hafta 2 iş, 1 ekip çıkıyor. Birinin parçası eksik. 1 işin ekibi yok.");
  assert.equal(planCumle([], "Gelecek hafta"), "Gelecek hafta çıkacak iş yok.");
  const b = planBelge(gruplar, { donem: "x", cumle: "", ekip: null, dosya: "d" });
  assert.deepEqual(b.gruplar.map((g) => [g.baslik, g.alt, g.satirlar[0].hazir, g.satirlar[0].uyari]), [["Salı", "5 Ocak", "2 parça eksik", true], ["Çarşamba", "6 Ocak", "Tamam", false]]);
});
test("hafta adı ay değişince iki ayı da yazar", () => {
  assert.equal(aralik("2027-01-04", "2027-01-09"), "4 – 9 Ocak");
  assert.equal(aralik("2026-12-28", "2027-01-03"), "28 Aralık – 3 Ocak");
});
test("PDF satırı sütuna sığar, fazlası üç noktayla kesilir", () => {
  const olc = (t: string) => t.length;
  assert.deepEqual(satirla("bir iki üç dört", 7, olc), ["bir iki", "üç dört"]);
  assert.deepEqual(satirla("abcdefghij", 4, olc), ["abcd", "efgh", "ij"]);
  assert.deepEqual(satirla("aaaa bbbb cccc", 5, olc, 2), ["aaaa", "bbbb…"]);
  assert.deepEqual(satirla("", 5, olc), []);
});

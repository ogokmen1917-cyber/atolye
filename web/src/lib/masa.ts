// Haftalık Üretim Masası: tahmini bitiş ve risk hesabı (saf; veritabanına dokunmaz).
// Bir siparişin bütün açık adımları plana yerleşmişse tahmini bitiş en geç plan günüdür.
// Değilse her bölümün kuyruğu (tezgâhtakiler, planlı günü yakın olanlar, sonra termin sırası) bölümün
// günlük hızıyla (son 4 hafta) eritilir; sipariş en geç bittiği bölümde biter, her ek bölüm için yarım gün aktarma payı eklenir.

export type MasaKart = { kalem_id: number; bolum_id: number; sira: number; plan_gun: string | null; siparis_id: number; termin: string | null; adet: number; calisiyor: boolean; tur?: string };
export type Risk = "gecikti" | "riskli" | "yolunda" | "terminsiz";
export type Tahmin = { tahmini: string; planli: boolean; bolumler: number[]; risk: Risk };

/** Pazar tatil: gun'den sonraki n'inci iş günü (n=0 → gun'ün kendisi; gun Pazar ise Pazartesi). */
export function isGunuEkle(gun: string, n: number): string {
  const d = new Date(gun + "T00:00:00Z");
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  let kalan = Math.max(0, Math.ceil(n));
  while (kalan > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() !== 0) kalan--; }
  return d.toISOString().slice(0, 10);
}

export function tahminEt(kartlar: MasaKart[], hiz: Map<number, number>, bugun: string): Map<number, Tahmin> {
  // Stok işleri de bölüm kuyruğunda yer kaplar; sipariş listeleri bunları ayrıca eler.
  const K = kartlar;
  // Bölüm kuyrukları: kart adedi kadar sıra kaplar.
  const kuyruk = new Map<number, MasaKart[]>();
  for (const k of K) kuyruk.set(k.bolum_id, [...(kuyruk.get(k.bolum_id) ?? []), k]);
  const son = new Map<number, Map<number, number>>(); // siparis → bölüm → kuyruktaki son konum
  for (const [bid, L] of kuyruk) {
    L.sort((a, b) => Number(b.calisiyor) - Number(a.calisiyor) || (a.plan_gun ?? "9999").localeCompare(b.plan_gun ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id || a.sira - b.sira);
    let konum = 0;
    for (const k of L) {
      konum += k.adet;
      const m = son.get(k.siparis_id) ?? new Map<number, number>();
      m.set(bid, Math.max(m.get(bid) ?? 0, konum));
      son.set(k.siparis_id, m);
    }
  }
  const sonuc = new Map<number, Tahmin>();
  const bySip = new Map<number, MasaKart[]>();
  for (const k of K) bySip.set(k.siparis_id, [...(bySip.get(k.siparis_id) ?? []), k]);
  for (const [sid, L] of bySip) {
    const bolumler = [...new Set(L.sort((a, b) => a.sira - b.sira).map((k) => k.bolum_id))];
    const planli = L.every((k) => k.plan_gun);
    let tahmini: string;
    if (planli) tahmini = L.reduce((m, k) => (k.plan_gun! > m ? k.plan_gun! : m), L[0].plan_gun!);
    else {
      const m = son.get(sid)!;
      const gun = Math.max(...[...m].map(([bid, pos]) => Math.ceil(pos / Math.max(1, hiz.get(bid) ?? 1)))) + (m.size - 1) * 0.5;
      tahmini = isGunuEkle(bugun, gun);
    }
    if (tahmini < bugun) tahmini = bugun;
    const termin = L[0].termin;
    const risk: Risk = !termin ? "terminsiz" : termin < bugun ? "gecikti" : tahmini > termin ? "riskli" : "yolunda";
    sonuc.set(sid, { tahmini, planli, bolumler, risk });
  }
  return sonuc;
}

/** İki tarih arasındaki gün farkı (b - a). */
export const gunFarki = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);

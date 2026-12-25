// Plan Tahtası'nın saf hesapları (tarayıcı ve testler kullanır, veritabanına dokunmaz).

export type TKart = { kalem_id: number; bolum_id: number; sira: number; plan_gun: string | null; siparis_id: number; adet: number };
export type Tasi = { kalem: number; bolum: number; sira: number; kaynak: string | null; hedef: string | null; adet: number };

const gunEkle = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const pazarMi = (d: string) => new Date(d + "T12:00:00Z").getUTCDay() === 0;

/** n iş günü ileri (n<0 ise geri) gider; Pazar sayılmaz ve üzerine düşülmez. */
export function isGunuKaydir(d: string, n: number): string {
  let g = d;
  const adim = n < 0 ? -1 : 1;
  for (let i = 0; i < Math.abs(n); ) { g = gunEkle(g, adim); if (!pazarMi(g)) i++; }
  while (pazarMi(g)) g = gunEkle(g, adim || 1);
  return g;
}

/** Bölüm × gün yükü (parça): "bolum|gun" → adet. */
export function yukHesapla(K: TKart[]): Map<string, number> {
  const y = new Map<string, number>();
  for (const k of K) if (k.plan_gun) { const a = `${k.bolum_id}|${k.plan_gun}`; y.set(a, (y.get(a) ?? 0) + k.adet); }
  return y;
}

/**
 * Bekleyen bir siparişin planlanmamış parçalarını `basla` gününden itibaren yerleştirir.
 * Her kalem rotasını sıra numarasıyla izler: bir adım, önceki adımın son gününden önce başlamaz.
 * Bölümün o günkü boş kapasitesi (o günün kapasitesi − mevcut yük) kadar parça girer, artanı ertesi iş gününe geçer.
 * 120 iş günü içinde yer bulunamazsa kalan parçalar son bakılan güne yazılır (aşırı yük olarak görünür).
 */
export function yerlestir(K: TKart[], sid: number, basla: string, gunluk: (b: number, gun: string) => number): Tasi[] {
  const yuk = yukHesapla(K);
  const bekleyen = K.filter((k) => k.siparis_id === sid && !k.plan_gun).sort((a, b) => a.kalem_id - b.kalem_id || a.sira - b.sira);
  const imlec = new Map<number, string>();
  const ilk = pazarMi(basla) ? isGunuKaydir(basla, 1) : basla;
  const L: Tasi[] = [];
  for (const k of bekleyen) {
    let d = imlec.get(k.kalem_id) ?? ilk, kalan = k.adet, tur = 0;
    while (kalan > 0) {
      const a = `${k.bolum_id}|${d}`, dolu = yuk.get(a) ?? 0;
      const bos = tur >= 120 ? kalan : Math.max(0, gunluk(k.bolum_id, d) - dolu);
      if (bos > 0) {
        const n = Math.min(bos, kalan);
        L.push({ kalem: k.kalem_id, bolum: k.bolum_id, sira: k.sira, kaynak: null, hedef: d, adet: n });
        yuk.set(a, dolu + n); kalan -= n;
        if (kalan === 0) break;
      }
      d = isGunuKaydir(d, 1); tur++;
    }
    imlec.set(k.kalem_id, d);
  }
  // Aynı hedefe giden parçaları birleştir.
  const B = new Map<string, Tasi>();
  for (const t of L) { const a = `${t.kalem}|${t.bolum}|${t.sira}|${t.hedef}`; const v = B.get(a); if (v) v.adet += t.adet; else B.set(a, { ...t }); }
  return [...B.values()];
}

/** Çubuğu kaydır: verilen kartların hepsi n iş günü taşınır (n=0 → hiçbir şey; hedef null → havuza). */
export function cubukTasi(K: TKart[], n: number | null): Tasi[] {
  return K.filter((k) => k.plan_gun).map((k) => ({ kalem: k.kalem_id, bolum: k.bolum_id, sira: k.sira, kaynak: k.plan_gun, hedef: n === null ? null : isGunuKaydir(k.plan_gun!, n), adet: k.adet }))
    .filter((t) => t.hedef !== t.kaynak);
}

/** Çubukları satırda üst üste binmeyecek şeritlere dağıtır. Girdi [başlangıç, bitiş] sütun aralıkları; çıktı şerit numaraları. */
export function seritle(A: [number, number][]): number[] {
  const son: number[] = [];
  return A.map(([s, e]) => {
    let i = son.findIndex((x) => x < s);
    if (i < 0) { i = son.length; son.push(e); } else son[i] = e;
    return i;
  });
}

/** Onaylı planı kaymış sipariş: eski ve yeni hazır günü, etkilenen sevk planı ve montaj randevusu. */
export type PlanKaydi = { id: number; no: string; eski: string; yeni: string | null; sevk_plan: string | null; randevu: string | null };

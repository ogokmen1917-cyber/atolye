// Sevk ve Montaj Planı: tarayıcı ve sunucunun ortak kullandığı tipler ve saf yardımcılar (veritabanına dokunmaz).

export type PlanSatir = {
  sid: number; no: string; bayi: string; il: string; ilce: string; kategori: string | null;
  proje: string; aciklama: string; ekip: number | null; ekipAd: string;
  sevk: string | null; randevu: string | null; bitis: string | null;
  durum: { ton: string; ad: string }; hazir: number; toplam: number; sevkEdilen: number;
  /** Atölyede bekleyen parça: nerede ve kaç tane (sevk günü verilmişse "öne alındı" diye gösterilir). */
  eksik: { yer: string; adet: number } | null;
  termin: string | null;
  /** Plan onay durumu. "yok": sevk ya da montaj günü yazılmamış (ekip seçilmiş olsa bile plan sayılmaz). */
  planDurum: PlanDurum; planNot: string;
};
export type PlanDurum = "yok" | "taslak" | "onay_bekliyor" | "programda" | "geri_cevrildi";
export const PLAN_DURUM: Record<PlanDurum, { ad: string; renk: string }> = {
  yok: { ad: "Planlanmadı", renk: "bg-muted text-muted-foreground" }, taslak: { ad: "Taslak", renk: "bg-muted text-muted-foreground" },
  onay_bekliyor: { ad: "Onay Bekliyor", renk: "bg-warn-soft text-warn" }, programda: { ad: "Programda", renk: "bg-done-soft text-done" },
  geri_cevrildi: { ad: "Geri Çevrildi", renk: "bg-late-soft text-late" },
};
export type Ekip = { id: number; ad: string };
export type PlanVeri = { satirlar: PlanSatir[]; ekipler: Ekip[]; projeler: string[] };

/** Pazartesi başlangıçlı hafta: [pazartesi, pazar] (YYYY-AA-GG). */
export function hafta(gun: string, kayma = 0): [string, string] {
  const d = new Date(gun + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + kayma * 7);
  const p = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 6);
  return [p, d.toISOString().slice(0, 10)];
}

/** Yapıştırılan Excel satırları. Sütun sırası ekibin tablosudur: No, Bayi, İl/İlçe, Proje Türü, Durum, Açıklama, Ekip, Sevk Tarihi, Montaj Başlama. */
export type Yapisan = { satir: number; no: string; proje: string; aciklama: string; ekip: string; sevk: string | null; randevu: string | null; hata?: string };
/** "15.12.2026", "15.12.26", "15/12/2026" ya da "2026-12-15" → "2026-12-15". Boş → null; okunamazsa undefined. */
export function tarihOku(t: string): string | null | undefined {
  const s = t.trim();
  if (!s) return null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  let y: number, a: number, g: number;
  if (m) { y = +m[1]; a = +m[2]; g = +m[3]; }
  else {
    m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/.exec(s);
    if (!m) return undefined;
    g = +m[1]; a = +m[2]; y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  }
  const d = new Date(Date.UTC(y, a - 1, g));
  if (d.getUTCFullYear() !== y || d.getUTCMonth() !== a - 1 || d.getUTCDate() !== g) return undefined;
  return d.toISOString().slice(0, 10);
}
export function yapistirOku(metin: string): Yapisan[] {
  const out: Yapisan[] = [];
  metin.split(/\r?\n/).forEach((ham, i) => {
    if (!ham.trim()) return;
    const h = ham.split("\t").map((x) => x.trim());
    // Sipariş no Latin harflidir: "sip" Türkçe kuralla "SİP" olmasın diye İngilizce büyütülür.
    const no = (h[0] ?? "").toUpperCase().replace(/\s+/g, "");
    // Başlık satırı ("No", "SIPNO", "Sip No") atlanır.
    if (!/\d/.test(no)) return;
    const sevk = tarihOku(h[7] ?? ""), randevu = tarihOku(h[8] ?? "");
    out.push({
      satir: i + 1, no, proje: h[3] ?? "", aciklama: h[5] ?? "", ekip: h[6] ?? "",
      sevk: sevk ?? null, randevu: randevu ?? null,
      hata: sevk === undefined ? `Sevk tarihi okunamadı: "${h[7]}"` : randevu === undefined ? `Montaj tarihi okunamadı: "${h[8]}"` : undefined,
    });
  });
  return out;
}

const RENK = ["#2F3A45", "#8C6BD8", "#1F8A5B", "#C2701A", "#C23B6B", "#2B8C9A", "#6B7A1F", "#7A4B2B"];
/** Ekibe sabit renk: aynı ekip her ekranda aynı renkte görünür. */
export const ekipRengi = (id: number) => RENK[(Math.abs(id) - 1) % RENK.length];

// Sevk ve Montaj Planı: tarayıcı ve sunucunun ortak kullandığı tipler ve saf yardımcılar (veritabanına dokunmaz).

export type PlanSatir = {
  sid: number; no: string; bayi: string; il: string; ilce: string; kategori: string | null;
  proje: string; aciklama: string; ekip: number | null; ekipAd: string;
  sevk: string | null; randevu: string | null; bitis: string | null;
  durum: { ton: string; ad: string }; hazir: number; toplam: number; sevkEdilen: number;
  /** Atölyede bekleyen parça: nerede ve kaç tane (sevk günü verilmişse "öne alındı" diye gösterilir). */
  eksik: { yer: string; adet: number } | null;
  /** Hazır olmayan ürünler: kaç tane, hangi bölümde. */
  eksikler: { ad: string; adet: number; yer: string }[];
  /** "Ne gidiyor": kategori, sonra açıklama ya da ürünlerin kısa adları. */
  ne: string;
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
export type PlanVeri = { satirlar: PlanSatir[]; ekipler: Ekip[] };

/** Pazartesi başlangıçlı hafta: [pazartesi, pazar] (YYYY-AA-GG). */
export function hafta(gun: string, kayma = 0): [string, string] {
  const d = new Date(gun + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + kayma * 7);
  const p = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 6);
  return [p, d.toISOString().slice(0, 10)];
}

export const gunEkle = (g: string, n: number) => new Date(Date.parse(g + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
/** Plana alırken düğme olarak sunulan günler: bugün, yarın ve sonraki iki iş günü (Pazar atlanır). */
export function gunSecenek(bugun: string): { gun: string; ad: string }[] {
  const L = [{ gun: bugun, ad: "Bugün" }, { gun: gunEkle(bugun, 1), ad: "Yarın" }];
  for (let i = 2; L.length < 4; i++) { const g = gunEkle(bugun, i); if (new Date(g + "T00:00:00Z").getUTCDay()) L.push({ gun: g, ad: `${gunAdi(g)} ${+g.slice(8)}` }); }
  return L;
}

// ───────── Sevk Planı çıktısı: ekran, kağıt, PDF ve e-posta aynı gruplardan üretilir.

const gunBic = (g: string, o: Intl.DateTimeFormatOptions) => new Date(g + "T00:00:00Z").toLocaleDateString("tr-TR", { ...o, timeZone: "UTC" });
export const gunAdi = (g: string) => gunBic(g, { weekday: "long" });
/** "5 Ocak" */
export const gunAy = (g: string) => gunBic(g, { day: "numeric", month: "long" });
/** "4 – 9 Ocak", ay değişiyorsa "28 Aralık – 3 Ocak". */
export const aralik = (a: string, b: string) => (a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8)} – ${gunAy(b)}` : `${gunAy(a)} – ${gunAy(b)}`);

/** Malzemesinin tamamı gitmiş iş sevk planında yer tutmaz. */
export const gitmedi = (x: PlanSatir) => x.sevkEdilen < x.toplam || x.toplam === 0;
export type PlanGrup = { k: string; tur: "gec" | "gun" | "gitti"; gun: string | null; L: PlanSatir[] };

/** Gün gün gruplar; günü geçmiş ve gitmemiş işler en üstte tek gruptur. `bas`/`son` verilmezse bütün günler gelir. */
export function planGrupla(satirlar: PlanSatir[], { bugun, bas, son, gecen = true }: { bugun: string; bas?: string; son?: string; gecen?: boolean }): { gruplar: PlanGrup[]; gunsuz: PlanSatir[]; gitti: PlanSatir[] } {
  const sira = (a: PlanSatir, b: PlanSatir) => (a.sevk ?? "").localeCompare(b.sevk ?? "") || a.ekipAd.localeCompare(b.ekipAd, "tr") || (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999") || a.no.localeCompare(b.no, "tr", { numeric: true });
  const acik = satirlar.filter(gitmedi), gruplar: PlanGrup[] = [];
  const gec = gecen ? acik.filter((x) => x.sevk && x.sevk < bugun).sort(sira) : [];
  if (gec.length) gruplar.push({ k: "gec", tur: "gec", gun: null, L: gec });
  const gunler = new Map<string, PlanSatir[]>();
  for (const x of acik.filter((y) => y.sevk && y.sevk >= bugun && (!bas || y.sevk >= bas) && (!son || y.sevk <= son)).sort(sira)) gunler.set(x.sevk!, [...(gunler.get(x.sevk!) ?? []), x]);
  for (const [gun, L] of gunler) gruplar.push({ k: gun, tur: "gun", gun, L });
  const tam = (x: PlanSatir) => x.toplam > 0 && x.hazir >= x.toplam;
  const gunsuz = acik.filter((x) => !x.sevk).sort((a, b) => Number(tam(b)) - Number(tam(a)) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.no.localeCompare(b.no, "tr", { numeric: true }));
  return { gruplar, gunsuz, gitti: satirlar.filter((x) => !gitmedi(x)) };
}

/** Başlığın altındaki tek cümle: "Bu hafta 5 iş, 3 ekip çıkıyor. Birinin parçası eksik." */
export function planCumle(gruplar: PlanGrup[], donem: string): string {
  const L = gruplar.filter((g) => g.tur === "gun").flatMap((g) => g.L), gec = gruplar.find((g) => g.tur === "gec")?.L.length ?? 0;
  const ekip = new Set(L.map((x) => x.ekip).filter(Boolean)).size, eksik = L.filter((x) => x.eksik).length, ekipsiz = L.filter((x) => !x.ekip).length;
  return [
    L.length ? `${donem} ${L.length} iş${ekip ? `, ${ekip} ekip` : ""} çıkıyor.` : `${donem} çıkacak iş yok.`,
    eksik === 1 ? (L.length === 1 ? "Parçası eksik." : "Birinin parçası eksik.") : eksik ? `${eksik} işin parçası eksik.` : "",
    ekipsiz ? `${ekipsiz} işin ekibi yok.` : "",
    gec ? `${gec} işin günü geçti, gitmedi.` : "",
  ].filter(Boolean).join(" ");
}

/** Hazırlık sütununun yazısı; `uyari` kırmızı yazılır. */
export const hazirlik = (x: PlanSatir): { yazi: string; uyari: boolean } => (x.toplam === 0 ? { yazi: "Parça girilmemiş", uyari: false } : x.eksik ? { yazi: `${x.eksik.adet} parça eksik`, uyari: true } : { yazi: "Tamam", uyari: false });

/** Kağıda giden satır: PDF ve e-posta bunu çizer. */
export type BelgeSatir = { tarih: string; istasyon: string; no: string; il: string; ne: string; ekip: string; montaj: string; hazir: string; uyari: boolean; plan: string };
export type PlanBelge = { baslik: string; alt: string; cumle: string; dosya: string; gruplar: { baslik: string; alt: string; gec: boolean; satirlar: BelgeSatir[] }[] };
export function planBelge(gruplar: PlanGrup[], o: { donem: string; cumle: string; ekip: string | null; dosya: string }): PlanBelge {
  return {
    baslik: "Sevk Planı", alt: [o.donem, o.ekip].filter(Boolean).join(" · "), cumle: o.cumle, dosya: o.dosya,
    gruplar: gruplar.map((g) => ({
      baslik: g.tur === "gec" ? "Günü geçti" : g.gun ? gunAdi(g.gun) : "Gitti", alt: g.gun ? gunAy(g.gun) : "", gec: g.tur === "gec",
      satirlar: g.L.map((x) => { const h = hazirlik(x); return { tarih: x.sevk ? gunAy(x.sevk) : "", istasyon: x.bayi, no: x.no, il: [x.il, x.ilce].filter(Boolean).join(" / "), ne: x.ne, ekip: x.ekipAd || "Ekip yok", montaj: x.randevu ? gunAy(x.randevu) : "—", hazir: h.yazi, uyari: h.uyari, plan: x.planDurum === "programda" ? "" : PLAN_DURUM[x.planDurum].ad }; }),
    })),
  };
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

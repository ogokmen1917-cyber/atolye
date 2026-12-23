// Saha dosyası ve makine ekranlarının ortak kuralları. Yalnız hesaplar; yazma eys-islem.ts dosyasındadır.
import { gunEkle } from "./ik.ts";

export type Cevap = Record<string, string>;
export type SahaDurum = "taslak" | "onayda" | "onayli" | "sahada" | "kapandi";
export type Marka = "PO" | "OPET" | null;
/** İşin markası müşteri adından okunur; veritabanındaki v2._marka ile aynı kuraldır. */
export const markaBul = (m: string | null | undefined): Marka => { const a = (m ?? "").toLocaleUpperCase("tr"); return a.includes("OPET") ? "OPET" : /PETROL OF[İI]S[İI]|(^|\s)PO(\s|$)/.test(a) ? "PO" : null; };

export const SORULAR: { k: string; soru: string; sonuc: string }[] = [
  { k: "yuksek", soru: "1,8 metreden yüksekte çalışılacak mı?", sonuc: "Yüksekte Çalışma Formu" },
  { k: "platform", soru: "Sepetli ya da makaslı platform kullanılacak mı?", sonuc: "Platform raporu" },
  { k: "vinc", soru: "Vinçle kaldırma yapılacak mı?", sonuc: "Kaldırma planı" },
  { k: "elektrik", soru: "24 voltun üzerinde elektriğe dokunulacak mı?", sonuc: "Elektrik Çalışma İzni" },
  { k: "pompa", soru: "Pompa ya da tank çevresinde çalışılacak mı?", sonuc: "Ex uygun ekipman" },
  { k: "sicak", soru: "Kaynak, spiral ya da açık alev var mı?", sonuc: "Sıcak Çalışma İzni" },
  { k: "kapali", soru: "Kapalı alana girilecek mi?", sonuc: "Kapalı Alan İzni" },
  { k: "kazi", soru: "50 cm’den derin kazı var mı?", sonuc: "Kazı İzni" },
  { k: "sokum", soru: "Eski malzeme sökülecek mi?", sonuc: "Atık planı, asbest kontrolü" },
];
/** Elle doldurulan alanlar. Boş kalırsa form gönderilmez. */
export const ALANLAR: { k: string; ad: string; ipucu?: string }[] = [
  { k: "yetkili", ad: "İstasyon Yetkilisi" }, { k: "telefon", ad: "Telefon" }, { k: "toplanma", ad: "Toplanma Yeri" },
  { k: "hastane", ad: "En Yakın Hastane" }, { k: "acilstop", ad: "Acil Stop", ipucu: "İstasyon değilse “Yok” yaz" }, { k: "onay_yetkili", ad: "İzin Onay Yetkilisi" },
];
/** Aynı istasyonun bir önceki dosyasından gelen alanlar. */
export const HATIRLA = ALANLAR.map((a) => a.k);
export const YONTEMLER: [string, string][] = [["SEÇ-EÇYB-01", "Totem Montajı"], ["SEÇ-EÇYB-02", "Totem ve Tabela Sökümü"], ["SEÇ-EÇYB-03", "Kanopi Giydirme"], ["İŞE ÖZEL", "Bu İşe Özel Yöntem"]];

export type SahaBelge = { kod: string; no: string | null; ad: string; tur: "form" | "yontem" | "ek"; imza: boolean };
/** Cevaplara göre oluşan belgeler. PO’da müşterinin EK numaraları, diğer sahalarda şirketin kendi izin adları yazılır. */
export function sahaBelgeleri(c: Cevap, marka: Marka): SahaBelge[] {
  const po = marka === "PO", E = (k: string) => c[k] === "evet";
  const y = YONTEMLER.find(([k]) => k === c.yontem);
  const L: (SahaBelge | false)[] = [
    { kod: "f19", no: "SEÇ-F19", ad: "Proje Başlangıç Formu", tur: "form", imza: true },
    { kod: "yontem", no: y && y[0] !== "İŞE ÖZEL" ? y[0] : null, ad: y ? `${y[1]}${y[0] === "İŞE ÖZEL" ? "" : " Yöntemi"}` : "Çalışma Yöntemi", tur: "yontem", imza: false },
    { kod: "analiz", no: po ? "EK-19E" : null, ad: "İş Emniyet Analizi", tur: "form", imza: false },
    { kod: "genel", no: po ? "EK-19D" : null, ad: "Genel Çalışma İzni", tur: "form", imza: true },
    E("yuksek") && { kod: "yuksek", no: po ? "EK-19H" : null, ad: "Yüksekte Çalışma Formu", tur: "form", imza: true },
    E("elektrik") && { kod: "elektrik", no: po ? "EK-7" : null, ad: po ? "Elektrik İzolasyon Formu" : "Elektrik Çalışma İzni", tur: "form", imza: true },
    E("sicak") && { kod: "sicak", no: po ? "EK-19F" : "SEÇ-İZN-02", ad: "Sıcak Çalışma İzni", tur: "form", imza: true },
    E("kapali") && { kod: "kapali", no: po ? "EK-19G" : null, ad: "Kapalı Alan Çalışma İzni", tur: "form", imza: true },
    E("kazi") && { kod: "kazi", no: po ? "EK-19I" : null, ad: "Kazı Çalışma İzni", tur: "form", imza: true },
    E("platform") && { kod: "platform", no: null, ad: "Platform Raporu", tur: "ek", imza: false },
    E("vinc") && { kod: "kaldirma", no: null, ad: "Kaldırma Planı", tur: "ek", imza: false },
  ];
  return L.filter((x): x is SahaBelge => !!x);
}

/** Her iznin kontrol maddeleri; kâğıtta sahada işaretlenir. */
export const KONTROL: Record<string, string[]> = {
  analiz: ["İş adımları ekiple tek tek konuşuldu", "Her adımın tehlikesi ve önlemi anlatıldı", "Çalışma yöntemi okundu, sorular cevaplandı", "İşi durdurma yetkisi herkese hatırlatıldı", "Acil durum, toplanma yeri ve hastane söylendi"],
  genel: ["Çalışma izni sahada, görünür yerde", "Kullanılması zorunlu KKD tamam", "Sahadaki diğer yüklenicilerle görüşüldü", "Akaryakıt ya da LPG dolumunda çalışma durdurulacak", "Çalışma alanı bariyer ve levhayla ayrıldı", "İş öncesi toplantı yapıldı", "İş bitiminde alan temiz ve güvenli bırakılacak"],
  yuksek: ["Bağlantı noktası sağlam", "Paraşüt tipi emniyet kemeri kontrol edildi", "Lanyard boyu ve yıpranması uygun", "Kanca ve karabinada deformasyon yok", "Çalışma alanının altı şeritle ayrıldı", "Hava ve rüzgâr uygun (38 km/saat altı)", "Zemin, aydınlatma ve enerji hattı kontrol edildi", "Platform ya da iskelenin periyodik kontrolü geçerli", "Yerde bir gözlemci var"],
  elektrik: ["Enerji kesildi", "Pano kilitlendi ve etiketlendi", "Gerilim olmadığı ölçülerek doğrulandı", "Topraklama ve kaçak akım koruması kontrol edildi", "İşi yalnız yetkili elektrikçi yapıyor", "Tehlikeli bölgede Ex uygun ekipman kullanılıyor"],
  sicak: ["Gaz ölçümü yapıldı, sonuç yazıldı", "Yanıcı malzemeler uzaklaştırıldı ya da örtüldü", "Yangın tüpü çalışma yerinde", "Yangın gözcüsü belirlendi", "Akaryakıt dolumu yok", "İş bittikten sonra alan gözetim altında tutulacak"],
  kapali: ["Gaz ve oksijen ölçümü yapıldı", "Havalandırma sağlandı", "Dışarıda gözcü var, haberleşme çalışıyor", "Kurtarma ekipmanı hazır", "Giren ve çıkan kişiler yazılıyor", "Enerji ve akışkan hatları kapatıldı"],
  kazi: ["Elektrik, su, yakıt ve veri hatları belirlendi", "Kazı kenarı bariyerle ayrıldı", "Kenar göçmesine karşı şev ya da iksa var", "Hafriyat kenardan uzakta", "İniş çıkış için merdiven var", "Gece için uyarı ışığı var"],
};
/** İşe başlamadan önce telefonda doldurulan kart. Bütün soruların doğru cevabı Evet’tir. */
export function riskSorulari(c: Cevap): string[] {
  const E = (...k: string[]) => k.some((x) => c[x] === "evet");
  return ["İş başı konuşması yapıldı mı?", "Çalışma alanı bariyerle ayrıldı mı?", "Herkesin KKD’si tam mı?", "Toplanma yeri ve acil stop biliniyor mu?", "Zemin ve aydınlatma uygun mu?",
    ...(E("yuksek", "platform", "vinc") ? ["Rüzgâr 38 km/saatin altında mı?"] : []), ...(E("pompa") ? ["Pompa kapatıldı mı?", "Tanker dolumu olmadığı kontrol edildi mi?"] : []),
    ...(E("elektrik") ? ["Enerji kesilip kilitlendi mi?"] : []), ...(E("sicak") ? ["Gaz ölçümü yapıldı, yangın tüpü hazır mı?"] : []), ...(E("kapali") ? ["Kapalı alanda ölçüm yapıldı, gözcü var mı?"] : []),
    ...(E("kazi") ? ["Yer altı hatları belirlendi mi?"] : []), ...(E("sokum") ? ["Asbest kontrolü yapıldı mı?"] : [])];
}

export type EkipKisi = { id: number; ad: string; gorev: string | null; eksik: string[] };
export type SahaIs = { ekip: string | null; randevu: string | null };
/** Form gönderilmeden önce tamamlanması gerekenler. Veritabanı aynı kuralları ayrıca denetler. */
export function sahaEksikleri(c: Cevap, is: SahaIs, ekip: EkipKisi[], ekler: string[]): { k: string; ad: string }[] {
  const L: { k: string; ad: string }[] = [];
  if (!is.ekip) L.push({ k: "is", ad: "Montaj ekibi atanmadı" });
  if (!is.randevu) L.push({ k: "is", ad: "Montaj günü verilmedi" });
  if (!c.yontem) L.push({ k: "yontem", ad: "Çalışma yöntemi seçilmedi" });
  const bos = SORULAR.filter((s) => c[s.k] !== "evet" && c[s.k] !== "hayir").length;
  if (bos) L.push({ k: "soru", ad: `${bos} soru cevaplanmadı` });
  for (const a of ALANLAR) if (!c[a.k]?.trim()) L.push({ k: a.k, ad: `${a.ad} yazılmadı` });
  if (c.platform === "evet" && !ekler.includes("platform")) L.push({ k: "ek", ad: "Platform raporu yok" });
  if (c.vinc === "evet" && !ekler.includes("kaldirma")) L.push({ k: "ek", ad: "Kaldırma planı yok" });
  for (const e of ekip) if (e.eksik.length) L.push({ k: "ekip", ad: `${e.ad}: ${e.eksik[0]}${e.eksik.length > 1 ? ` ve ${e.eksik.length - 1} belge` : ""}` });
  if (is.ekip && !ekip.length && c.ekip_elden !== "evet") L.push({ k: "ekip", ad: "Ekibin belgeleri kontrol edilmedi" });
  return L;
}
/** Formun doluluğu, yüzde. */
export function sahaYuzde(c: Cevap): number {
  const T = [...SORULAR.map((s) => s.k), ...ALANLAR.map((a) => a.k), "yontem"];
  return Math.round((100 * T.filter((k) => c[k]?.trim()).length) / T.length);
}

export type Goz = "tamam" | "kismi" | "eksik" | "yok";
/** Listedeki yedi göz: Form, Risk, Yöntem, İzin, Ekip, Araç, Kaldırma. */
export function sahaGozleri(d: { durum: SahaDurum; cevap: Cevap; imza: { kod: string }[] } | null, ekip: { kisi: number; eksik: number } | null, ekler: { tip: string; kod: string | null }[], marka: Marka): Goz[] {
  if (!d) return ["eksik", "eksik", "eksik", "eksik", ekip ? (ekip.eksik ? "eksik" : "tamam") : "yok", "yok", "yok"];
  const c = d.cevap, y = sahaYuzde(c), soru = SORULAR.every((s) => c[s.k]), izin = sahaBelgeleri(c, marka).filter((b) => b.imza), imzali = izin.filter((b) => ekler.some((e) => e.tip === "imza" && e.kod === b.kod)).length;
  return [y === 100 ? "tamam" : y ? "kismi" : "eksik", soru ? "tamam" : "eksik", c.yontem ? "tamam" : "eksik", !soru ? "eksik" : imzali === izin.length ? "tamam" : "kismi",
    ekip ? (ekip.eksik ? "eksik" : "tamam") : c.ekip_elden === "evet" ? "tamam" : "eksik", c.platform === "evet" ? (ekler.some((e) => e.tip === "platform") ? "tamam" : "eksik") : "yok", c.vinc === "evet" ? (ekler.some((e) => e.tip === "kaldirma") ? "tamam" : "eksik") : "yok"];
}

// Makine ---------------------------------------------------------------------
export const MAKINE_TUR: [string, string][] = [["uretim", "Makineler"], ["destek", "Vinç, Forklift, Kompresör"], ["tesis", "Tesis"], ["olcu", "Ölçü Aletleri"], ["el", "El Aletleri"]];
export const TEKRAR: [string, string][] = [["hafta", "Haftalık"], ["ay", "Aylık"], ["ay3", "Üç Aylık"], ["ay6", "Altı Aylık"], ["yil", "Yıllık"], ["tek", "Bir Kez"]];
export const KIM: [string, string][] = [["ic", "İç Bakım"], ["dis", "Dış Servis"], ["yasal", "Yasal Kontrol"]];
export const NEDEN: [string, string][] = [["mekanik", "Mekanik"], ["elektrik", "Elektrik"], ["hidrolik", "Hidrolik"], ["koruma", "Koruyucu Çalışmıyor"], ["diger", "Diğer"]];
export const DOSYA_TIP: [string, string][] = [["talimat", "Kullanma Talimatı"], ["risk", "Risk Değerlendirmesi"], ["kilavuz", "Kullanım Kılavuzu"], ["servis", "Servis Raporu"], ["diger", "Diğer"]];
export const SEVIYE = ["", "Öğreniyor", "Kullanır", "Öğretir"];
export const adi = (L: [string, string][], k: string | null | undefined) => L.find(([x]) => x === k)?.[1] ?? "";
const ayKat: Record<string, number> = { ay: 1, ay3: 3, ay6: 6, yil: 12 };
/** Ayın son günü taşmaz: 31 Ocak + 1 ay = 28 Şubat. */
export function ayIleri(d: string, n: number): string {
  const t = new Date(d + "T00:00:00Z"), g = t.getUTCDate();
  t.setUTCDate(1); t.setUTCMonth(t.getUTCMonth() + n);
  t.setUTCDate(Math.min(g, new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate()));
  return t.toISOString().slice(0, 10);
}
/** Planın verilen aralığa düşen günleri. İlki planın kendisi, sonrakiler tekrarıdır. */
export function planGunleri(p: { sonraki: string | null; tekrar: string }, bas: string, bit: string): { gun: string; ilk: boolean }[] {
  const L: { gun: string; ilk: boolean }[] = [];
  if (!p.sonraki) return L;
  for (let i = 0, d = p.sonraki; d <= bit && i < 400; i++, d = p.tekrar === "hafta" ? gunEkle(p.sonraki, 7 * i) : ayIleri(p.sonraki, (ayKat[p.tekrar] ?? 0) * i)) {
    if (d >= bas) L.push({ gun: d, ilk: i === 0 });
    if (p.tekrar === "tek") break;
  }
  return L;
}

// Olay ve kalite ---------------------------------------------------------------
export const KAYIT: Record<string, { ad: string; harf: string }> = { uygunsuzluk: { ad: "Uygunsuzluk", harf: "U" }, sikayet: { ad: "Şikâyet", harf: "S" }, kontrol: { ad: "Kontrol", harf: "K" }, ramak: { ad: "Ramak Kala", harf: "R" }, tehlike: { ad: "Tehlikeli Durum", harf: "D" }, kaza: { ad: "Kaza", harf: "Z" }, cevre: { ad: "Çevre Olayı", harf: "C" }, tetkik: { ad: "Tetkik", harf: "T" } };
export const kayitNo = (tur: string, id: number) => `${KAYIT[tur]?.harf ?? "X"}-${String(id).padStart(3, "0")}`;
export const KARAR: [string, string][] = [["duzelt", "Düzelt"], ["yeniden", "Yeniden Üret"], ["musteri", "Müşteriye Sor"], ["hurda", "Hurdaya Ayır"]];
/** 1 Açıldı, 2 Karar, 3 Düzeltme, 4 Kapandı. */
export const asama = (o: { karar: string | null; duzeltme: string | null; kapandi_at: string | null }) => (o.kapandi_at ? 4 : o.duzeltme ? 3 : o.karar ? 2 : 1);
export const ASAMA_AD = ["", "Açıldı", "Karar Verildi", "Düzeltme", "Kapandı"];

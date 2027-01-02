"use server";
// Satış işlemleri. Her biri kullanıcının kendi oturumuyla çalışır; rol kontrolünü veritabanı fonksiyonu yapar.
import { createHash } from "node:crypto";
import type { PlanKaydi } from "@/lib/plan-tahta";
import { revalidatePath } from "next/cache";
import { MIKTAR, PARA, kutu, oku, sayidan, sayiya, topla, yaz } from "@/lib/para";
import { KOVA } from "@/lib/supabase/config";
import { sunucuSb } from "@/lib/supabase/server";

import { bos, cevirici, rpcKur, uuid, type Sonuc } from "@/lib/islem-ortak";
export type { Sonuc };
type Form = Record<string, string>;

const HATA: Record<string, string> = {
  "Takılmamış kalem var": "Takılmamış kalem var. Montaj ziyaretinde bütün kalemler takıldı yazılmadan iş kapanmaz.",
  "Yetki yok": "Bu işlem için yetkin yok.",
  "Saha formu onaylanmadan ekip sahaya çıkamaz": "Saha formu onaylanmadan ekip sahaya çıkamaz. Saha Dosyaları ekranından formu tamamla.",
  "Sipariş taslak değil": "Sipariş artık taslak değil.",
  "Müşteri onayı kaydedilmemiş": "Önce müşteri onayını kaydet.",
  "Survey tamamlanmadı veya atlanmadı": "Önce survey tamamlanmalı ya da atlanmalı.",
  "Ölçü ya da fotoğraf girilmeden survey tamamlanmaz": "En az bir ölçü gir ya da fotoğraf yükle.",
  "Kargo numarası gerekli": "Kargo numarası gerekli.",
  "Çizimci atanmadı": "Önce çizimci atanmalı.",
  "Sevk edilmiş sipariş iptal edilemez": "Sevki ya da montaj ziyareti olan sipariş iptal edilemez.",
  "Hakedişi gönderilmiş sipariş iptal edilemez": "Hakedişi gönderilmiş sipariş iptal edilemez.",
  "Stoktan ayrılmış ürün var": "Bu iş için stoktan ürün ayrılmış. Önce Depo'da ayırmayı geri al.",
  "Kapanmış sipariş iptal edilemez": "Kapanmış sipariş iptal edilemez.",
  "Sipariş zaten iptal": "Sipariş zaten iptal edilmiş.",
  "Muafiyet sebebi yazılmalı": "Muafiyet sebebini yaz.",
  "İptal nedeni yazılmalı": "İptal nedenini yaz.",
  "Termin zaten bu tarih": "Termin zaten bu tarih.",
  "Termin değişikliğinin nedeni yazılmalı": "Termin neden değişiyor, yaz.",
  "Kapanmış ya da iptal edilmiş siparişin termini değişmez": "Kapanmış ya da iptal edilmiş siparişin termini değişmez.",
  "Ek kalem nedeni gerekli": "Neden yazman gerekli.",
  "Ürün bulunamadı": "Ürün bulunamadı.",
  "Tutar girilmeden hakediş gönderilemez": "Önce kalemlere fiyat gir. İş bedelsizse Bedelsiz Kapat'ı kullan.",
  "Gönderilmiş hakediş değiştirilemez": "Bu hakediş gönderilmiş, artık değiştirilemez.",
  "Sipariş kalemi silinmez; hakedişten çıkarın": "Sipariş kalemi silinmez; hakedişten çıkar.",
  "Açıklama yazılmalı": "Açıklama yazman gerekli.",
  "Sipariş onaylı değil": "Sipariş onaylı değil; bu işlem yapılamaz.",
  "Yüklenecek bir şey seçilmedi": "Yüklenecek parça seç.",
  "Sevk edilmemiş parça var": "Sevk edilmemiş parça var. Montaj, bütün parçalar gittikten sonra kapanır.",
  "Sevk edilmemiş hazır ürün var": "Stoktan gidecek ürün henüz sevk edilmemiş.",
  "Teslim alan adı gerekli": "Teslim alan kişinin adını yaz.",
  "Montaj kaydı yok": "Bu siparişin montaj kaydı yok.",
  "Montaj kapanmış": "Montaj kapanmış; plan değiştirilemez.",
  "Montaj bitişi başlangıçtan önce olamaz": "Montaj bitişi başlangıç gününden önce olamaz.",
  "Ekip bulunamadı": "Ekip bulunamadı.",
  "Metin çok uzun": "Metin çok uzun (en çok 500 karakter).",
  "Bu katalogda açık bir taslak liste var; önce o silinmeli ya da yürürlüğe alınmalı": "Bu katalogda eski düzenden kalma bir taslak liste var. Yöneticiye haber ver.",
  "Parça üretimde değil": "Bu parça üretimde değil.",
  "Çizim değişti, onay bekleniyor": "Çizim değişti. Fark kartı onaylanmadan bu adım ilerlemez.",
  "Bu müşteri ve katalog için açık bir taslak var; önce onu bitirin ya da silin": "Bu müşteri ve katalogda açık bir taslak var. Önce onu bitir ya da sil.",
  "Başlangıç tarihi yürürlükteki listenin başlangıcından sonra olmalı": "Başlangıç tarihi, yürürlükteki listenin başlangıcından sonra olmalı.",
  "Boş liste yürürlüğe alınamaz": "Listede fiyat yok. Önce fiyat gir ve kaydet.",
  "Yürürlüğe girmiş listenin fiyatı değiştirilemez; yeni liste açın": "Yürürlükteki listenin fiyatı değişmez. Zam Listesi Aç ile yeni liste aç.",
  "Fiyat en çok 2 ondalık basamak olabilir": "Fiyat en çok 2 ondalık basamak olabilir.",
  "Ürün bu listenin kataloğunda değil": "Ürün bu listenin kataloğunda değil.",
};
const cevir = cevirici(HATA), rpcOrtak = rpcKur(cevir);
const rpc = (fn: string, args: Record<string, unknown>, f: Form, mesaj: string | ((d: unknown) => string)) => rpcOrtak(fn, args, f.islem, mesaj);

export async function musteriOnayKaydet(sid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.kim)) return { hata: "Onaylayan kişiyi yaz." };
  return rpc("musteri_onay_kaydet", { p_siparis: sid, p_onaylayan: f.kim.trim(), p_tarih: bos(f.tarih), p_belge: null, p_aciklama: bos(f.aciklama) }, f, "Müşteri onayı kaydedildi");
}

export async function siparisOnayla(sid: number, f: Form): Promise<Sonuc> {
  return rpc("siparis_onayla", { p_siparis: sid }, f, (d) => {
    const e = ((d as { stok_eksik?: unknown[] } | null)?.stok_eksik ?? []).length;
    return e ? `Onaylandı. ${e} hazır üründe stok eksik` : "Sipariş onaylandı, üretime geçti";
  });
}

export async function cizimciAta(sid: number, f: Form): Promise<Sonuc> {
  if (!+f.cizimci) return { hata: "Çizimci seç." };
  const sb = await sunucuSb();
  const { error } = await sb.from("siparis").update({ cizimci_id: +f.cizimci }).eq("id", sid);
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Çizimci atandı" };
}

export async function surveyPlanla(sid: number, f: Form): Promise<Sonuc> {
  const t = new Date(f.tarih ?? "");
  if (isNaN(+t)) return { hata: "Tarih ve saat seç." };
  return rpc("survey_planla", { p_siparis: sid, p_tarih: t.toISOString(), p_ekip: +f.ekip || null }, f, "Survey planlandı");
}

export async function surveyAtla(sid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.sebep)) return { hata: "Sebep yaz." };
  return rpc("survey_atla", { p_siparis: sid, p_sebep: f.sebep.trim() }, f, "Survey atlandı");
}

/** Onaylanmamış sipariş iptal edilir; neden sipariş geçmişine yazılır. */
export async function siparisIptal(sid: number, f: Form): Promise<Sonuc> {
  if ((f.neden ?? "").trim().length < 3) return { hata: "İptal nedenini yaz." };
  return rpc("siparis_iptal", { p_siparis: sid, p_neden: f.neden.trim() }, f, "Sipariş iptal edildi");
}

/** Saha formu muafiyeti: sebep yazılırsa iş muaf olur, boş bırakılırsa muafiyet kalkar. */
export async function sahaMuaf(sid: number, f: Form): Promise<Sonuc> {
  const n = (f.neden ?? "").trim();
  if (n && n.length < 3) return { hata: "Muafiyet sebebini yaz." };
  return rpc("siparis_saha_muaf", { p_siparis: sid, p_neden: n }, f, n ? "Saha formu gerekmez olarak işaretlendi" : "Saha formu muafiyeti kaldırıldı");
}

/** Müşteri termini değişir; onaylı işte üretim müdürüne bildirim gider. */
export async function terminDegistir(sid: number, f: Form): Promise<Sonuc> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.termin ?? "")) return { hata: "Yeni termini seç." };
  if ((f.neden ?? "").trim().length < 3) return { hata: "Termin neden değişiyor, yaz." };
  return rpc("siparis_termin_degistir", { p_siparis: sid, p_termin: f.termin, p_neden: f.neden.trim() }, f, "Termin değişti");
}

export async function surveyTamamla(sid: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data: sv } = await sb.from("survey").select("id").eq("siparis_id", sid).maybeSingle();
  if (!sv) return { hata: "Önce survey planlanmalı." };
  let olcu: { alan?: string; g?: string; y?: string }[] = [];
  try { olcu = JSON.parse(f.olcu || "[]"); } catch { return { hata: "Ölçüler okunamadı." }; }
  const rows = olcu.filter((r) => bos(r.alan) || +r.g! || +r.y!).map((r) => ({ survey_id: sv.id, alan: bos(r.alan) ?? "Alan", genislik_cm: +r.g! || null, yukseklik_cm: +r.y! || null }));
  if (rows.length) {
    const { error } = await sb.from("survey_olcu").insert(rows);
    if (error) return { hata: cevir(error) };
  }
  return rpc("survey_tamamla", { p_siparis: sid }, f, "Survey tamamlandı");
}

export async function kargoKapat(sid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.no)) return { hata: "Kargo ya da takip numarasını yaz." };
  return rpc("kargo_kapat", { p_siparis: sid, p_kargo_no: f.no.trim(), p_firma: f.firma || "Diğer", p_fatura_no: bos(f.fatura) }, f, "Kargo kaydedildi, sipariş hakedişe düştü");
}

/** Sevkiyatın teslimini girer: o sevkiyatın parçaları teslime geçer, sipariş açık kalır. Zaman Türkiye saatiyle girilir. */
export async function sevkTeslim(sevk: number, f: Form): Promise<Sonuc> {
  if (!bos(f.alan)) return { hata: "Teslim alanın adını yaz." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.tarih ?? "") || !/^\d{2}:\d{2}$/.test(f.saat ?? "")) return { hata: "Teslim tarihini ve saatini gir." };
  return rpc("sevk_teslim", { p_sevk: sevk, p_teslim_alan: f.alan.trim(), p_at: `${f.tarih}T${f.saat}:00+03:00`, p_not: bos(f.not), p_foto: bos(f.foto) }, f,
    (d) => { const n = (d as { parca?: number } | null)?.parca ?? 0; return n ? `Teslim girildi, ${n} parça teslime geçti` : "Teslim girildi"; });
}

/** Üretim Planı: bir kalemin bir bölümdeki parçalarını güne (ya da havuza, hedef null) taşır. */
export async function planTasi(k: { kalem: number; bolum: number; sira: number; kaynak: string | null; hedef: string | null; adet: number }, islem: string): Promise<Sonuc> {
  if (!Number.isInteger(k.adet) || k.adet < 1) return { hata: "Adet en az 1 olmalı." };
  return rpc("plan_tasi", { p_kalem: k.kalem, p_bolum: k.bolum, p_sira: k.sira, p_kaynak: k.kaynak, p_hedef: k.hedef, p_adet: k.adet }, { islem },
    (d) => { const n = (d as { adet?: number } | null)?.adet ?? k.adet; return k.hedef ? `${n} parça planlandı` : `${n} parça havuza alındı`; });
}

/** Stok işi: siparişsiz iç üretim (STK-0001…). Bitince ürün depo stoğuna girer. gun boşsa havuza düşer. */
export async function stokIsiAc(k: { urun: number; adet: number; gun: string | null; aciklama: string }, islem: string): Promise<Sonuc> {
  if (!k.urun) return { hata: "Ürün seç." };
  if (!Number.isInteger(k.adet) || k.adet < 1 || k.adet > 500) return { hata: "Adet 1 ile 500 arasında olmalı." };
  return rpc("stok_isi_ac", { p_urun: k.urun, p_adet: k.adet, p_plan_gun: k.gun, p_aciklama: bos(k.aciklama) }, { islem },
    (d) => { const x = d as { no?: string; parca?: number } | null; return `${x?.no ?? "Stok işi"} açıldı · ${x?.parca ?? k.adet} parça ${k.gun ? "planlandı" : "havuzda"}`; });
}

/** Depo: ürünü kritik takibe alır (en az adet), değiştirir ya da boş bırakılınca takipten çıkarır. */
export async function stokTakipAyarla(urun: number, f: Form): Promise<Sonuc> {
  const e = oku(f.enaz ?? "", MIKTAR);
  if (e.tip === "hata") return { hata: e.neden };
  const enAz = e.tip === "sayi" ? sayiya(e.v, MIKTAR) : null;
  if (enAz !== null && Number(enAz) < 0) return { hata: "En az adet eksi olamaz." };
  return rpc("stok_takip_ayarla", { p_urun: urun, p_en_az: enAz }, f, enAz === null ? "Takipten çıkarıldı" : "Kritik takibe alındı");
}

/** Depo: üretilmiş ya da hazır alım ürünün stoğuna giriş ya da sayım. */
export async function urunStokIslem(urun: number, tip: "giris" | "sayim", f: Form): Promise<Sonuc> {
  const m = oku(f.miktar ?? "", MIKTAR);
  if (m.tip === "hata") return { hata: m.neden };
  if (m.tip === "bos" || (tip === "giris" && m.v <= 0n)) return { hata: "Adedi yaz." };
  return rpc("hazir_stok_islem", { p_urun: urun, p_tip: tip, p_miktar: sayiya(m.v, MIKTAR), p_aciklama: bos(f.aciklama) }, f, tip === "giris" ? "Stoğa girildi" : "Sayım kaydedildi");
}

/** Depo: ürün seçme penceresinden gelen birden çok ürünü tek seferde stoğa girer. */
export type IstasyonSatiri = { uhk: string; bayi_kodu: string; ad: string; adres: string; il: string; ilce: string; tip: string };
/** Müşteriler: OPET/Sunpet aktif istasyon listesini (Excel'den okunmuş satırlar) 2.0'a aktarır. */
export async function istasyonListesiAktar(L: IstasyonSatiri[], islem: string): Promise<Sonuc> {
  if (!L.length) return { hata: "Listede istasyon yok." };
  if (L.length > 5000) return { hata: "Tek seferde en çok 5.000 istasyon aktarılır." };
  const temiz = L.map((x) => ({ uhk: String(x.uhk ?? "").trim().slice(0, 20), bayi_kodu: String(x.bayi_kodu ?? "").trim().slice(0, 20), ad: String(x.ad ?? "").trim().slice(0, 200), adres: String(x.adres ?? "").trim().slice(0, 400), il: String(x.il ?? "").trim().slice(0, 60), ilce: String(x.ilce ?? "").trim().slice(0, 60), tip: String(x.tip ?? "").trim().slice(0, 30) }));
  return rpc("istasyon_listesi_aktar", { p_satirlar: temiz }, { islem }, (d) => {
    const r = d as { yeni?: number; guncellenen?: number; eslesen?: number };
    return `${r.yeni ?? 0} yeni istasyon eklendi, ${r.eslesen ?? 0} kayıtlı istasyon eşleşti (${r.guncellenen ?? 0} tanesinin eksikleri dolduruldu)`;
  });
}

export async function topluStokGiris(L: { urun: number; miktar: string }[], islem: string): Promise<Sonuc> {
  if (!L.length) return { hata: "Ürün seç." };
  let n = 0;
  for (const [i, x] of L.entries()) {
    const r = await urunStokIslem(x.urun, "giris", { miktar: x.miktar, islem: uuid(`${islem}-${i}`) });
    if (r.hata) return { hata: n ? `${n} ürün girildi, sonra hata: ${r.hata}` : r.hata };
    n++;
  }
  return { mesaj: `${n} ürün stoğa girildi` };
}

/** Depo'dan stok işi: adet ve isteğe bağlı ilk adım günü. */
export async function stokIsiAcForm(urun: number, f: Form): Promise<Sonuc> {
  const adet = Number.parseInt(f.adet ?? "", 10);
  return stokIsiAc({ urun, adet, gun: bos(f.gun) ?? null, aciklama: f.aciklama ?? "Depo kritik stok" }, uuid(f.islem));
}

export async function stokIsiIptal(sid: number, islem: string): Promise<Sonuc> {
  return rpc("stok_isi_iptal", { p_siparis: sid }, { islem }, "Stok işi iptal edildi");
}

/** Haftalık Masa kararı: metin, sorumlu, hedef tarih. Hafta, verilen günün Pazartesi'sine yuvarlanır. */
export async function kararEkle(k: { hafta: string; metin: string; sorumlu: string; tarih: string }, islem: string): Promise<Sonuc> {
  if (!k.metin.trim()) return { hata: "Kararı yaz." };
  if (k.metin.trim().length > 300) return { hata: "Karar en fazla 300 karakter olmalı." };
  return rpc("masa_karar_ekle", { p_hafta: k.hafta, p_metin: k.metin.trim(), p_sorumlu: bos(k.sorumlu), p_tarih: bos(k.tarih) }, { islem }, "Karar eklendi");
}

export async function kararDurum(id: number, durum: "acik" | "devam" | "yapildi" | "iptal", islem: string): Promise<Sonuc> {
  return rpc("masa_karar_durum", { p_karar: id, p_durum: durum }, { islem }, durum === "yapildi" ? "Karar yapıldı olarak işaretlendi" : "Karar durumu güncellendi");
}

/** Siparişte stoktan kullanma: kalemin başlanmamış parçaları depodaki stoktan karşılanır, sevke hazır olur. */
export async function stoktanKarsila(kalem: number, adet: number, islem: string): Promise<Sonuc> {
  if (!Number.isInteger(adet) || adet < 1) return { hata: "Adet en az 1 olmalı." };
  return rpc("stoktan_karsila", { p_kalem: kalem, p_adet: adet }, { islem }, (d) => `${(d as { adet?: number } | null)?.adet ?? adet} parça stoktan karşılandı, sevke hazır`);
}

export async function hakedisIlerle(sid: number, yeni: "gonderildi", f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const onceki = yeni === "gonderildi" ? "hazirlanacak" : "gonderildi";
  const { data } = await sb.from("hakedis").select("id").eq("siparis_id", sid).eq("durum", onceki).order("id").limit(1);
  if (!data?.[0]) return { hata: "Bu durumda hakediş kaydı yok. Sayfayı yenile." };
  return rpc("hakedis_ilerle", { p_hakedis: data[0].id, p_yeni: yeni, p_fatura_no: bos(f.fatura) }, f, "Hakediş gönderildi, iş kapandı");
}

export type HakedisSatir = { id?: number; urun_id?: number; miktar: number; birim_fiyat: number | null; dahil?: boolean; aciklama?: string | null; sil?: boolean };
/** Hakediş satırlarını topluca kaydeder: miktar ve fiyat düzeltme, kalem çıkarma, ek iş ekleme ve silme. */
export async function hakedisKaydet(hid: number, satirlar: HakedisSatir[], islem: string): Promise<Sonuc> {
  if (!satirlar.length) return { hata: "Değişiklik yok." };
  if (satirlar.some((x) => !x.sil && (!Number.isFinite(x.miktar) || x.miktar < 0 || (x.birim_fiyat != null && (!Number.isFinite(x.birim_fiyat) || x.birim_fiyat < 0))))) return { hata: "Miktar ve fiyat sıfır ya da daha büyük bir sayı olmalı." };
  return rpc("hakedis_kalem_kaydet", { p_hakedis: hid, p_satirlar: satirlar }, { islem }, "Hakediş kalemleri kaydedildi");
}

export async function hakedisBedelsiz(hid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.aciklama)) return { hata: "Neden bedelsiz kapandığını yaz." };
  return rpc("hakedis_bedelsiz", { p_hakedis: hid, p_neden: f.neden === "garanti" ? "garanti" : "bedelsiz", p_not: f.aciklama.trim() }, f, "İş bedelsiz kapatıldı, tamamlananlara geçti");
}

export async function farkAc(_sid: number, f: Form): Promise<Sonuc> {
  if (!+f.kalem) return { hata: "Kalem seç." };
  if (!bos(f.aciklama)) return { hata: "Neyin değiştiğini yaz." };
  return rpc("fark_ac", { p_kalem: +f.kalem, p_aciklama: f.aciklama.trim() }, f, "Fark kartı açıldı, üretim karar bekliyor");
}

export async function farkKarar(fark: number, onay: boolean, f: Form): Promise<Sonuc> {
  return rpc("fark_karar", { p_fark: fark, p_onay: onay }, f, onay ? "Değişiklik onaylandı" : "Değişiklik reddedildi");
}

/** Onaylı siparişte kalemin adedini azaltır; fazla parçalar üretim kuyruğundan düşer, stoğa alınmaz. */
export async function adetAzalt(kalem: number, f: Form): Promise<Sonuc> {
  const yeni = +(f.yeni ?? "").replace(",", ".");
  if (!(yeni > 0)) return { hata: "Yeni adedi sayı olarak yaz." };
  if (!bos(f.neden) || f.neden.trim().length < 3) return { hata: "Nedenini yaz." };
  return rpc("kalem_adet_azalt", { p_kalem: kalem, p_yeni: yeni, p_neden: f.neden.trim() }, f, (d) => {
    const r = d as { silinen_parca?: number; iptal_parca?: number } | null, n = (r?.silinen_parca ?? 0) + (r?.iptal_parca ?? 0);
    return `Adet ${yeni} oldu${n ? `, ${n} parça üretimden çıktı` : ""}${r?.iptal_parca ? ` (${r.iptal_parca} tanesine başlanmıştı)` : ""}`;
  });
}
export async function ekKalem(sid: number, onayli: boolean, f: Form): Promise<Sonuc> {
  const m = +f.miktar;
  if (!+f.urun) return { hata: "Ürün seç." };
  if (!(m > 0)) return { hata: "Miktar sıfırdan büyük olmalı." };
  if (onayli) {
    if (!bos(f.neden)) return { hata: "Neden yazman gerekli." };
    return rpc("siparis_ek_kalem", { p_siparis: sid, p_urun: +f.urun, p_miktar: m, p_neden: f.neden.trim() }, f, (d) => {
      const r = d as { stok_eksik?: number; yeniden_acildi?: boolean } | null;
      const e = r?.stok_eksik ?? 0;
      return `Ek kalem eklendi${r?.yeniden_acildi ? ", sipariş yeniden açıldı" : ""}${e > 0 ? `. Stokta ${e} eksik var` : ""}`;
    });
  }
  const sb = await sunucuSb();
  const { data: u } = await sb.from("urun").select("tur,birim").eq("id", +f.urun).maybeSingle();
  if (!u) return { hata: "Ürün bulunamadı." };
  const { error } = await sb.from("kalem").insert({ siparis_id: sid, urun_id: +f.urun, tur: u.tur, birim: u.birim, miktar: m });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Kalem eklendi" };
}

export async function urunAra(q: string, katalog: string | null): Promise<{ id: number; kod: string; ad: string }[]> {
  const t = q.trim().replace(/[%,()]/g, " ");
  if (t.length < 2) return [];
  const sb = await sunucuSb();
  let s = sb.from("urun").select("id,kod,ad").eq("aktif", true).or(`kod.ilike.%${t}%,ad.ilike.%${t}%`).order("kod").limit(20);
  if (katalog) s = s.eq("katalog", katalog);
  const { data } = await s;
  return data ?? [];
}

export async function yetkiliGuncelle(bayi: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { error } = await sb.from("bayi").update({ yetkili: bos(f.yetkili), telefon: bos(f.telefon) }).eq("id", bayi);
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Yetkili bilgisi kaydedildi" };
}

export async function firmaGuncelle(musteri: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { error } = await sb.from("musteri").update({ vergi_dairesi: bos(f.vd), vergi_no: bos(f.vn), fatura_adresi: bos(f.fa) }).eq("id", musteri);
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Firma bilgisi kaydedildi" };
}

// ---- Dosya ve fotoğraf: sunucu tek kullanımlık yükleme izni verir, dosya tarayıcıdan doğrudan depoya gider.
const temiz = (n: string) => n.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "").slice(-50) || "dosya";
const TIPLER = ["cizim", "onay_belgesi", "diger", "survey_foto", "montaj_foto", "teslim_foto"];

export async function yuklemeIzni(sid: number, tip: string, ad: string, resim: boolean): Promise<{ hata?: string; yol?: string; token?: string; kucukYol?: string; kucukToken?: string }> {
  if (!TIPLER.includes(tip)) return { hata: "Dosya türü geçersiz." };
  const sb = await sunucuSb();
  const klasor = tip === "survey_foto" ? "survey" : "dosya";
  const kok = `v2/${klasor}/${sid}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${temiz(ad.replace(/\.[^.]+$/, ""))}`;
  const uz = resim ? ".jpg" : (ad.match(/\.[A-Za-z0-9]{1,5}$/)?.[0] ?? "").toLowerCase();
  const yol = kok + uz;
  const a = await sb.storage.from(KOVA).createSignedUploadUrl(yol);
  if (a.error || !a.data) return { hata: "Yükleme izni alınamadı. Yetkin yetmiyor olabilir." };
  if (!resim) return { yol, token: a.data.token };
  const b = await sb.storage.from(KOVA).createSignedUploadUrl(yol + ".th.jpg");
  if (b.error || !b.data) return { hata: "Yükleme izni alınamadı." };
  return { yol, token: a.data.token, kucukYol: yol + ".th.jpg", kucukToken: b.data.token };
}

export async function dosyaKaydet(sid: number, tip: string, yollar: string[]): Promise<Sonuc> {
  if (!TIPLER.includes(tip) || !yollar.length) return { hata: "Kaydedilecek dosya yok." };
  if (yollar.some((y) => !y.startsWith(`v2/${tip === "survey_foto" ? "survey" : "dosya"}/${sid}/`))) return { hata: "Dosya yolu geçersiz." };
  const sb = await sunucuSb();
  let error;
  if (tip === "survey_foto") {
    const { data: sv } = await sb.from("survey").select("id").eq("siparis_id", sid).maybeSingle();
    if (!sv) return { hata: "Önce survey planlanmalı." };
    ({ error } = await sb.from("survey_foto").insert(yollar.map((yol) => ({ survey_id: sv.id, yol }))));
  } else {
    const { data: son } = await sb.from("dosya").select("surum").eq("siparis_id", sid).eq("tip", tip).order("surum", { ascending: false }).limit(1);
    let sr = son?.[0]?.surum ?? 0;
    ({ error } = await sb.from("dosya").insert(yollar.map((yol) => ({ siparis_id: sid, tip, yol, surum: ++sr }))));
  }
  if (error) {
    await sb.storage.from(KOVA).remove(yollar.flatMap((y) => [y, y + ".th.jpg"]));
    return { hata: cevir(error) };
  }
  revalidatePath("/", "layout");
  return { mesaj: `${yollar.length} dosya yüklendi` };
}

export type FiyatSatir = { urun_id: number; birim_fiyat: number | null };
/** Taslak fiyat listesi açar. `kaynak` verilirse o listenin fiyatları kopyalanır (zam listesi). */
export async function fiyatListeAc(kaynak: { id: number; musteri: number; katalog: string } | null, f: Form): Promise<Sonuc> {
  const musteri = kaynak?.musteri ?? +f.musteri, katalog = kaynak?.katalog ?? bos(f.katalog);
  if (!musteri || !katalog) return { hata: "Müşteri ve kataloğu seç." };
  if (!bos(f.ad)) return { hata: "Liste adını yaz." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.bas ?? "")) return { hata: "Başlangıç tarihini seç." };
  return rpc("fiyat_liste_ac", { p_musteri: musteri, p_katalog: katalog, p_ad: f.ad.trim(), p_bas: f.bas, p_kaynak: kaynak?.id ?? null }, f, kaynak ? "Zam listesi açıldı, fiyatlar kopyalandı" : "Taslak liste açıldı");
}
/** Taslak listeye fiyat yazar. birim_fiyat boşsa ürün listeden çıkar. */
export async function fiyatKaydet(lid: number, satirlar: FiyatSatir[], islem: string): Promise<Sonuc> {
  if (!satirlar.length) return { hata: "Değişiklik yok." };
  if (satirlar.some((x) => x.birim_fiyat != null && (!Number.isFinite(x.birim_fiyat) || x.birim_fiyat < 0))) return { hata: "Fiyat sıfır ya da daha büyük bir sayı olmalı." };
  return rpc("fiyat_satir_kaydet", { p_liste: lid, p_satirlar: satirlar }, { islem }, `${satirlar.length} fiyat kaydedildi`);
}
export async function fiyatYururluk(lid: number, f: Form): Promise<Sonuc> {
  return rpc("fiyat_liste_yururluge_al", { p_liste: lid }, f, "Liste yürürlüğe girdi. Yeni hakedişler bu fiyatları kullanır");
}
export async function fiyatSil(lid: number, f: Form): Promise<Sonuc> {
  return rpc("fiyat_liste_sil", { p_liste: lid }, f, "Taslak silindi");
}

/** Bir bölümdeki tek satır, aynı kalemin birden çok parçasını (adımını) kapsayabilir. `en`: o adımda şu an bildirilebilecek miktar. */
export type AdimPay = { id: number; en: number; biten: number };
// Her adımın kendi işlem numarası, pencerenin işlem numarasından türetilir: aynı gönderim tekrar gelirse hiçbir adım iki kez ilerlemez.
const altIslem = (islem: string, adim: number) => {
  const h = createHash("sha1").update(`${islem}:${adim}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};
const miktarOku = (v: string | undefined): bigint | string => { const m = oku(v ?? "", MIKTAR); return m.tip === "hata" ? m.neden : m.tip === "bos" || m.v <= 0n ? "Miktarı yaz." : m.v; };

/** Bölümde biten miktarı bildirir. Miktar, parça sırasıyla adımlara dağıtılır; sınırı veritabanı ayrıca denetler. */
export async function adimMiktarBildir(adimlar: AdimPay[], f: Form): Promise<Sonuc> {
  const m = miktarOku(f.miktar);
  if (typeof m === "string") return { hata: m };
  const sinir = topla(adimlar.map((a) => sayidan(a.en, MIKTAR) ?? 0n));
  if (m > sinir) return { hata: `Şu an en çok ${yaz(sinir, MIKTAR)} bildirilebilir.` };
  const sb = await sunucuSb(), islem = uuid(f.islem);
  let kalan = m;
  for (const a of adimlar) {
    const en = sayidan(a.en, MIKTAR) ?? 0n;
    if (kalan <= 0n) break;
    if (en <= 0n) continue;
    const pay = kalan < en ? kalan : en;
    const { error } = await sb.rpc("adim_miktar_bildir", { p_adim: a.id, p_miktar: sayiya(pay, MIKTAR), p_islem: altIslem(islem, a.id) });
    if (error) { revalidatePath("/", "layout"); return { hata: kalan < m ? `${yaz(m - kalan, MIKTAR)} bildirildi, kalanı yazılamadı. ${cevir(error)}` : cevir(error) }; }
    kalan -= pay;
  }
  revalidatePath("/", "layout");
  return { mesaj: `${yaz(m, MIKTAR)} bildirildi` };
}

/** Yanlış bildirilen miktarı geri alır (üretim müdürü ve yönetici). Son bildirilen parçadan başlar; neden zorunludur. */
export async function adimMiktarGeriAl(adimlar: AdimPay[], f: Form): Promise<Sonuc> {
  const m = miktarOku(f.miktar);
  if (typeof m === "string") return { hata: m };
  if (!bos(f.neden)) return { hata: "Neden geri alındığını yaz." };
  const sinir = topla(adimlar.map((a) => sayidan(a.biten, MIKTAR) ?? 0n));
  if (m > sinir) return { hata: `En çok ${yaz(sinir, MIKTAR)} geri alınabilir.` };
  const sb = await sunucuSb(), islem = uuid(f.islem);
  let kalan = m;
  for (const a of [...adimlar].reverse()) {
    const var_ = sayidan(a.biten, MIKTAR) ?? 0n;
    if (kalan <= 0n) break;
    if (var_ <= 0n) continue;
    const pay = kalan < var_ ? kalan : var_;
    const { error } = await sb.rpc("adim_miktar_geri_al", { p_adim: a.id, p_miktar: sayiya(pay, MIKTAR), p_neden: f.neden.trim(), p_islem: altIslem(islem, a.id) });
    if (error) { revalidatePath("/", "layout"); return { hata: kalan < m ? `${yaz(m - kalan, MIKTAR)} geri alındı, kalanı alınamadı. ${cevir(error)}` : cevir(error) }; }
    kalan -= pay;
  }
  revalidatePath("/", "layout");
  return { mesaj: `${yaz(m, MIKTAR)} geri alındı` };
}

/** Ek Kalem penceresinden gelen birden çok ürün. Önce hepsi doğrulanır, sonra sırayla eklenir; her ürünün kendi işlem numarası vardır. */
export async function ekKalemler(sid: number, onayli: boolean, kalemler: { urun: number; miktar: string }[], neden: string, islem: string): Promise<Sonuc> {
  if (!kalemler.length) return { hata: "Ürün seç." };
  if (onayli && !bos(neden)) return { hata: "Neden yazman gerekli." };
  const K: { urun: number; miktar: number }[] = [];
  for (const k of kalemler) {
    const m = oku(k.miktar, MIKTAR);
    if (m.tip === "hata") return { hata: m.neden };
    if (m.tip === "bos" || m.v <= 0n) return { hata: "Her ürünün miktarı sıfırdan büyük olmalı." };
    K.push({ urun: k.urun, miktar: sayiya(m.v, MIKTAR) });
  }
  const kok = uuid(islem);
  let eklenen = 0, eksik = 0, acildi = false;
  for (const k of K) {
    const r = await ekKalem(sid, onayli, { urun: String(k.urun), miktar: String(k.miktar), neden, islem: altIslem(kok, k.urun) });
    if (r.hata) return { hata: eklenen ? `${eklenen} kalem eklendi, kalanı eklenemedi. ${r.hata}` : r.hata };
    eklenen++;
    if (/eksik/.test(r.mesaj ?? "")) eksik++;
    if (/yeniden açıldı/.test(r.mesaj ?? "")) acildi = true;
  }
  return { mesaj: `${eklenen} kalem eklendi${acildi ? ", sipariş yeniden açıldı" : ""}${eksik ? `. ${eksik} üründe stok eksiği var` : ""}` };
}

/** Fiyatları doğrudan kaydeder. Geçmişi veritabanı tutar: gün değiştiyse eski fiyatlar kapanan listede kalır. */
export async function fiyatGuncelle(musteri: number, katalog: string, satirlar: FiyatSatir[], islem: string): Promise<Sonuc> {
  if (!satirlar.length) return { hata: "Değişen fiyat yok." };
  if (satirlar.some((x) => x.birim_fiyat != null && (!Number.isFinite(x.birim_fiyat) || x.birim_fiyat < 0))) return { hata: "Fiyat sıfır ya da daha büyük bir sayı olmalı." };
  return rpc("fiyat_guncelle", { p_musteri: musteri, p_katalog: katalog, p_satirlar: satirlar }, { islem }, `${satirlar.length} fiyat kaydedildi`);
}

/**
 * Elle ilerletme: kalemi seçilen bölüme alır. Hedef bölümden önceki bütün adımlar, kalan miktarlarıyla bitmiş sayılır
 * (`hedef` boşsa kalemin tamamı hazır olur). Her adım ayrı kayıt düşer; üretim müdürü ve yönetici yapar.
 */
export async function adimElleIlerlet(kalem: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data: rol } = await sb.rpc("rol");
  if (rol !== "uretim_mudur" && rol !== "yonetici") return { hata: "Elle ilerletmeyi üretim müdürü ya da yönetici yapar." };
  const hedef = f.hedef === "son" ? Infinity : Number(f.hedef);
  if (!f.hedef || Number.isNaN(hedef)) return { hata: "Hangi bölüme alınacağını seç." };
  const { data, error } = await sb.from("parca").select("id,no,miktar,durum,adim(id,sira,durum,biten)").is("iptal_at", null).eq("kalem_id", kalem).order("no");
  if (error) return { hata: cevir(error) };
  const kok = uuid(f.islem);
  let n = 0;
  for (const p of (data ?? []) as { miktar: number; durum: string; adim: { id: number; sira: number; durum: string; biten: number }[] }[]) {
    if (p.durum !== "bekliyor" && p.durum !== "uretimde") continue;
    for (const a of [...p.adim].sort((x, y) => x.sira - y.sira)) {
      if (a.sira >= hedef) break;
      const kalan = (sayidan(p.miktar, MIKTAR) ?? 0n) - (sayidan(a.biten, MIKTAR) ?? 0n);
      if (a.durum === "bitti" || kalan <= 0n) continue;
      const r = await sb.rpc("adim_miktar_bildir", { p_adim: a.id, p_miktar: sayiya(kalan, MIKTAR), p_islem: altIslem(kok, a.id) });
      if (r.error) { revalidatePath("/", "layout"); return { hata: n ? `${n} adım ilerletildi, kalanı yapılamadı. ${cevir(r.error)}` : cevir(r.error) }; }
      n++;
    }
  }
  revalidatePath("/", "layout");
  return n ? { mesaj: f.hedef === "son" ? "Kalem hazır olarak işaretlendi" : "Kalem seçilen bölüme alındı" } : { hata: "İlerletilecek adım yok; kalem zaten o bölümde ya da ileride." };
}

// ───────── Sevkiyat

export type SevkHazirlik = { hata?: string; parcalar: { id: number; no: number; kalem: number; kod: string; ad: string }[]; stok: { kalem: number; kod: string; ad: string; birim: string; ayrilan: number }[]; stoksuz?: { kod: string; ad: string; birim: string; eksik: number }[]; teslim: string | null; ekip: string | null };
/** Sevk Et penceresi açılırken okunur: sevke hazır parçalar, stoktan ayrılmış hazır ürünler ve montaj ekibi. */
export async function sevkHazirlik(sid: number): Promise<SevkHazirlik> {
  const sb = await sunucuSb();
  const [P, KH, S, M] = await Promise.all([
    sb.from("parca").select("id,no,kalem!inner(id,siparis_id,urun(kod,ad))").is("iptal_at", null).eq("kalem.siparis_id", sid).eq("durum", "hazir").order("id"),
    sb.from("kalem").select("id,miktar,birim,urun(kod,ad)").eq("siparis_id", sid).eq("tur", "hazir").order("id"),
    sb.from("siparis").select("teslim").eq("id", sid).maybeSingle(),
    sb.from("montaj_isi").select("ekip(ad)").eq("siparis_id", sid).maybeSingle(),
  ]);
  if (P.error) return { hata: cevir(P.error), parcalar: [], stok: [], teslim: null, ekip: null };
  type U = { kod: string; ad: string } | null;
  const kalemler = (KH.data ?? []) as unknown as { id: number; miktar: number; birim: string; urun: U }[];
  const kalan = new Map<number, number>(), cikan = new Map<number, number>();
  if (kalemler.length) {
    const H = await sb.from("stok_hareket").select("kalem_id,tip,miktar").in("kalem_id", kalemler.map((k) => k.id));
    for (const h of (H.data ?? []) as { kalem_id: number; tip: string; miktar: number }[]) kalan.set(h.kalem_id, (kalan.get(h.kalem_id) ?? 0) + (h.tip === "ayir" ? +h.miktar : h.tip === "ayir_iptal" || h.tip === "cikis" ? -h.miktar : 0));
    for (const h of (H.data ?? []) as { kalem_id: number; tip: string; miktar: number }[]) if (h.tip === "cikis") cikan.set(h.kalem_id, (cikan.get(h.kalem_id) ?? 0) + +h.miktar);
  }
  return {
    parcalar: ((P.data ?? []) as unknown as { id: number; no: number; kalem: { id: number; urun: U } }[]).map((p) => ({ id: p.id, no: p.no, kalem: p.kalem.id, kod: p.kalem.urun?.kod ?? "", ad: p.kalem.urun?.ad ?? "Parça" })),
    stok: kalemler.filter((k) => (kalan.get(k.id) ?? 0) > 0).map((k) => ({ kalem: k.id, kod: k.urun?.kod ?? "", ad: k.urun?.ad ?? "", birim: k.birim, ayrilan: kalan.get(k.id)! })),
    // Hazır ürün stok ayrılmadan sevk edilmez: gitmemiş ve ayrılmış stoğu olmayan kalemler ekranda adıyla söylenir.
    stoksuz: kalemler.map((k) => ({ kod: k.urun?.kod ?? "", ad: k.urun?.ad ?? "", birim: k.birim, eksik: +k.miktar - (cikan.get(k.id) ?? 0) - Math.max(0, kalan.get(k.id) ?? 0) })).filter((k) => k.eksik > 0),
    teslim: (S.data as { teslim: string | null } | null)?.teslim ?? null,
    ekip: (M.data as unknown as { ekip: { ad: string } | null } | null)?.ekip?.ad ?? null,
  };
}
/** Seçilen parçaları ve stoktan giden ürünleri sevk eder. Montajlı iş, ekibi atanmadan sevk edilmez. */
export type AracBilgi = { plaka?: string; sofor?: string; not?: string };
export async function sevkEt(sid: number, parcalar: number[], stok: Record<number, string>, islem: string, arac: AracBilgi = {}): Promise<Sonuc & { yol?: string }> {
  const hazir: Record<number, number> = {};
  for (const [k, v] of Object.entries(stok)) {
    const m = oku(v, MIKTAR);
    if (m.tip === "hata") return { hata: m.neden };
    if (m.tip === "sayi" && m.v > 0n) hazir[+k] = sayiya(m.v, MIKTAR);
  }
  if (!parcalar.length && !Object.keys(hazir).length) return { hata: "Yüklenecek parça seç." };
  const sb = await sunucuSb();
  const [S, M] = await Promise.all([sb.from("siparis").select("teslim").eq("id", sid).maybeSingle(), sb.from("montaj_isi").select("ekip_id").eq("siparis_id", sid).maybeSingle()]);
  if ((S.data as { teslim: string } | null)?.teslim === "montajli" && !(M.data as { ekip_id: number | null } | null)?.ekip_id) return { hata: "Montajlı iş, montaj ekibi atanmadan sevk edilmez. Önce Montaj ekranından ekip ata." };
  // Plaka, şoför ve not isteğe bağlı; boşsa veritabanına boş gider. Plaka büyük harfle, boşluklar tekleştirilir.
  const temiz = (x: string | undefined, n: number) => (x ?? "").replace(/\s+/g, " ").trim().slice(0, n) || null;
  const r = await rpc("sevk_olustur", { p_siparis: sid, p_parcalar: parcalar, p_hazir: hazir, p_plaka: temiz(arac.plaka, 20)?.toLocaleUpperCase("tr") ?? null, p_sofor: temiz(arac.sofor, 80), p_not: temiz(arac.not, 500) }, { islem }, `${parcalar.length + Object.keys(hazir).length} kalem sevk edildi`);
  if (r.hata) return r;
  // Kayıttan sonra sevk listesi istenirse yazdırılabilsin diye yeni sevkin adresi döner.
  const son = await sb.from("sevk").select("id").eq("siparis_id", sid).order("id", { ascending: false }).limit(1).maybeSingle();
  return { ...r, yol: son.data ? `/sevk/liste/${(son.data as { id: number }).id}` : undefined };
}

// ───────── Sevk ve Montaj Planı

const PLAN_ALAN = ["proje_turu", "aciklama", "ekip", "sevk_plan", "randevu", "plan_bitis"] as const;
export type PlanAlan = (typeof PLAN_ALAN)[number];
/** Plan tablosunda tek hücre. Boş değer alanı temizler. Yetki ve tutarlılık kontrolü veritabanı fonksiyonundadır. */
export async function planYaz(sid: number, alan: PlanAlan, deger: string, islem: string): Promise<Sonuc> {
  if (!PLAN_ALAN.includes(alan)) return { hata: "Alan tanımsız." };
  const d = deger.trim();
  if ((alan === "sevk_plan" || alan === "randevu" || alan === "plan_bitis") && d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { hata: "Tarihi gün.ay.yıl olarak seç." };
  if (alan === "ekip" && d && !/^\d+$/.test(d)) return { hata: "Ekip seç." };
  return rpc("plan_yaz", { p_siparis: sid, p_alan: alan, p_deger: d }, { islem }, "Kaydedildi");
}
/** Plan onay akışı: montaj planı sevke gönderir, sevkiyat onaylar ya da sebep yazarak geri çevirir. Yetki veritabanı işlevindedir. */
export async function planDurumDegis(sid: number, adim: "gonder" | "onayla" | "geri", f: Form): Promise<Sonuc> {
  if (adim === "geri" && !bos(f.neden)) return { hata: "Neden geri çevirdiğini yaz." };
  return rpc("plan_durum_degis", { p_siparis: sid, p_adim: adim, p_not: adim === "geri" ? f.neden.trim() : null }, f,
    adim === "gonder" ? "Plan onaya gönderildi" : adim === "onayla" ? "Plan onaylandı, programa girdi" : "Plan geri gönderildi, montaja bildirildi");
}
/** Ekibi ve hedeflenen tarihi yazılmış taslak planları sırayla onaya gönderir; ilk hatada durur ve kaçının gittiğini söyler. */
export async function planTopluGonder(sidler: number[], f: Form): Promise<Sonuc> {
  if (!sidler.length || sidler.length > 300 || sidler.some((x) => !Number.isInteger(x))) return { hata: "Gönderilecek plan yok." };
  let n = 0;
  for (const sid of sidler) {
    const r = await planDurumDegis(sid, "gonder", { islem: uuid(`${f.islem}-${sid}`) });
    if (r.hata) return { hata: `${n} plan gönderildi, sonra durdu. ${r.hata}` };
    n++;
  }
  return { mesaj: `${n} plan onaya gönderildi` };
}
/** Seçilen işleri tek seferde plana alır: ekip, sevk günü ve montaj hedefi hepsine yazılır. Onaylayan yazıyorsa plan hemen
 * programa girer; sevkiyat ve montaj yazıyorsa aynı adımda onaya gider. */
export async function planaAl(sidler: number[], f: Form): Promise<Sonuc> {
  const S = [...new Set(sidler)], gun = (g?: string) => /^\d{4}-\d{2}-\d{2}$/.test(g ?? "");
  if (!S.length || S.length > 100 || S.some((x) => !Number.isInteger(x))) return { hata: "Plana alınacak iş seç." };
  if (!/^\d+$/.test(f.ekip ?? "")) return { hata: "Ekip seç." };
  if (!gun(f.sevk) || !gun(f.randevu)) return { hata: "Sevk gününü ve montaj hedefini seç." };
  if (f.randevu < f.sevk) return { hata: "Montaj hedefi sevk gününden önce olamaz." };
  let n = 0;
  for (const sid of S) {
    for (const [alan, deger] of [["ekip", f.ekip], ["sevk_plan", f.sevk], ["randevu", f.randevu]] as [PlanAlan, string][]) {
      const r = await planYaz(sid, alan, deger, uuid(`${f.islem}-${sid}-${alan}`));
      if (r.hata) return { hata: `${n} iş plana alındı, sonra durdu. ${r.hata}` };
    }
    n++;
  }
  const sb = await sunucuSb();
  const { data } = await sb.from("montaj_isi").select("siparis_id,plan_durum").in("siparis_id", S);
  const gidecek = ((data ?? []) as { siparis_id: number; plan_durum: string | null }[]).filter((x) => x.plan_durum === "taslak" || x.plan_durum === "geri_cevrildi").map((x) => x.siparis_id);
  if (gidecek.length) {
    const r = await planTopluGonder(gidecek, { islem: uuid(`${f.islem}-onay`) });
    if (r.hata) return { hata: `İşler plana alındı ama onaya gönderilemedi. ${r.hata}` };
  }
  return { mesaj: `${n} iş plana alındı${gidecek.length ? ", onaya gönderildi" : ""}` };
}
/** Excel'den yapıştırılan satırları sırayla yazar; ilk hatada durur ve kaçıncı satırda kaldığını söyler. */
export async function planAktar(L: { sid: number; alan: PlanAlan; deger: string; islem: string }[]): Promise<Sonuc> {
  if (!L.length) return { hata: "Aktarılacak değişiklik yok." };
  if (L.length > 600) return { hata: "Tek seferde en çok 100 satır aktarılır." };
  let n = 0;
  for (const x of L) {
    const r = await planYaz(x.sid, x.alan, x.deger, x.islem);
    if (r.hata) return { hata: `${n} değişiklik yazıldı, sonra durdu: ${r.hata}` };
    n++;
  }
  return { mesaj: `${n} değişiklik yazıldı` };
}

// ───────── Montaj

/** Montaj ekibini ve randevu gününü yazar. */
export async function montajEkipAta(sid: number, f: Form): Promise<Sonuc> {
  if (!+f.ekip) return { hata: "Ekip seç." };
  const sb = await sunucuSb();
  const { data, error } = await sb.from("montaj_isi").update({ ekip_id: +f.ekip, randevu: bos(f.randevu), arac: bos(f.arac) }).eq("siparis_id", sid).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Bu siparişin montaj kaydı yok ya da kapanmış; ekip atanamadı." };
  revalidatePath("/", "layout");
  return { mesaj: "Montaj ekibi kaydedildi" };
}
/** Bir ildeki (ya da seçilen) birden çok işi tek seferde aynı ekibe verir; gün girilmişse hepsine yazılır, girilmemişse eski günler korunur. */
export async function montajTopluAta(sids: number[], f: Form): Promise<Sonuc> {
  if (!+f.ekip) return { hata: "Ekip seç." };
  if (!sids.length) return { hata: "Atanacak iş yok." };
  const sb = await sunucuSb();
  const deger: Record<string, unknown> = { ekip_id: +f.ekip };
  if (bos(f.randevu)) deger.randevu = f.randevu;
  const { data, error } = await sb.from("montaj_isi").update(deger).in("siparis_id", sids).is("kapandi_at", null).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Bu işlerin açık montaj kaydı yok; ekip atanamadı." };
  revalidatePath("/", "layout");
  return { mesaj: `${data.length} iş ekibe atandı` };
}
/** Ekibin sahaya çıktığı günü işaretler (bugün). */
export async function montajSahaya(sid: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data, error } = await sb.from("montaj_isi").update({ sahada_bas: bos(f.gun) ?? new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }) }).eq("siparis_id", sid).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Montaj kaydı bulunamadı." };
  revalidatePath("/", "layout");
  return { mesaj: "Ekip sahaya çıktı" };
}
export async function montajKapat(sid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.ta)) return { hata: "Teslim alan kişinin adını yaz." };
  return rpc("montaj_kapat", { p_siparis: sid, p_teslim_alan: f.ta.trim() }, f, "Montaj kapandı, sipariş hakedişe düştü");
}
/** Montajda "Bitti": ziyaret, teslim alan ve tutanak istemeden kapatır. Montaj ve yönetici. */
export async function montajBitti(sid: number, f: Form): Promise<Sonuc> {
  return rpc("montaj_bitti", { p_siparis: sid }, f, "Montaj bitti, sipariş hakedişe düştü");
}
/** Seçilen montajları sırayla kapatır. Kapanmayan işi atlar ve nedenini söyler; biri takılınca kalanlar durmaz. */
export async function montajTopluBitti(L: { sid: number; no: string }[], islem: string): Promise<{ biten: number; kalan: { no: string; neden: string }[] }> {
  const sb = await sunucuSb(), kok = uuid(islem), kalan: { no: string; neden: string }[] = [];
  let biten = 0;
  for (const x of L.slice(0, 15)) {
    if (!Number.isInteger(x.sid)) continue;
    const { error } = await sb.rpc("montaj_bitti", { p_siparis: x.sid, p_islem: altIslem(kok, x.sid) });
    if (error) kalan.push({ no: x.no, neden: cevir(error) }); else biten++;
  }
  revalidatePath("/", "layout");
  return { biten, kalan };
}
export async function montajMasraf(isi: number, f: Form): Promise<Sonuc> {
  const t = oku(f.tutar ?? "", PARA);
  if (t.tip !== "sayi" || t.v <= 0n) return { hata: t.tip === "hata" ? t.neden : "Tutarı yaz." };
  const sb = await sunucuSb();
  const { data: ben } = await sb.rpc("kisi_id");
  const { error } = await sb.from("montaj_masraf").insert({ montaj_isi_id: isi, tarih: bos(f.tarih), tur: f.tur || "Diğer", tutar: sayiya(t.v, PARA), aciklama: bos(f.aciklama), kisi_id: ben ?? null });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Masraf kaydedildi" };
}

// ───────── Ürün kartları

const TURLER = ["uretim", "hazir", "hizmet"], BIRIMLER = ["adet", "takim", "m2", "mtul", "km", "is"];
export async function urunEkle(f: Form): Promise<Sonuc & { id?: number }> {
  if (!bos(f.kod) || !bos(f.ad)) return { hata: "Kod ve ürün adı gerekli." };
  if (!TURLER.includes(f.tur) || !BIRIMLER.includes(f.birim)) return { hata: "Tür ve birim seç." };
  const sb = await sunucuSb();
  const { data, error } = await sb.from("urun").insert({ kod: f.kod.trim(), ad: f.ad.trim(), katalog: bos(f.katalog), tur: f.tur, birim: f.birim, aktif: true }).select("id").single();
  if (error) return { hata: error.code === "23505" ? "Bu kodla bir ürün kartı zaten var." : cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Ürün kartı açıldı", id: data.id };
}
export async function urunGuncelle(id: number, f: Form): Promise<Sonuc> {
  if (!bos(f.ad)) return { hata: "Ürün adı gerekli." };
  if (!BIRIMLER.includes(f.birim)) return { hata: "Birim seç." };
  const sb = await sunucuSb();
  const { data, error } = await sb.from("urun").update({ ad: f.ad.trim(), katalog: bos(f.katalog), birim: f.birim, olcu: bos(f.olcu), malzeme: bos(f.malzeme), boya: bos(f.boya), isikli: f.isikli === "evet" }).eq("id", id).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Ürün kartını değiştirme yetkin yok." };
  revalidatePath("/", "layout");
  return { mesaj: "Ürün kartı kaydedildi" };
}
/** Ürünün türünü tek adımda değiştirir. Hizmet ya da hazır ürün olunca rota silinir, siparişlerdeki başlanmamış atölye adımları kalkar. */
export async function urunTurDegis(id: number, tur: string, f: Form): Promise<Sonuc> {
  if (!TURLER.includes(tur)) return { hata: "Tür seç." };
  return rpc("urun_tur_degis", { p_urun: id, p_tur: tur }, f, (d) => {
    const n = Number((d as { kalkan_adim?: number } | null)?.kalkan_adim ?? 0);
    const ad = tur === "hizmet" ? "Hizmet ürünü oldu" : tur === "hazir" ? "Hazır ürün oldu" : "Üretim ürünü oldu";
    return n ? `${ad}. ${n} atölye adımı kalktı` : ad;
  });
}
export async function urunAktif(id: number, aktif: boolean): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data, error } = await sb.from("urun").update({ aktif }).eq("id", id).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Ürün kartını değiştirme yetkin yok." };
  revalidatePath("/", "layout");
  return { mesaj: aktif ? "Ürün yeniden kullanıma açıldı" : "Ürün kullanımdan kaldırıldı" };
}
/** Ürünün rotasını baştan yazar. Açık siparişlerin rotası değişmez; yeni onaylanan siparişler bu rotayı alır. Yazım yarıda kalırsa eski rota geri konur. */
export async function urunRotaKaydet(id: number, rota: { bolum: number; dk: string }[]): Promise<Sonuc> {
  const satir: { urun_id: number; sira: number; bolum_id: number; plan_dk: number | null }[] = [];
  for (const [i, r] of rota.entries()) {
    const d = oku(r.dk, MIKTAR);
    if (d.tip === "hata") return { hata: `${i + 1}. adımın süresi okunamadı. ${d.neden}` };
    if (!Number.isInteger(r.bolum)) return { hata: `${i + 1}. adımın bölümünü seç.` };
    satir.push({ urun_id: id, sira: i + 1, bolum_id: r.bolum, plan_dk: d.tip === "sayi" && d.v > 0n ? sayiya(d.v, MIKTAR) : null });
  }
  const sb = await sunucuSb();
  const eski = ((await sb.from("urun_rota").select("urun_id,sira,bolum_id,plan_dk,tahmini").eq("urun_id", id)).data ?? []) as Record<string, unknown>[];
  const sil = await sb.from("urun_rota").delete().eq("urun_id", id);
  if (sil.error) return { hata: cevir(sil.error) };
  if (satir.length) {
    const yaz_ = await sb.from("urun_rota").insert(satir);
    if (yaz_.error) { if (eski.length) await sb.from("urun_rota").insert(eski); return { hata: cevir(yaz_.error) + " Eski rota geri kondu." }; }
  }
  const toplam = satir.reduce((a, x) => a + (x.plan_dk ?? 0), 0);
  await sb.from("urun").update({ toplam_sure_dk: toplam || null }).eq("id", id);
  revalidatePath("/", "layout");
  return { mesaj: satir.length ? `Rota kaydedildi: ${satir.length} bölüm` : "Rota boşaltıldı" };
}

// ───────── Depo

export async function malzemeEkle(f: Form): Promise<Sonuc> {
  if (!bos(f.kod) || !bos(f.ad) || !bos(f.birim)) return { hata: "Kod, ad ve birim gerekli." };
  const mn = oku(f.min ?? "", MIKTAR);
  if (mn.tip === "hata") return { hata: mn.neden };
  const sb = await sunucuSb();
  const { error } = await sb.from("malzeme").insert({ kod: f.kod.trim(), ad: f.ad.trim(), grup: f.grup === "sarf" ? "sarf" : "hammadde", birim: f.birim.trim(), min_stok: mn.tip === "sayi" ? sayiya(mn.v, MIKTAR) : null, aktif: true });
  if (error) return { hata: error.code === "23505" ? "Bu kodla bir malzeme zaten var." : cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: "Malzeme kartı açıldı" };
}
/** Malzeme girişi, çıkışı ya da sayım. Sayımda yazılan miktar eldeki miktarın yerine geçer. */
export async function malzemeIslem(malzeme: number, tip: "giris" | "cikis" | "sayim", f: Form): Promise<Sonuc> {
  const m = oku(f.miktar ?? "", MIKTAR);
  if (m.tip === "hata") return { hata: m.neden };
  if (m.tip === "bos" || (tip !== "sayim" && m.v <= 0n)) return { hata: "Miktarı yaz." };
  return rpc("malzeme_islem", { p_malzeme: malzeme, p_tip: tip, p_miktar: sayiya(m.v, MIKTAR), p_siparis: null, p_aciklama: bos(f.aciklama), p_satin: null }, f, tip === "giris" ? "Giriş kaydedildi" : tip === "cikis" ? "Çıkış kaydedildi" : "Sayım kaydedildi");
}

// ───────── Takvim

export type TakvimTip = "survey" | "sevk" | "montaj" | "ic" | "gorev";
const gunMu = (v: string | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
/**
 * Takvimde bir işin tarihini değiştirir ya da tarihi olmayan işe tarih verir. `ref` sipariş numarasıdır; görevde görevin kendisi.
 * Müşteri termini buradan değişmez. Kimin neyi değiştirebileceğini veritabanı denetler.
 */
export async function takvimTasi(tip: TakvimTip, ref: number, f: Form): Promise<Sonuc> {
  if (!gunMu(f.gun)) return { hata: "Tarih seç." };
  const sb = await sunucuSb();
  if (tip === "ic") {
    if (!bos(f.neden)) return { hata: "İç termin neden değişiyor, yaz." };
    return rpc("ic_termin_degistir", { p_siparis: ref, p_tarih: f.gun, p_neden: f.neden.trim() }, f, "İç termin değişti");
  }
  if (tip === "sevk") return planYaz(ref, "sevk_plan", f.gun, f.islem ?? crypto.randomUUID());
  if (tip === "survey") {
    // Günü değişen surveyin saati ve ekibi korunur; ilk kez planlanıyorsa saat 09:00 yazılır.
    const { data } = await sb.from("survey").select("tarih,ekip_id").eq("siparis_id", ref).maybeSingle();
    const eski = data as { tarih: string | null; ekip_id: number | null } | null;
    const saat = /^\d{2}:\d{2}$/.test(f.saat ?? "") ? f.saat : eski?.tarih ? new Date(eski.tarih).toLocaleTimeString("sv-SE", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" }) : "09:00";
    return rpc("survey_planla", { p_siparis: ref, p_tarih: `${f.gun}T${saat}:00+03:00`, p_ekip: eski?.ekip_id ?? null }, f, "Survey planlandı");
  }
  const { data, error } = tip === "montaj"
    ? await sb.from("montaj_isi").update({ randevu: f.gun }).eq("siparis_id", ref).neq("durum", "kapandi").select("id")
    : await sb.from("gorev").update({ tarih: f.gun }).eq("id", ref).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: tip === "montaj" ? "Montaj randevusunu yalnız yönetici ve montaj sorumlusu değiştirir; iş kapanmış da olabilir." : "Görevi yalnız yönetici ve satış değiştirir." };
  revalidatePath("/", "layout");
  return { mesaj: tip === "montaj" ? "Montaj randevusu kaydedildi" : "Görev taşındı" };
}

const GOREV_TIP = ["arama", "survey", "montaj", "termin", "diger"];
export async function gorevEkle(f: Form): Promise<Sonuc> {
  if (!bos(f.baslik)) return { hata: "Görevi yaz." };
  if (!gunMu(f.gun)) return { hata: "Tarih seç." };
  const sb = await sunucuSb();
  let siparis: number | null = null;
  if (bos(f.no)) {
    const no = f.no.trim().toLocaleUpperCase("tr").replace(/^(\d)/, "SIP-$1");
    const { data } = await sb.from("siparis").select("id").eq("no", no).maybeSingle();
    if (!data) return { hata: `${no} numaralı sipariş bulunamadı.` };
    siparis = (data as { id: number }).id;
  }
  const { data, error } = await sb.from("gorev").insert({ baslik: f.baslik.trim().slice(0, 120), tarih: f.gun, tip: GOREV_TIP.includes(f.tip) ? f.tip : "diger", atanan_id: +f.kisi || null, siparis_id: siparis }).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Görevi yalnız yönetici ve satış ekler." };
  revalidatePath("/", "layout");
  return { mesaj: "Görev eklendi" };
}
export async function gorevBitir(id: number, _f: Form): Promise<Sonuc> { // eslint-disable-line @typescript-eslint/no-unused-vars
  const sb = await sunucuSb();
  const { data, error } = await sb.from("gorev").update({ yapildi: true }).eq("id", id).select("id");
  if (error) return { hata: cevir(error) };
  if (!data?.length) return { hata: "Görevi yalnız yönetici ve satış kapatır." };
  revalidatePath("/", "layout");
  return { mesaj: "Görev tamamlandı" };
}

/**
 * Atölye: siparişin bir bölümde bekleyen bütün kalemlerini bitmiş bildirir; kalemler sıradaki bölüme geçer.
 * Her kalemin bildirimi kendi işlem numarasıyla gider; yetkiyi ve sınırı veritabanı denetler.
 */
export async function siparisBolumBitir(sid: number, bolum: number, islem: string): Promise<Sonuc> {
  const { uretimKalemleri } = await import("@/lib/uretim");
  const sb = await sunucuSb();
  const K = await uretimKalemleri(sb, sid);
  const isler = K.map((k) => ({ k, r: k.rota.find((r) => r.yap > 0n && r.bolum === bolum) })).filter((x) => x.r);
  if (!isler.length) return { hata: "Bu bölümde bitirilecek kalem kalmamış; sayfayı yenile." };
  const kok = uuid(islem);
  let n = 0;
  for (const { k, r } of isler) {
    const sonuc = await adimMiktarBildir(r!.adimlar, { miktar: kutu(r!.yap, MIKTAR), islem: altIslem(kok, k.id) });
    if (sonuc.hata) return { hata: n ? `${n} kalem geçti, kalanı geçemedi. ${sonuc.hata}` : sonuc.hata };
    n++;
  }
  return { mesaj: `${n} kalem sıradaki bölüme geçti` };
}

/** Planı Onayla: seçilen siparişlerin son üretim günü "hazır olacağı gün" olarak kilitlenir, Sevkiyat ve Montaj'a bildirilir. */
export async function planOnayla(ids: number[], islem: string): Promise<Sonuc> {
  if (!ids.length) return { hata: "Onaylanacak sipariş seç." };
  const sb = await sunucuSb();
  const { data, error } = await sb.rpc("plan_onayla", { p_siparisler: ids, p_islem: uuid(islem) });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  const d = data as { adet?: number; gec?: number } | null;
  return { mesaj: `${d?.adet ?? ids.length} siparişin planı onaylandı${d?.gec ? `, ${d.gec} tanesi termini aşıyor` : ""}` };
}

/** Onaylı planı kaymış siparişler: neden yazılana kadar Sevkiyat eski günü görür. */
export async function planOnayKontrol(ids: number[]): Promise<PlanKaydi[]> {
  const sb = await sunucuSb(), L: PlanKaydi[] = [];
  for (const id of [...new Set(ids)]) {
    const { data } = await sb.rpc("plan_onay_kaydir", { p_siparis: id, p_neden: null, p_islem: crypto.randomUUID() });
    const d = data as { neden_gerek?: boolean; no?: string; eski?: string; yeni?: string | null; sevk_plan?: string | null; randevu?: string | null } | null;
    if (d?.neden_gerek) L.push({ id, no: d.no ?? "", eski: d.eski ?? "", yeni: d.yeni ?? null, sevk_plan: d.sevk_plan ?? null, randevu: d.randevu ?? null });
  }
  return L;
}

/** Kaymış onaylı planı nedenle birlikte yazar; Sevkiyat, Montaj ve satış sorumlusu bildirim alır. */
export async function planOnayKaydir(ids: number[], neden: string, islem: string): Promise<Sonuc> {
  if (neden.trim().length < 3) return { hata: "Nedenini yaz." };
  const sb = await sunucuSb(), kok = uuid(islem);
  for (const [i, id] of ids.entries()) {
    const { error } = await sb.rpc("plan_onay_kaydir", { p_siparis: id, p_neden: neden.trim(), p_islem: altIslem(kok, i * 100000 + id) });
    if (error) { revalidatePath("/", "layout"); return { hata: cevir(error) }; }
  }
  revalidatePath("/", "layout");
  return { mesaj: "Yeni gün yazıldı, ekiplere bildirildi" };
}

/**
 * Plan Tahtası: bir siparişin ya da bir çubuğun bütün kartlarını tek seferde taşır.
 * Her kart kendi işlem numarasıyla gider; biri hata verirse o ana kadar taşınanlar kalır ve hangisinde durduğu söylenir.
 */
export async function planToplu(L: { kalem: number; bolum: number; sira: number; kaynak: string | null; hedef: string | null; adet: number }[], islem: string): Promise<Sonuc> {
  if (!L.length) return { hata: "Taşınacak parça yok." };
  const sb = await sunucuSb(), kok = uuid(islem);
  let n = 0, parca = 0;
  for (const [i, k] of L.entries()) {
    const { data, error } = await sb.rpc("plan_tasi", { p_kalem: k.kalem, p_bolum: k.bolum, p_sira: k.sira, p_kaynak: k.kaynak, p_hedef: k.hedef, p_adet: k.adet, p_islem: altIslem(kok, i * 100000 + k.kalem) });
    if (error) { revalidatePath("/", "layout"); return { hata: n ? `${n} adım planlandı, kalanı planlanamadı. ${cevir(error)}` : cevir(error) }; }
    n++; parca += (data as { adet?: number } | null)?.adet ?? k.adet;
  }
  revalidatePath("/", "layout");
  return { mesaj: L.every((k) => k.hedef === null) ? `${parca} parça havuza alındı` : `${parca} parça planlandı` };
}

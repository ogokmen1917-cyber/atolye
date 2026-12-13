"use server";
// Satış işlemleri. Her biri kullanıcının kendi oturumuyla çalışır; rol kontrolünü veritabanı fonksiyonu yapar.
import { revalidatePath } from "next/cache";
import { KOVA } from "@/lib/supabase/config";
import { sunucuSb } from "@/lib/supabase/server";

export type Sonuc = { hata?: string; mesaj?: string };
type Form = Record<string, string>;

const HATA: Record<string, string> = {
  "Yetki yok": "Bu işlem için yetkin yok.",
  "Sipariş taslak değil": "Sipariş artık taslak değil.",
  "Müşteri onayı kaydedilmemiş": "Önce müşteri onayını kaydet.",
  "Survey tamamlanmadı veya atlanmadı": "Önce survey tamamlanmalı ya da atlanmalı.",
  "Ölçü ya da fotoğraf girilmeden survey tamamlanmaz": "En az bir ölçü gir ya da fotoğraf yükle.",
  "Sevk edilmemiş parça var": "Sevk edilmemiş parça var.",
  "Kargo numarası gerekli": "Kargo numarası gerekli.",
  "Çizimci atanmadı": "Önce çizimci atanmalı.",
  "Ek kalem nedeni gerekli": "Neden yazman gerekli.",
  "Ürün bulunamadı": "Ürün bulunamadı.",
  "Tutar girilmeden hakediş gönderilemez": "Önce kalemlere fiyat gir. İş bedelsizse Bedelsiz Kapat'ı kullan.",
  "Gönderilmiş hakediş değiştirilemez": "Bu hakediş gönderilmiş, artık değiştirilemez.",
  "Sipariş kalemi silinmez; hakedişten çıkarın": "Sipariş kalemi silinmez; hakedişten çıkar.",
  "Açıklama yazılmalı": "Açıklama yazman gerekli.",
  "Bu müşteri ve katalog için açık bir taslak var; önce onu bitirin ya da silin": "Bu müşteri ve katalogda açık bir taslak var. Önce onu bitir ya da sil.",
  "Başlangıç tarihi yürürlükteki listenin başlangıcından sonra olmalı": "Başlangıç tarihi, yürürlükteki listenin başlangıcından sonra olmalı.",
  "Boş liste yürürlüğe alınamaz": "Listede fiyat yok. Önce fiyat gir ve kaydet.",
  "Yürürlüğe girmiş listenin fiyatı değiştirilemez; yeni liste açın": "Yürürlükteki listenin fiyatı değişmez. Zam Listesi Aç ile yeni liste aç.",
  "Fiyat en çok 2 ondalık basamak olabilir": "Fiyat en çok 2 ondalık basamak olabilir.",
  "Ürün bu listenin kataloğunda değil": "Ürün bu listenin kataloğunda değil.",
};
const cevir = (e: { message?: string } | null) => HATA[e?.message ?? ""] ?? (e?.message ? `İşlem yapılamadı: ${e.message}` : "İşlem yapılamadı.");
const uuid = (v: string | undefined) => (/^[0-9a-f-]{36}$/i.test(v ?? "") ? v! : crypto.randomUUID());
const bos = (v: string | undefined) => (v && v.trim() ? v.trim() : null);

async function rpc(fn: string, args: Record<string, unknown>, f: Form, mesaj: string | ((d: unknown) => string)): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data, error } = await sb.rpc(fn, { ...args, p_islem: uuid(f.islem) });
  if (error) return { hata: cevir(error) };
  revalidatePath("/", "layout");
  return { mesaj: typeof mesaj === "function" ? mesaj(data) : mesaj };
}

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

export async function hakedisIlerle(sid: number, yeni: "gonderildi" | "odendi", f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const onceki = yeni === "gonderildi" ? "hazirlanacak" : "gonderildi";
  const { data } = await sb.from("hakedis").select("id").eq("siparis_id", sid).eq("durum", onceki).order("id").limit(1);
  if (!data?.[0]) return { hata: "Bu durumda hakediş kaydı yok. Sayfayı yenile." };
  return rpc("hakedis_ilerle", { p_hakedis: data[0].id, p_yeni: yeni, p_fatura_no: bos(f.fatura) }, f, yeni === "gonderildi" ? "Hakediş gönderildi" : "Hakediş ödendi");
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

export async function ekKalem(sid: number, onayli: boolean, f: Form): Promise<Sonuc> {
  const m = +f.miktar;
  if (!+f.urun) return { hata: "Ürün seç." };
  if (!(m > 0)) return { hata: "Miktar sıfırdan büyük olmalı." };
  if (onayli) {
    if (!bos(f.neden)) return { hata: "Neden yazman gerekli." };
    return rpc("siparis_ek_kalem", { p_siparis: sid, p_urun: +f.urun, p_miktar: m, p_neden: f.neden.trim() }, f, (d) => {
      const e = (d as { stok_eksik?: number } | null)?.stok_eksik ?? 0;
      return e > 0 ? `Ek kalem eklendi. Stokta ${e} eksik var` : "Ek kalem eklendi";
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
const TIPLER = ["cizim", "onay_belgesi", "diger", "survey_foto"];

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

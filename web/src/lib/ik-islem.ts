"use server";
// İnsan Kaynakları ve SEÇ-G işlemleri. Her biri kullanıcının kendi oturumuyla çalışır; yetkiyi veritabanı kuralları denetler.
import { revalidatePath } from "next/cache";
import { bugunTr } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { ayMi, gunAz, isGunu, tarihMi } from "@/lib/ik";
import type { Sonuc } from "@/lib/islem";

type Form = Record<string, string>;
const KOVA = "ozluk";
const HATA: [RegExp, string][] = [
  [/^Yetki yok|row-level security|permission denied/, "Bu işlem için yetkin yok."],
  [/^KVKK adımı/, "Personel girişi kapalı. Önce yönetici Personel ekranında KVKK adımını tamamlamalı."],
  [/ik_personel.*check|violates check/, "Bilgilerden biri geçersiz. Alanları kontrol et."],
];
const cevir = (e: { message?: string } | null) => {
  const m = e?.message ?? "";
  for (const [k, v] of HATA) if (k.test(m)) return v;
  return m ? `İşlem yapılamadı: ${m}` : "İşlem yapılamadı.";
};
const uuid = (v: string | undefined) => (/^[0-9a-f-]{36}$/i.test(v ?? "") ? v! : crypto.randomUUID());
const bos = (v: string | undefined) => (v && v.trim() ? v.trim() : null);
/** "1.234,50" ve "1234,5" okunur; okunamazsa NaN. */
const para = (v: string | undefined) => { const t = (v ?? "").replace(/[₺\s]/g, ""); return !t ? 0 : /^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t) ? +t.replace(/\./g, "").replace(",", ".") : NaN; };
const yenile = (mesaj: string): Sonuc => { revalidatePath("/", "layout"); return { mesaj }; };

async function rpc(fn: string, args: Record<string, unknown>, islem: string | undefined, mesaj: string): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { error } = await sb.rpc(fn, { ...args, p_islem: uuid(islem) });
  return error ? { hata: cevir(error) } : yenile(mesaj);
}
/** Güncelleme hiçbir satıra dokunmadıysa kullanıcıya "kaydedildi" denmez. */
const dokundu = (r: { data: unknown[] | null; error: { message?: string } | null }, mesaj: string): Sonuc =>
  r.error ? { hata: cevir(r.error) } : !r.data?.length ? { hata: "Kayıt bulunamadı ya da yetkin yok." } : yenile(mesaj);

export async function kvkkTamam(f: Form): Promise<Sonuc> { return rpc("ik_kvkk_tamam", {}, f.islem, "KVKK adımı tamamlandı, personel girişi açıldı"); }

export async function personelEkle(f: Form): Promise<Sonuc> {
  const [yer, no] = (f.yer ?? "").split(":");
  if (!["fabrika", "saha", "ofis"].includes(yer)) return { hata: "Bölüm ya da ekip seç." };
  if (!tarihMi(f.giris)) return { hata: "İşe giriş tarihini seç." };
  const izin = para(f.izin);
  if (Number.isNaN(izin)) return { hata: "İzin gününü sayı olarak yaz." };
  return rpc("ik_personel_ekle", { p_ad: f.ad.trim(), p_gorev: bos(f.gorev), p_yer: yer, p_bolum: yer === "fabrika" ? +no : null, p_ekip: yer === "saha" ? +no : null, p_ise_giris: f.giris, p_izin: izin, p_liste: f.liste !== "hayir" }, f.islem, f.liste === "hayir" ? "Personel eklendi" : "Personel eklendi, işe giriş listesi açıldı");
}
export async function personelDuzenle(id: number, f: Form): Promise<Sonuc> {
  const [yer, no] = (f.yer ?? "").split(":");
  const izin = para(f.izin);
  if (!["fabrika", "saha", "ofis"].includes(yer) || Number.isNaN(izin)) return { hata: "Bölüm ve izin gününü kontrol et." };
  const sb = await sunucuSb();
  const { data: eski } = await sb.from("ik_personel").select("izin_bakiye").eq("id", id).maybeSingle();
  // Bakiye elle değişirse o günden sonraki izinler düşülür; değişmezse eski tarih kalır.
  const bakiye = eski && Number(eski.izin_bakiye) !== izin ? { izin_bakiye: izin, izin_bakiye_tarih: bugunTr() } : {};
  return dokundu(await sb.from("ik_personel").update({ ad: f.ad.trim(), gorev: bos(f.gorev), yer, bolum_id: yer === "fabrika" ? +no : null, ekip_id: yer === "saha" ? +no : null, telefon: bos(f.telefon), beden: bos(f.beden), ayakkabi: bos(f.ayakkabi), ehliyet: bos(f.ehliyet), ...bakiye }).eq("id", id).select("id"), "Kart güncellendi");
}
export async function personelCikis(id: number, f: Form): Promise<Sonuc> {
  if (!tarihMi(f.tarih)) return { hata: "Çıkış tarihini seç." };
  return rpc("ik_personel_cikis", { p_personel: id, p_tarih: f.tarih }, f.islem, "Çıkış yapıldı, işten çıkış listesi açıldı");
}

export async function belgeIzni(pid: number, tid: number, ad: string): Promise<{ hata?: string; yol?: string; token?: string }> {
  const uz = ad.toLowerCase().match(/\.(pdf|jpe?g|png)$/)?.[0];
  if (!uz) return { hata: "PDF, JPG ya da PNG yükle." };
  const sb = await sunucuSb();
  const { data: t } = await sb.from("ik_belge_tur").select("grup,dosya").eq("id", tid).maybeSingle();
  if (!t) return { hata: "Bu işlem için yetkin yok." };
  if (!t.dosya) return { hata: "Bu belgenin dosyası sisteme yüklenmez." };
  const yol = `${t.grup}/${+pid}/${+tid}-${crypto.randomUUID()}${uz}`;
  const a = await sb.storage.from(KOVA).createSignedUploadUrl(yol);
  return a.error || !a.data ? { hata: "Yükleme izni alınamadı." } : { yol, token: a.data.token };
}
export async function belgeKaydet(pid: number, tid: number, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  const { data: t } = await sb.from("ik_belge_tur").select("grup,sureli").eq("id", tid).maybeSingle();
  if (!t) return { hata: "Bu işlem için yetkin yok." };
  const alindi = tarihMi(f.alindi) ? f.alindi : bugunTr();
  if (t.sureli && !tarihMi(f.bitis)) return { hata: "Bitiş tarihini seç." };
  if (t.sureli && f.bitis < alindi) return { hata: "Bitiş tarihi, alındığı tarihten önce olamaz." };
  if (f.yol && !f.yol.startsWith(`${t.grup}/${+pid}/${+tid}-`)) return { hata: "Dosya yolu geçersiz." };
  const { data: eski } = await sb.from("ik_belge").select("yol").eq("personel_id", pid).eq("tur_id", tid).maybeSingle();
  const { error } = await sb.from("ik_belge").upsert({ personel_id: pid, tur_id: tid, alindi, bitis: t.sureli ? f.bitis : null, yol: f.yol || eski?.yol || null }, { onConflict: "personel_id,tur_id" });
  if (error) return { hata: cevir(error) };
  if (f.yol && eski?.yol && eski.yol !== f.yol) await sb.storage.from(KOVA).remove([eski.yol]);
  return yenile("Belge kaydedildi");
}
/** Dosyayı açmak için bir dakikalık bağlantı verir. */
export async function belgeAc(id: number): Promise<{ hata?: string; url?: string }> {
  const sb = await sunucuSb();
  const { data: b } = await sb.from("ik_belge").select("yol").eq("id", id).maybeSingle();
  if (!b?.yol) return { hata: "Bu belgenin dosyası yok." };
  const { data } = await sb.storage.from(KOVA).createSignedUrl(b.yol, 60);
  return data ? { url: data.signedUrl } : { hata: "Dosya açılamadı." };
}

export async function izinEkle(f: Form): Promise<Sonuc> {
  if (!+f.personel) return { hata: "Personel seç." };
  if (!tarihMi(f.bas) || !tarihMi(f.bit)) return { hata: "Başlangıç ve bitiş tarihini seç." };
  if (f.bit < f.bas) return { hata: "Bitiş, başlangıçtan önce olamaz." };
  const takvim = gunAz(f.bas, f.bit) + 1;
  const gun = bos(f.gun) ? para(f.gun) : f.tur === "rapor" ? takvim : isGunu(f.bas, f.bit);
  if (!(gun > 0) || gun > takvim) return { hata: "İzin günü sıfırdan büyük ve tarih aralığına uygun olmalı." };
  const sb = await sunucuSb();
  const { data: cak } = await sb.from("ik_izin").select("id").eq("personel_id", +f.personel).lte("bas", f.bit).gte("bit", f.bas).limit(1);
  if (cak?.length) return { hata: "Bu kişinin aynı günlerde başka bir izni var." };
  const { error } = await sb.from("ik_izin").insert({ personel_id: +f.personel, tur: f.tur, bas: f.bas, bit: f.bit, gun });
  return error ? { hata: cevir(error) } : yenile("İzin kaydedildi");
}
export async function izinSil(id: number): Promise<Sonuc> {
  const sb = await sunucuSb();
  return dokundu(await sb.from("ik_izin").delete().eq("id", id).select("id"), "İzin silindi");
}

export async function mesaiYaz(satir: { personel: number; gun: string; saat: number; siparis: number | null }[], islem: string): Promise<Sonuc> {
  return rpc("ik_mesai_yaz", { p_satir: satir }, islem, "Mesai kaydedildi, İK onayı bekliyor");
}
export async function mesaiKarar(idler: number[], durum: "onayli" | "red", f: Form): Promise<Sonuc> {
  return rpc("ik_mesai_karar", { p_idler: idler, p_durum: durum }, f.islem, durum === "onayli" ? "Mesai onaylandı" : "Mesai geri çevrildi");
}

export async function gorevYap(id: number, yapildi: boolean): Promise<Sonuc> {
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  return dokundu(await sb.from("ik_gorev").update({ yapildi_at: yapildi ? new Date().toISOString() : null, yapan_id: yapildi ? ben?.id : null }).eq("id", id).select("id"), yapildi ? "Yapıldı olarak işaretlendi" : "Yeniden açıldı");
}
export async function gorevEkle(grup: "resmi" | "secg", f: Form): Promise<Sonuc> {
  if (!tarihMi(f.son)) return { hata: "Son günü seç." };
  const sb = await sunucuSb();
  const { error } = await sb.from("ik_gorev").insert({ grup, ad: f.ad.trim(), konu: bos(f.konu), sorumlu: bos(f.sorumlu), son_gun: f.son });
  return error ? { hata: cevir(error) } : yenile("İş eklendi");
}
export async function resmiYil(f: Form): Promise<Sonuc> {
  if (!/^20\d\d$/.test(f.yil ?? "")) return { hata: "Yılı dört haneli yaz." };
  return rpc("ik_resmi_yil", { p_yil: +f.yil }, f.islem, `${f.yil} yılının bordro ve beyanname işleri açıldı`);
}

export async function maliyetYaz(f: Form): Promise<Sonuc> {
  const [m, s, mm, ms] = [f.maliyet, f.saat, f.mmaliyet, f.msaat].map(para);
  if (!ayMi(f.ay)) return { hata: "Ayı seç." };
  if ([m, s, mm, ms].some(Number.isNaN)) return { hata: "Tutar ve saatleri 1.234,50 biçiminde yaz." };
  if (!(s > 0)) return { hata: "Çalışılan saat sıfırdan büyük olmalı." };
  return rpc("ik_maliyet_yaz", { p_bolum: +f.bolum, p_ay: f.ay + "-01", p_maliyet: m, p_saat: s, p_mesai_maliyet: mm, p_mesai_saat: ms }, f.islem, "İşçilik maliyeti kaydedildi");
}

export async function olayBildir(f: Form): Promise<Sonuc> {
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  if (!ben) return { hata: "Oturumun kapanmış. Yeniden giriş yap." };
  if ((f.aciklama ?? "").trim().length < 5) return { hata: "Ne olduğunu birkaç kelimeyle yaz." };
  const z = new Date((f.zaman ?? "") + ":00+03:00");
  if (Number.isNaN(+z) || +z > Date.now() + 60000) return { hata: "Olay zamanı ileri bir tarih olamaz." };
  const { error } = await sb.from("ik_olay").insert({ tur: f.tur, zaman: z.toISOString(), yer: bos(f.yer), aciklama: f.aciklama.trim(), ekip_id: +f.ekip || null, bildiren_id: ben.id });
  return error ? { hata: cevir(error) } : yenile(f.tur === "kaza" ? "Kaza bildirildi, yasal bildirim işleri açıldı" : "Bildirildi, teşekkürler");
}
export async function olayDuzelt(id: number, f: Form): Promise<Sonuc> {
  if (!tarihMi(f.son)) return { hata: "Son günü seç." };
  const sb = await sunucuSb();
  return dokundu(await sb.from("ik_olay").update({ duzeltme: bos(f.duzeltme), sorumlu: bos(f.sorumlu), son_gun: f.son }).eq("id", id).select("id"), "Düzeltici faaliyet kaydedildi");
}
export async function olayKapat(id: number): Promise<Sonuc> {
  const sb = await sunucuSb();
  return dokundu(await sb.from("ik_olay").update({ kapandi_at: new Date().toISOString() }).eq("id", id).not("duzeltme", "is", null).select("id"), "Olay kapatıldı");
}

export async function dokumanYaz(id: number | null, f: Form): Promise<Sonuc> {
  const sb = await sunucuSb();
  if (f.yayin && !tarihMi(f.yayin)) return { hata: "Yayın tarihi geçersiz." };
  const v = { kod: bos(f.kod), ad: f.ad.trim(), tur: f.tur.trim(), durum: f.durum, yayin: bos(f.yayin), oncelik: f.durum === "eksik" || f.durum === "hazirlaniyor" ? +f.oncelik || 2 : null, aciklama: bos(f.aciklama) };
  if (id === null) { const { error } = await sb.from("ik_dokuman").insert(v); return error ? { hata: cevir(error) } : yenile("Doküman eklendi"); }
  return dokundu(await sb.from("ik_dokuman").update(v).eq("id", id).select("id"), "Doküman güncellendi");
}
export async function hedefYaz(id: number, f: Form): Promise<Sonuc> {
  const n = para(f.gercek);
  if (!bos(f.gercek) || Number.isNaN(n)) return { hata: "Gerçekleşeni sayı olarak yaz." };
  const sb = await sunucuSb();
  return dokundu(await sb.from("ik_hedef").update({ gercek: n }).eq("id", id).select("id"), "Hedef güncellendi");
}

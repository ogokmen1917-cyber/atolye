"use server";
// Saha dosyası, makine, olay ve doküman işlemleri. Hepsi kullanıcının kendi oturumuyla çalışır; yetkiyi veritabanı denetler.
import { revalidatePath } from "next/cache";
import { markaBul, riskSorulari, sahaBelgeleri, SORULAR, ALANLAR, YONTEMLER, type Cevap } from "@/lib/eys";
import { gunEkle, tarihMi } from "@/lib/ik";
import { bugunTr } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import type { Sonuc } from "@/lib/islem";

type Form = Record<string, string>;
const HATA: [RegExp, string][] = [
  [/^Yetki yok|row-level security|permission denied/, "Bu işlem için yetkin yok ya da kayıt bu aşamada değişmez."],
  [/Failed to fetch|fetch failed/, "Bağlantı kurulamadı. Tekrar dene."],
  [/violates|duplicate key/, "Bilgilerden biri geçersiz. Alanları kontrol et."],
];
const cevir = (e: { message?: string } | null) => { const m = e?.message ?? ""; for (const [k, v] of HATA) if (k.test(m)) return v; return m ? `${m}.`.replace(/\.\.$/, ".") : "İşlem yapılamadı."; };
const uuid = (v: string | undefined) => (/^[0-9a-f-]{36}$/i.test(v ?? "") ? v! : crypto.randomUUID());
const bos = (v: string | undefined) => (v && v.trim() ? v.trim() : null);
/** "1,5" ve "1.5" okunur. Boş null, okunamazsa NaN. */
const sayi = (v: string | undefined) => { const t = (v ?? "").trim().replace(",", "."); return !t ? null : /^\d{1,5}(\.\d)?$/.test(t) ? +t : NaN; };
const yenile = (mesaj: string): Sonuc => { revalidatePath("/", "layout"); return { mesaj }; };
async function rpc(fn: string, args: Record<string, unknown>, islem: string | undefined, mesaj: string): Promise<Sonuc> {
  const { error } = await (await sunucuSb()).rpc(fn, { ...args, p_islem: uuid(islem) });
  return error ? { hata: cevir(error) } : yenile(mesaj);
}
const dokundu = (r: { data: unknown[] | null; error: { message?: string } | null }, mesaj: string): Sonuc =>
  r.error ? { hata: cevir(r.error) } : !r.data?.length ? { hata: "Kayıt bulunamadı ya da yetkin yok." } : yenile(mesaj);

// Dosya: tek kullanımlık yükleme izni ve kısa süreli açma bağlantısı ---------------
const YER = /^(makine|saha|olay|dokuman)\/\d{1,9}$/;
export async function eysIzni(yer: string, ad: string): Promise<{ hata?: string; yol?: string; token?: string }> {
  const uz = ad.toLowerCase().match(/\.(pdf|jpe?g|png|docx|xlsx)$/)?.[0];
  if (!uz || !YER.test(yer)) return { hata: "PDF, Word, Excel ya da resim yükle." };
  const a = await (await sunucuSb()).storage.from("eys").createSignedUploadUrl(`${yer}/${crypto.randomUUID()}${uz}`);
  return a.error || !a.data ? { hata: "Yükleme izni alınamadı. Yetkin yetmiyor olabilir." } : { yol: a.data.path, token: a.data.token };
}
export async function dosyaAc(kova: "eys" | "ozluk", yol: string, indir?: string): Promise<{ hata?: string; url?: string }> {
  if (!["eys", "ozluk"].includes(kova)) return { hata: "Dosya bulunamadı." };
  const { data } = await (await sunucuSb()).storage.from(kova).createSignedUrl(yol, 60, indir ? { download: indir } : undefined);
  return data ? { url: data.signedUrl } : { hata: "Dosya açılamadı." };
}

// Saha dosyası ---------------------------------------------------------------------
const IZINLI = new Set([...SORULAR.map((s) => s.k), ...ALANLAR.map((a) => a.k), "yontem", "is", "ekip_elden", "not"]);
export async function sahaYaz(sid: number, c: Cevap): Promise<Sonuc> {
  const v = Object.fromEntries(Object.entries(c).filter(([k]) => IZINLI.has(k)).map(([k, x]) => [k, String(x).slice(0, 300)]));
  const { error } = await (await sunucuSb()).rpc("saha_yaz", { p_siparis: sid, p_cevap: v });
  return error ? { hata: cevir(error) } : { mesaj: "Kaydedildi" };
}
async function sahaMarka(sid: number) {
  const sb = await sunucuSb();
  const [D, S] = await Promise.all([sb.from("saha_dosya").select("cevap").eq("siparis_id", sid).maybeSingle(), sb.from("siparis").select("bayi(musteri(ad))").eq("id", sid).maybeSingle()]);
  const b = (S.data as unknown as { bayi: { musteri: { ad: string } | null } | null } | null)?.bayi;
  return { cevap: (D.data?.cevap ?? {}) as Cevap, marka: markaBul(b?.musteri?.ad) };
}
export async function sahaGonder(sid: number, c: Cevap, islem: string): Promise<Sonuc> {
  const y = await sahaYaz(sid, c);
  if (y.hata) return y;
  if (!YONTEMLER.some(([k]) => k === c.yontem)) return { hata: "Çalışma yöntemini seç." };
  const { cevap, marka } = await sahaMarka(sid);
  // İzin listesi tarayıcıdan alınmaz; kayıtlı cevaplardan yeniden kurulur.
  return rpc("saha_gonder", { p_siparis: sid, p_imza: sahaBelgeleri(cevap, marka).filter((b) => b.imza).map(({ kod, no, ad }) => ({ kod, no, ad })) }, islem, "Form İK müdürünün onayına gönderildi");
}
export async function sahaOnayla(sid: number): Promise<Sonuc> { return rpc("saha_karar", { p_siparis: sid, p_onay: true, p_sebep: null }, undefined, "Onaylandı. Ekip sahaya çıkabilir"); }
export async function sahaGeri(sid: number, f: Form): Promise<Sonuc> { return rpc("saha_karar", { p_siparis: sid, p_onay: false, p_sebep: f.sebep }, f.islem, "Form temsilciye geri gönderildi"); }
export async function sahaDuzelt(sid: number, f: Form): Promise<Sonuc> { return rpc("saha_duzelt", { p_siparis: sid }, f.islem, "Form düzeltmeye açıldı"); }
export async function sahaRisk(sid: number, r: Record<string, boolean>, islem: string): Promise<Sonuc> {
  const { cevap } = await sahaMarka(sid), S = riskSorulari(cevap);
  if (S.some((s) => typeof r[s] !== "boolean")) return { hata: "Bütün soruları cevapla." };
  const hayir = S.filter((s) => !r[s]);
  return rpc("saha_risk", { p_siparis: sid, p_risk: Object.fromEntries(S.map((s) => [s, r[s]])) }, islem, hayir.length ? "Kart kaydedildi. İş başlamaz" : "Risk kartı tamam");
}
export async function sahaBasla(sid: number): Promise<Sonuc> { return rpc("saha_basla", { p_siparis: sid }, undefined, "İş başladı"); }
export async function sahaKapat(sid: number, f: Form): Promise<Sonuc> {
  if (!bos(f.teslim_alan)) return { hata: "Teslim alan kişinin adını yaz." };
  const { islem, ...k } = f;
  const r = await rpc("saha_kapat", { p_siparis: sid, p_kapanis: k }, islem, "Saha dosyası kapandı");
  if (r.hata) return r;
  // Montaj kaydı da kapanır; sevk edilmemiş parça varsa açık kalır ve sebebi söylenir.
  const m = await (await sunucuSb()).rpc("montaj_kapat", { p_siparis: sid, p_teslim_alan: f.teslim_alan.trim(), p_islem: crypto.randomUUID() });
  return yenile(m.error ? `Saha dosyası kapandı. Montaj kaydı açık: ${cevir(m.error)}` : "İş kapandı, sipariş hakedişe düştü");
}
export async function sahaEkKaydet(sid: number, tip: string, kod: string | null, yol: string): Promise<Sonuc> {
  if (!yol.startsWith(`saha/${+sid}/`)) return { hata: "Dosya yolu geçersiz." };
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  const { data: eski } = await sb.from("saha_ek").select("id,yol,kod").eq("siparis_id", sid).eq("tip", tip);
  const { error } = await sb.from("saha_ek").insert({ siparis_id: sid, tip, kod, yol, kisi_id: ben?.id });
  if (error) { await sb.storage.from("eys").remove([yol]); return { hata: cevir(error) }; }
  // Aynı kâğıdın yeni fotoğrafı eskisinin yerine geçer.
  const sil = ((eski ?? []) as { id: number; yol: string; kod: string | null }[]).filter((e) => tip !== "teslim" && e.kod === kod);
  if (sil.length) { await sb.from("saha_ek").delete().in("id", sil.map((e) => e.id)); await sb.storage.from("eys").remove(sil.map((e) => e.yol)); }
  return yenile("Yüklendi");
}

// Makine ------------------------------------------------------------------------------
export async function makineYaz(id: number | null, f: Form): Promise<Sonuc> {
  const v = { ad: (f.ad ?? "").trim(), tur: f.tur || "uretim", bolum_id: bos(f.bolum) ? +f.bolum : null, marka: bos(f.marka), model: bos(f.model), seri_no: bos(f.seri), demirbas_kodu: bos(f.demirbas), konum: bos(f.konum), ...(f.durum ? { durum: f.durum } : {}) };
  const sb = await sunucuSb();
  if (id === null) { const { error } = await sb.from("makine").insert(v); return error ? { hata: cevir(error) } : yenile("Kart açıldı"); }
  return dokundu(await sb.from("makine").update(v).eq("id", id).select("id"), "Kart güncellendi");
}
export async function planYaz(id: number | null, f: Form): Promise<Sonuc> {
  const saat = sayi(f.saat);
  if (!tarihMi(f.sonraki)) return { hata: "Bakım gününü seç." };
  if (Number.isNaN(saat)) return { hata: "Süreyi saat olarak yaz, ör. 1,5." };
  if (!+f.makine) return { hata: "Makineyi seç." };
  const v = { makine_id: +f.makine, ad: (f.ad ?? "").trim(), tekrar: f.tekrar, kim: f.kim, sonraki: f.sonraki, saat: saat || null };
  const sb = await sunucuSb();
  if (id === null) { const { error } = await sb.from("makine_plan").insert(v); return error ? { hata: cevir(error) } : yenile("Bakım plana eklendi"); }
  return dokundu(await sb.from("makine_plan").update(v).eq("id", id).select("id"), "Bakım güncellendi");
}
export async function planSil(id: number): Promise<Sonuc> { return dokundu(await (await sunucuSb()).from("makine_plan").delete().eq("id", id).select("id"), "Bakım plandan çıktı"); }
export async function planGun(id: number, gun: string): Promise<Sonuc> {
  if (!tarihMi(gun)) return { hata: "Gün geçersiz." };
  return dokundu(await (await sunucuSb()).from("makine_plan").update({ sonraki: gun }).eq("id", id).select("id"), "Bakım günü değişti");
}
export async function bakimBitir(plan: number, f: Form): Promise<Sonuc> {
  const saat = sayi(f.saat);
  if (!tarihMi(f.tarih) || Number.isNaN(saat)) return { hata: "Tarih ve süreyi kontrol et." };
  return rpc("makine_bakim_bitir", { p_plan: plan, p_tarih: f.tarih, p_yapilan: bos(f.yapilan), p_saat: saat, p_yapan: bos(f.yapan) }, f.islem, "Bakım kaydedildi");
}
export async function makineGunluk(id: number): Promise<Sonuc> {
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  const { error } = await sb.from("makine_gunluk").insert({ makine_id: id, tamam: true, kisi_id: ben?.id, gun: bugunTr() });
  return error && !/duplicate/.test(error.message) ? { hata: cevir(error) } : yenile("Günlük kontrol yazıldı");
}
export async function arizaBildir(id: number | null, f: Form): Promise<Sonuc> {
  const m = id ?? +f.makine;
  if (!m) return { hata: "Makineyi seç." };
  return rpc("makine_ariza_bildir", { p_makine: m, p_durdu: f.durdu === "evet", p_neden: f.neden, p_aciklama: bos(f.aciklama) }, f.islem, f.durdu === "evet" || f.neden === "koruma" ? "Arıza bildirildi. Makine çalıştırılmayacak" : "Arıza bildirildi");
}
export async function arizaParca(id: number, f: Form): Promise<Sonuc> {
  if (bos(f.gun) && !tarihMi(f.gun)) return { hata: "Günü kontrol et." };
  return dokundu(await (await sunucuSb()).from("makine_ariza").update({ parca: bos(f.parca), parca_gun: bos(f.gun) }).eq("id", id).select("id"), "Kaydedildi");
}
export async function arizaKapat(id: number, f: Form): Promise<Sonuc> {
  const saat = sayi(f.saat);
  if (Number.isNaN(saat)) return { hata: "Duruşu saat olarak yaz, ör. 4,5." };
  return rpc("makine_ariza_kapat", { p_ariza: id, p_cozum: f.cozum, p_saat: saat }, f.islem, "Arıza kapandı");
}
export async function makineDosya(id: number, f: Form): Promise<Sonuc> {
  if (!f.yol?.startsWith(`makine/${+id}/`)) return { hata: "Dosya seç." };
  if (bos(f.bitis) && !tarihMi(f.bitis)) return { hata: "Geçerlilik tarihini kontrol et." };
  const { error } = await (await sunucuSb()).from("makine_dosya").insert({ makine_id: id, tip: f.tip, ad: (f.ad ?? "").trim(), yol: f.yol, bitis: bos(f.bitis) });
  return error ? { hata: cevir(error) } : yenile("Doküman eklendi");
}
export async function makineDosyaSil(id: number): Promise<Sonuc> {
  const sb = await sunucuSb();
  const r = await sb.from("makine_dosya").delete().eq("id", id).select("yol");
  if (r.data?.[0]) await sb.storage.from("eys").remove([r.data[0].yol]);
  return dokundu(r, "Doküman silindi");
}
export async function yetkiOner(f: Form): Promise<Sonuc> {
  if (!+f.personel || !+f.makine) return { hata: "Kişi ve makineyi seç." };
  const { data, error } = await (await sunucuSb()).rpc("makine_yetki_oner", { p_personel: +f.personel, p_makine: +f.makine, p_seviye: +f.seviye, p_islem: uuid(f.islem) });
  return error ? { hata: cevir(error) } : yenile((data as { onayli?: boolean } | null)?.onayli ? "Yetki verildi" : "Öneri üretim müdürünün onayına düştü");
}
export async function yetkiKarar(personel: number, makine: number, onay: boolean): Promise<Sonuc> { return rpc("makine_yetki_karar", { p_personel: personel, p_makine: makine, p_onay: onay }, undefined, onay ? "Yetki onaylandı" : "Yetki kaldırıldı"); }

// Olay ve kalite --------------------------------------------------------------------------
export async function kayitAc(f: Form): Promise<Sonuc> {
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  if (!ben) return { hata: "Oturumun kapanmış. Yeniden giriş yap." };
  if ((f.aciklama ?? "").trim().length < 5) return { hata: "Ne olduğunu birkaç kelimeyle yaz." };
  const z = new Date((f.zaman ?? "") + ":00+03:00");
  if (Number.isNaN(+z) || +z > Date.now() + 60000) return { hata: "Zaman ileri bir tarih olamaz." };
  let siparis: number | null = null;
  if (bos(f.siparis)) {
    const { data } = await sb.from("siparis").select("id").ilike("no", f.siparis.trim().replace(/[%_\\]/g, "")).limit(1);
    if (!data?.length) return { hata: "Bu numarada sipariş yok. SIP numarasını kontrol et ya da boş bırak." };
    siparis = data[0].id;
  }
  if (f.yol && !f.yol.startsWith(`olay/${ben.id}/`)) return { hata: "Fotoğraf yolu geçersiz." };
  const { error } = await sb.from("ik_olay").insert({ tur: f.tur, zaman: z.toISOString(), yer: bos(f.yer), aciklama: f.aciklama.trim(), siparis_id: siparis, makine_id: +f.makine || null, ekip_id: +f.ekip || null, foto: f.yol || null, bildiren_id: ben.id });
  return error ? { hata: cevir(error) } : yenile(f.tur === "kaza" ? "Kaza bildirildi, yasal bildirim işleri açıldı" : "Kayıt açıldı");
}
export async function kayitKarar(id: number, karar: string): Promise<Sonuc> { return dokundu(await (await sunucuSb()).from("ik_olay").update({ karar }).eq("id", id).is("kapandi_at", null).select("id"), "Karar kaydedildi"); }
export async function kayitDuzelt(id: number, f: Form): Promise<Sonuc> {
  if (!bos(f.duzeltme) || !bos(f.sorumlu)) return { hata: "Ne yapılacağını ve sorumluyu yaz." };
  const son = tarihMi(f.son) ? f.son : gunEkle(bugunTr(), 30);
  return dokundu(await (await sunucuSb()).from("ik_olay").update({ duzeltme: bos(f.duzeltme), sorumlu: bos(f.sorumlu), son_gun: son }).eq("id", id).select("id"), "Düzeltme kaydedildi");
}
export async function kayitKapat(id: number, uygun: boolean): Promise<Sonuc> {
  const sb = await sunucuSb(), q = sb.from("ik_olay").update({ kapandi_at: new Date().toISOString(), ...(uygun ? { karar: "uygun" } : {}) }).eq("id", id).is("kapandi_at", null);
  const r = await (uygun ? q.eq("tur", "kontrol") : q.not("duzeltme", "is", null)).select("id");
  return r.data?.length || r.error ? dokundu(r, uygun ? "Kontrol geçti" : "Kayıt kapandı") : { hata: "Kapatmadan önce yapılan düzeltmeyi yaz." };
}

// Doküman, okuma, zimmet, denetim -------------------------------------------------------------
export async function dokumanDosya(id: number, yol: string): Promise<Sonuc> {
  if (!yol.startsWith(`dokuman/${+id}/`)) return { hata: "Dosya yolu geçersiz." };
  const sb = await sunucuSb();
  const { data: e } = await sb.from("ik_dokuman").select("yol").eq("id", id).maybeSingle();
  const r = dokundu(await sb.from("ik_dokuman").update({ yol }).eq("id", id).select("id"), "Dosya yüklendi");
  if (!r.hata && e?.yol) await sb.storage.from("eys").remove([e.yol]);
  return r;
}
export async function okumaYaz(dokuman: number, kisiler: number[]): Promise<Sonuc> {
  if (!kisiler.length) return { hata: "En az bir kişi seç." };
  const { error } = await (await sunucuSb()).from("ik_okuma").upsert(kisiler.map((p) => ({ dokuman_id: dokuman, personel_id: p, tarih: bugunTr() })), { onConflict: "dokuman_id,personel_id", ignoreDuplicates: true });
  return error ? { hata: cevir(error) } : yenile(`${kisiler.length} kişi okudu olarak yazıldı`);
}
export async function zimmetVer(pid: number, f: Form): Promise<Sonuc> {
  if (!tarihMi(f.verildi) || (bos(f.yenileme) && !tarihMi(f.yenileme))) return { hata: "Tarihleri kontrol et." };
  const { error } = await (await sunucuSb()).from("ik_zimmet").insert({ personel_id: pid, ad: (f.ad ?? "").trim(), verildi: f.verildi, yenileme: bos(f.yenileme) });
  return error ? { hata: cevir(error) } : yenile("Zimmet yazıldı");
}
export async function zimmetIade(id: number): Promise<Sonuc> { return dokundu(await (await sunucuSb()).from("ik_zimmet").update({ iade: bugunTr() }).eq("id", id).select("id"), "İade alındı"); }
export async function egitimPlanla(pid: number, ad: string, f: Form): Promise<Sonuc> {
  if (!tarihMi(f.son)) return { hata: "Günü seç." };
  const { error } = await (await sunucuSb()).from("ik_gorev").insert({ grup: "secg", ad: `${ad} Yenileme`, konu: bos(f.konu), personel_id: pid, sorumlu: bos(f.sorumlu), son_gun: f.son });
  return error ? { hata: cevir(error) } : yenile("Yenileme işi açıldı");
}
export async function maddeYaz(id: number, f: Form): Promise<Sonuc> {
  if (!["var", "kismen", "yok"].includes(f.durum)) return { hata: "Durumu seç." };
  return dokundu(await (await sunucuSb()).from("eys_madde").update({ durum: f.durum, notu: bos(f.notu) }).eq("id", id).select("id"), "Madde güncellendi");
}

"use server";
import { redirect } from "next/navigation";
import { sunucuSb } from "@/lib/supabase/server";

export type KayitDurum = { hata?: string; alan?: Record<string, string> };
const TESLIM: Record<string, string> = { "Montajlı": "montajli", "Kargo": "kargo", "Fabrika Teslim": "fabrika" };
const s = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const bos = (v: string) => (v ? v : null);

/** Taslak sipariş açar. Tüm yazmalar kullanıcının kendi oturumuyla (RLS altında) yapılır. */
export async function kaydet(_: KayitDurum, f: FormData): Promise<KayitDurum> {
  const no = s(f, "no"), marka = +s(f, "marka"), ist = +s(f, "ist"), tg = +s(f, "tg"), firma = +s(f, "firma");
  const alan: Record<string, string> = {};
  if (!no) alan.no = "Sipariş no gerekli";
  if (!marka) alan.marka = "Marka seç";
  if (!ist) alan.ist = "İstasyon seç";
  if (!(tg > 0)) alan.tg = "Termin gün sayısı gir";
  let kalem: { id: number; adet: number }[] = [];
  try {
    kalem = JSON.parse(s(f, "kalem") || "[]");
  } catch {
    return { hata: "Kalem listesi okunamadı, sayfayı yenileyip tekrar dene." };
  }
  if (Object.keys(alan).length) return { hata: "Eksik alan var, işaretlenenleri tamamla.", alan };

  const sb = await sunucuSb();
  const { data: ben } = await sb.rpc("kisi_id");
  const uyari: string[] = [];
  const bu = await sb.from("bayi").update({ il: bos(s(f, "il")), ilce: bos(s(f, "ilce")), adres: bos(s(f, "adr")), yetkili: bos(s(f, "yet")), telefon: bos(s(f, "tel")) }).eq("id", ist);
  if (bu.error) uyari.push("istasyon bilgisi güncellenemedi");
  if (firma) {
    const mu = await sb.from("musteri").update({ vergi_dairesi: bos(s(f, "vd")), vergi_no: bos(s(f, "vn")), fatura_adresi: bos(s(f, "fa")) }).eq("id", firma);
    if (mu.error) uyari.push("vergi bilgisi güncellenemedi");
  }
  const { data: sp, error } = await sb.from("siparis").insert({
    no, bayi_id: ist, katalog: bos(s(f, "katalog")), teslim: TESLIM[s(f, "teslim")] ?? "montajli", termin_gun: tg,
    acan_id: ben ?? null, sorumlu_id: ben ?? null, fatura_musteri_id: firma || null, siparis_tarihi: bos(s(f, "tarih")),
    // "Survey yok" işaretliyse montajlı iş Survey beklemez; işaretli değilse teslim şekline göre kendiliğinden belirlenir.
    ...(s(f, "survey_yok") && (TESLIM[s(f, "teslim")] ?? "montajli") === "montajli" ? { survey_gerekli: false } : {}),
  }).select("id").single();
  if (error || !sp) {
    const ayni = error?.code === "23505";
    return { hata: ayni ? "Bu sipariş no zaten kullanılıyor." : "Sipariş kaydedilemedi. Yetkin yetmiyor olabilir.", alan: ayni ? { no: "Bu numara kullanılıyor" } : undefined };
  }
  const adet = new Map(kalem.filter((k) => Number.isFinite(k.adet) && k.adet > 0).map((k) => [Number(k.id), Number(k.adet)]));
  const ids = [...adet.keys()];
  if (ids.length) {
    const { data: U } = await sb.from("urun").select("id,tur,birim").in("id", ids);
    const rows = (U ?? []).filter((u) => adet.has(u.id)).map((u) => ({ siparis_id: sp.id, urun_id: u.id, tur: u.tur, birim: u.birim, miktar: adet.get(u.id)! }));
    const r = rows.length === ids.length ? await sb.from("kalem").insert(rows) : { error: { message: "ürün bulunamadı" } };
    if (r.error) {
      await sb.from("siparis").delete().eq("id", sp.id);
      return { hata: "Kalemler kaydedilemedi, sipariş açılmadı. Tekrar dene." };
    }
  }
  const q = new URLSearchParams({ yeni: "1" });
  if (uyari.length) q.set("uyari", uyari.join(", "));
  redirect(`/siparis/${sp.id}?${q.toString()}`);
}

export async function markaEkle(ad: string, ust: number | null): Promise<{ id?: number; hata?: string }> {
  ad = ad.trim();
  if (!ad) return { hata: "Marka adı gerekli" };
  const sb = await sunucuSb();
  const { data, error } = await sb.from("musteri").insert({ ad, ust_musteri_id: ust }).select("id").single();
  return error || !data ? { hata: "Marka eklenemedi. Yetkin yetmiyor olabilir." } : { id: data.id };
}

export async function istasyonEkle(v: { ad: string; il: string; ilce: string; adres: string; marka: number; markaAd: string }): Promise<{ id?: number; hata?: string }> {
  const ad = v.ad.trim();
  if (!ad) return { hata: "İstasyon adı gerekli" };
  if (!v.marka) return { hata: "Önce marka seç" };
  const sb = await sunucuSb();
  const { data, error } = await sb.from("bayi").insert({ ad, il: bos(v.il.trim()), ilce: bos(v.ilce.trim()), adres: bos(v.adres.trim()), musteri_id: v.marka, musteri: v.markaAd }).select("id").single();
  return error || !data ? { hata: "İstasyon eklenemedi. Yetkin yetmiyor olabilir." } : { id: data.id };
}

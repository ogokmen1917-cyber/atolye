// Tarayıcıdan özel "eys" alanına dosya yükler. İzni sunucu verir; büyük fotoğraf yüklenmeden küçültülür.
import { createClient } from "@supabase/supabase-js";
import { eysIzni } from "@/lib/eys-islem";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

async function kucult(f: File): Promise<Blob> {
  const bm = await createImageBitmap(f), r = Math.min(1, 2000 / Math.max(bm.width, bm.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bm.width * r)); c.height = Math.max(1, Math.round(bm.height * r));
  c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Resim işlenemedi."))), "image/jpeg", 0.85));
}
export async function eysYukle(yer: string, f: File): Promise<{ yol?: string; hata?: string }> {
  try {
    const resim = f.type.startsWith("image/");
    const govde = resim ? await kucult(f) : f;
    if (govde.size > 40 * 1024 * 1024) return { hata: "Dosya 40 MB sınırını aşıyor." };
    const izin = await eysIzni(yer, resim ? "foto.jpg" : f.name);
    if (!izin.yol || !izin.token) return { hata: izin.hata ?? "Yükleme izni alınamadı." };
    const y = await createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from("eys").uploadToSignedUrl(izin.yol, izin.token, govde, { contentType: resim ? "image/jpeg" : f.type || "application/octet-stream" });
    return y.error ? { hata: "Dosya yüklenemedi. Tekrar dene." } : { yol: izin.yol };
  } catch { return { hata: "Dosya okunamadı. Başka bir dosya dene." }; }
}

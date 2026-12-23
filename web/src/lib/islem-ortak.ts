// Sunucu işlemlerinin ortak yardımcıları. Bütün işlem dosyaları (satış-üretim, İK, saha-makine, hesap) bunları kullanır:
// tek çift kayıt koruması, tek hata sözlüğü, tek veritabanı çağrısı.
import { revalidatePath } from "next/cache";
import { sunucuSb } from "@/lib/supabase/server";

export type Sonuc = { hata?: string; mesaj?: string };
export type Kalip = [RegExp, string];
type Hata = { message?: string } | null;

/** Formdan gelen işlem numarası geçerliyse o kullanılır; aynı düğmeye iki kez basılırsa veritabanı ikincisini yok sayar. */
export const uuid = (v: string | undefined) => (/^[0-9a-f-]{36}$/i.test(v ?? "") ? v! : crypto.randomUUID());
/** Boş ya da yalnız boşluk olan alan null olur. */
export const bos = (v: string | undefined) => (v && v.trim() ? v.trim() : null);
/** Kayıt değişti: bütün ekranlar tazelenir. */
export const yenile = (mesaj: string): Sonuc => { revalidatePath("/", "layout"); return { mesaj }; };

/** Her modülde aynı söylenen hatalar. Modülün kendi kalıpları bunlardan önce denenir. */
const ORTAK: Kalip[] = [
  [/^Yetki yok|row-level security|permission denied/, "Bu işlem için yetkin yok."],
  [/Failed to fetch|fetch failed/, "Bağlantı kurulamadı. Tekrar dene."],
  [/violates|duplicate key/, "Bilgilerden biri geçersiz. Alanları kontrol et."],
];
/**
 * Veritabanı hatasını kullanıcıya söylenecek cümleye çevirir.
 * tam: mesajın tamamı eşleşirse; kalip: modüle özel kalıplar; ham: tanınmayan mesaj olduğu gibi mi gösterilsin.
 */
export function cevirici(tam: Record<string, string> = {}, kalip: Kalip[] = [], ham = false) {
  return (e: Hata): string => {
    const m = e?.message ?? "";
    if (tam[m]) return tam[m];
    for (const [k, v] of [...kalip, ...ORTAK]) if (k.test(m)) return v;
    if (!m) return "İşlem yapılamadı.";
    return ham ? `${m}.`.replace(/\.\.$/, ".") : `İşlem yapılamadı: ${m}`;
  };
}
/** Veritabanı fonksiyonunu işlem numarasıyla çağırır; başarılıysa ekranları tazeler. */
export function rpcKur(cevir: (e: Hata) => string) {
  return async (fn: string, args: Record<string, unknown>, islem: string | undefined, mesaj: string | ((d: unknown) => string)): Promise<Sonuc> => {
    const { data, error } = await (await sunucuSb()).rpc(fn, { ...args, p_islem: uuid(islem) });
    if (error) return { hata: cevir(error) };
    revalidatePath("/", "layout");
    return { mesaj: typeof mesaj === "function" ? mesaj(data) : mesaj };
  };
}
/** Güncelleme hiçbir satıra dokunmadıysa kullanıcıya "kaydedildi" denmez. */
export const dokunduKur = (cevir: (e: Hata) => string) =>
  (r: { data: unknown[] | null; error: Hata }, mesaj: string): Sonuc =>
    r.error ? { hata: cevir(r.error) } : !r.data?.length ? { hata: "Kayıt bulunamadı ya da yetkin yok." } : yenile(mesaj);

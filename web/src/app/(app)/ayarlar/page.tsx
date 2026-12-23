// Ayarlar > Kullanıcılar: hesap istekleri, 1.0 hesaplarını 2.0'a bağlama, rol, ek yetki ve pasife alma. Yalnız yönetici.
import { redirect } from "next/navigation";
import { SayfaBasi } from "@/components/parca";
import { adEsle, kisiOner, type Bekleyen, type Kullanici } from "@/lib/hesap";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { BekleyenListe, KullaniciListe, LinkKopyala } from "./kullanicilar";

export const metadata = { title: "Kullanıcılar · AtOlye 2.0" };

export default async function Ayarlar({ searchParams }: { searchParams: Promise<{ d?: string; q?: string }> }) {
  const ben = await benKimim();
  if (ben?.rol !== "yonetici") redirect("/ana");
  const p = await searchParams;
  const sb = await sunucuSb();
  const [B, K] = await Promise.all([sb.rpc("hesap_bekleyen"), sb.rpc("kullanicilar")]);
  const bekleyen = (B.data ?? []) as Bekleyen[], kisiler = (K.data ?? []) as Kullanici[];
  const hesapsiz = kisiler.filter((k) => !k.auth_id && k.aktif).map((k) => ({ id: k.id, ad: k.ad, rol: k.rol }));
  const B2 = bekleyen.map((b) => ({ ...b, oneri: b.kaynak === "1.0" ? kisiOner(b.eposta, hesapsiz) : adEsle(b.ad, hesapsiz) }));
  return (
    <>
      <SayfaBasi baslik="Kullanıcılar" alt="Kim girebilir, hangi rolle, neyi görür. Yeni kişiler giriş ekranından hesap ister; sen burada onaylarsın."><LinkKopyala /></SayfaBasi>
      {B.error || K.error ? <p role="alert" className="mb-3 rounded-lg bg-late-soft px-3 py-2 text-sm text-late">Liste okunamadı: {(B.error ?? K.error)?.message}</p> : null}
      <BekleyenListe L={B2.filter((b) => b.kaynak === "istek")} baslik="Onay Bekleyen Hesaplar" bos="Bekleyen hesap isteği yok. Giriş linkini gönderdiğin kişi Hesap İste'yi doldurunca burada çıkar." hesapsiz={hesapsiz} vurgu />
      {B2.some((b) => b.kaynak === "1.0") ? <BekleyenListe L={B2.filter((b) => b.kaynak === "1.0")} baslik="1.0 Hesabı Olup 2.0'a Bağlanmamış" bos="" hesapsiz={hesapsiz}
        aciklama="Bu kişiler 1.0'a giriyor ama 2.0'a giremiyor. Kişiyi seçip onaylarsan 1.0 şifresiyle 2.0'a da girer. Tanımadığın ya da artık çalışmayan hesabı reddet." /> : null}
      <KullaniciListe L={kisiler} benId={ben.id} durum={p.d === "pasif" || p.d === "hepsi" || p.d === "hesapsiz" ? p.d : "aktif"} q={p.q ?? ""} />
      <p className="mt-3 t-kucuk">Rol değişikliği kişinin bir sonraki sayfa açışında geçerli olur. Her onay, ret, rol değişikliği ve pasife alma kaydedilir.</p>
    </>
  );
}

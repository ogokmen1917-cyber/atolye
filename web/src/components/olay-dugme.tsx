// "Kayıt Aç" düğmesi: uygunsuzluk, şikâyet, ramak kala, kaza. Olay ve Kalite ekranında ve Bildir ekranında aynı form açılır.
import { Plus } from "lucide-react";
import { Islem } from "@/components/islem";
import { kayitAc } from "@/lib/eys-islem";

const TUR_SEC: [string, string][] = [["", "Seç"], ["uygunsuzluk", "Uygunsuzluk (hatalı parça ya da iş)"], ["sikayet", "Müşteri şikâyeti"], ["kontrol", "Kontrol (ilk parça, boya, sevk, montaj)"], ["ramak", "Ramak kala (az kalsın kaza)"], ["tehlike", "Tehlikeli durum"], ["kaza", "Kaza"], ["cevre", "Çevre olayı"]];

export function OlayDugme({ makineler, ekipler, benId, simdi, className, children }: { makineler: { id: number; ad: string }[]; ekipler: { id: number; ad: string }[]; benId: number; simdi: string; className?: string; children?: React.ReactNode }) {
  return (
    <Islem gorunum="birincil" className={className} baslik="Kayıt Aç" aciklama="Kısa yaz, yeter. Kişinin sağlık bilgisini yazma. Yaralanma varsa önce 112’yi ara." onay="Kaydet" islem={kayitAc}
      alanlar={[{ k: "tur", etiket: "Ne Oldu", tip: "select", zorunlu: true, secenek: TUR_SEC }, { k: "aciklama", etiket: "Anlat", tip: "textarea", zorunlu: true, ipucu: "ör. Raf ayağı 4 mm kısa kesilmiş" }, { k: "siparis", etiket: "Sipariş No", ipucu: "ör. SIP-15826" },
        { k: "makine", etiket: "Makine", tip: "select", secenek: [["", "Seçilmedi"], ...makineler.map((m) => [String(m.id), m.ad] as [string, string])] }, { k: "yer", etiket: "Yer", ipucu: "ör. Boya hattı ya da istasyon adı" },
        { k: "ekip", etiket: "Montaj Ekibi", tip: "select", secenek: [["", "Seçilmedi"], ...ekipler.map((e) => [String(e.id), e.ad] as [string, string])] }, { k: "zaman", etiket: "Zaman", tip: "datetime-local", zorunlu: true, ilk: simdi }, { k: "yol", etiket: "Fotoğraf", tip: "dosya", yer: `olay/${benId}` }]}>
      {children ?? <><Plus aria-hidden />Kayıt Aç</>}
    </Islem>
  );
}

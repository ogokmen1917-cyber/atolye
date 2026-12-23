// Makine ekranlarının ortak düğmeleri ve durum yazısı.
import { TriangleAlert, Plus } from "lucide-react";
import { Durum } from "@/components/ik";
import { Islem, type Alan } from "@/components/islem";
import { UST } from "@/components/eys";
import { KIM, NEDEN, TEKRAR } from "@/lib/eys";
import { arizaBildir, planYaz } from "@/lib/eys-islem";
import type { Makine, Plan } from "@/lib/makine-veri";

export function MDurum({ d }: { d: Makine["durum"] }) { return d === "arizali" ? <Durum ton="late">Arızalı</Durum> : d === "bakimda" ? <Durum ton="warn">Bakımda</Durum> : <Durum ton="done">Çalışıyor</Durum>; }
export function ArizaDugme({ id, ad, L, ust }: { id: number | null; ad?: string; L?: Makine[]; ust?: boolean }) {
  return <Islem gorunum={ust ? "birincil" : "tehlike"} className={ust ? UST : undefined} baslik={ad ? `Arıza Bildir, ${ad}` : "Arıza Bildir"} aciklama="Koruyucusu çalışmayan makine çalıştırılmaz; kart kendiliğinden Arızalı olur." onay="Bildir" islem={arizaBildir.bind(null, id)}
    alanlar={[...(L ? [{ k: "makine", etiket: "Makine", tip: "select", zorunlu: true, secenek: [["", "Seç"], ...L.map((m) => [String(m.id), m.ad] as [string, string])] } as Alan] : []), { k: "durdu", etiket: "Makine Durdu mu", tip: "select", zorunlu: true, secenek: [["", "Seç"], ["evet", "Durdu"], ["hayir", "Çalışıyor ama arızalı"]] }, { k: "neden", etiket: "Ne Tür Arıza", tip: "select", zorunlu: true, secenek: [["", "Seç"], ...NEDEN] }, { k: "aciklama", etiket: "Anlat", tip: "textarea", ipucu: "ör. Ayak pedalı basmıyor" }]}><TriangleAlert aria-hidden />Arıza Bildir</Islem>;
}
export const planAlan = (bugun: string, p?: Plan, L?: Makine[], makine?: number): Alan[] => [
  ...(L ? [{ k: "makine", etiket: "Makine", tip: "select", zorunlu: true, ilk: String(p?.makine_id ?? makine ?? ""), secenek: [["", "Seç"], ...L.map((m) => [String(m.id), m.ad] as [string, string])] } as Alan] : []),
  { k: "ad", etiket: "Yapılacak Bakım", zorunlu: true, ilk: p?.ad, ipucu: "ör. Yağlama ve kayış kontrolü" }, { k: "kim", etiket: "Kim Yapacak", tip: "select", zorunlu: true, ilk: p?.kim ?? "ic", secenek: KIM }, { k: "tekrar", etiket: "Ne Sıklıkta", tip: "select", zorunlu: true, ilk: p?.tekrar ?? "ay", secenek: TEKRAR },
  { k: "sonraki", etiket: "Sıradaki Gün", tip: "date", zorunlu: true, ilk: p?.sonraki ?? bugun }, { k: "saat", etiket: "Süre (Saat)", ilk: p?.saat != null ? String(p.saat).replace(".", ",") : "", ipucu: "ör. 1,5" }];
export function BakimEkle({ bugun, L, makine, ust }: { bugun: string; L: Makine[]; makine?: number; ust?: boolean }) {
  return <Islem gorunum={ust ? "birincil" : "ikincil"} className={ust ? UST : "h-9 px-3"} baslik="Bakım Ekle" aciklama="Bakım bitince sıradaki gün kendiliğinden yazılır. Forklift, vinç, kompresör ve hava tankında periyodik kontrolü Yasal Kontrol olarak ekle." islem={planYaz.bind(null, null)} alanlar={planAlan(bugun, undefined, L, makine)}><Plus aria-hidden />Bakım Ekle</Islem>;
}

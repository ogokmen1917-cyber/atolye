// İşçilik maliyeti: bölümün aylık toplam maliyeti ÷ çalışılan saat. Kişi ücreti girilmez. Rakamı yalnız yönetici görür; İK girer.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Lock, Plus } from "lucide-react";
import { MenuDugme } from "@/components/ik-dugme";
import { Bekleme, KART } from "@/components/ik";
import { Islem } from "@/components/islem";
import { BosDurum } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { ayEkle, ayMi } from "@/lib/ik";
import { maliyetYaz } from "@/lib/ik-islem";
import { kapi, yerler } from "@/lib/ik-kapi";
import { bugunTr } from "@/lib/satis";
import { AY_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "İşçilik Maliyeti · AtOlye 2.0" };
type Sorgu = Promise<{ ay?: string }>;
type M = { bolum_id: number; ay: string; maliyet: number; saat: number; mesai_maliyet: number; mesai_saat: number };
const tl = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₺", sa = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, yonetici } = await kapi("/rapor/iscilik");
  const ay = ayMi(p.ay) ? p.ay : ayEkle(bugunTr().slice(0, 7), -1), onceki = ayEkle(ay, -1);
  const [Y, R] = await Promise.all([yerler(sb), yonetici ? sb.from("ik_maliyet").select("bolum_id,ay,maliyet,saat,mesai_maliyet,mesai_saat").in("ay", [ay + "-01", onceki + "-01"]) : Promise.resolve({ data: [] })]);
  const V = ((R.data ?? []) as M[]).map((m) => ({ ...m, maliyet: +m.maliyet, saat: +m.saat, mesai_maliyet: +m.mesai_maliyet, mesai_saat: +m.mesai_saat })), bul = (b: number, a: string) => V.find((m) => m.bolum_id === b && m.ay.startsWith(a));
  const S = Y.bolum.map((b) => ({ ...b, m: bul(b.id, ay), o: bul(b.id, onceki) })), top = V.filter((m) => m.ay.startsWith(ay)).reduce((t, m) => ({ m: t.m + m.maliyet, s: t.s + m.saat, mm: t.mm + m.mesai_maliyet, ms: t.ms + m.mesai_saat }), { m: 0, s: 0, mm: 0, ms: 0 });
  const yok = <span className="text-muted-foreground">Girilmedi</span>, OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  const sutun: Sutun<(typeof S)[number]>[] = [
    { k: "ad", ad: "Bölüm", en: "minmax(180px,1.4fr)", hucre: (x) => x.ad, ayak: "Toplam" },
    { k: "m", ad: "Aylık Maliyet", en: "minmax(130px,1fr)", tip: "para", hucre: (x) => (x.m ? tl(x.m.maliyet) : yok), ayak: top.s ? tl(top.m) : "" },
    { k: "s", ad: "Çalışılan Saat", en: "110px", tip: "sayi", hucre: (x) => (x.m ? sa(x.m.saat) : ""), ayak: top.s ? sa(top.s) : "" },
    { k: "b", ad: "Saat Maliyeti", en: "120px", tip: "para", hucre: (x) => (x.m ? <b className="font-semibold">{tl(x.m.maliyet / x.m.saat)}</b> : ""), ayak: top.s ? tl(top.m / top.s) : "" },
    { k: "f", ad: "Önceki Aya Göre", en: "120px", tip: "sayi", hucre: (x) => { if (!x.m || !x.o || !x.o.maliyet) return ""; const f = (x.m.maliyet / x.m.saat / (x.o.maliyet / x.o.saat) - 1) * 100; return `${f > 0 ? "+" : ""}${sa(f)} %`; } },
    { k: "mb", ad: "Mesai Saat Maliyeti", en: "140px", tip: "para", hucre: (x) => (x.m?.mesai_saat ? tl(x.m.mesai_maliyet / x.m.mesai_saat) : ""), ayak: top.ms ? tl(top.mm / top.ms) : "" },
  ];
  return (
    <>
      <MenuDugme yol="/rapor/iscilik"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="Ay Kaydı Gir" aciklama="Bölümün bordro toplamı yazılır, kişi ücreti yazılmaz. Aynı ay yeniden girilirse eskisinin yerine geçer." islem={maliyetYaz} alanlar={[{ k: "ay", etiket: "Ay (YYYY-AA)", zorunlu: true, ilk: ay }, { k: "bolum", etiket: "Bölüm", tip: "select", zorunlu: true, ilk: String(S.find((x) => !x.m)?.id ?? 0), secenek: Y.bolum.map((b) => [String(b.id), b.ad]) }, { k: "maliyet", etiket: "Toplam İşveren Maliyeti (₺)", zorunlu: true, ipucu: "ör. 240.000,00" }, { k: "saat", etiket: "Çalışılan Normal Saat", zorunlu: true, ipucu: "ör. 600" }, { k: "mmaliyet", etiket: "Mesai Maliyeti (₺)" }, { k: "msaat", etiket: "Mesai Saati" }]}><Plus aria-hidden />Ay Kaydı Gir</Islem></MenuDugme>
      <div className="mb-3"><ModulIzi /><h1 className="t-sayfa">İşçilik Maliyeti</h1></div>
      {yonetici ? <>
        <header className={cn(KART, "mb-3 flex min-h-[52px] items-center gap-1 px-4")}><h2 className="mr-2 t-bolum">{AY_AD[+ay.slice(5) - 1]} {ay.slice(0, 4)}</h2><Link href={`/rapor/iscilik?ay=${onceki}`} aria-label="Önceki ay" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={`/rapor/iscilik?ay=${ayEkle(ay, 1)}`} aria-label="Sonraki ay" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link><span className="ml-auto inline-flex items-center gap-1.5 t-kucuk"><Lock className="size-3.5" aria-hidden />Yalnız yönetici görür</span></header>
        <Tablo ad="Bölüm işçilik maliyeti" sutunlar={sutun} satirlar={S} anahtar={(x) => x.id} bos="Bölüm yok." enAz={860} />
        <p className="mt-3 t-kucuk">Saat maliyeti, aylık maliyetin çalışılan saate bölümüdür. Ürün başına işçilik için reçete süreleri de girilmeli; şu an ürünlerin üretim süresi boş.</p>
      </> : <BosDurum baslik="Tutarları Yalnız Yönetici Görür">Ay Kaydı Gir düğmesiyle bölümün aylık toplamını yazabilirsin.</BosDurum>}
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

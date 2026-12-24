// Kargo: kargo ya da fabrika teslim işlerde kargo numarası girilir; kayıtla sipariş kapanır ve hakedişe düşer.
import { Suspense } from "react";
import { PackageCheck } from "lucide-react";
import { Islem } from "@/components/islem";
import { Etiket, KatIkon, SayfaBasi } from "@/components/parca";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { adres } from "@/lib/liste";
import { cn } from "@/lib/utils";

export const metadata = { title: "Kargo · AtOlye 2.0" };
type Sorgu = Promise<{ il?: string; ilce?: string; sira?: string }>;
const TESLIM: Record<string, string> = { kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);

async function Icerik({ sp }: { sp: Sorgu }) {
  const [p, sb] = await Promise.all([sp, sunucuSb()]);
  const tum = await hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).in("teslim", ["kargo", "fabrika"]).order("siparis_id"), sb);
  const bugun = bugunTr();
  const suzulmus = ilSuz(tum, p);
  const once = [...suzulmus].sort((a, b) => (a.asama === "kargo" ? 0 : 1) - (b.asama === "kargo" ? 0 : 1) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const bekleyen = once.filter((x) => x.asama === "kargo").length;
  const sutunlar: Sutun<Is>[] = [
    { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "no", ad: "Sip No", en: "104px", tip: "sip", sirala: (x) => x.no, hucre: (x) => x.no },
    { k: "ad", ad: "Sipariş Adı", en: "minmax(220px,1.4fr)", sirala: (x) => kisaAd(x.bayi), hucre: (x) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk">{[baslik(x.il), baslik(x.yetkili), x.telefon].filter(Boolean).join(" · ")}</span></> },
    { k: "il", ad: "İl / İlçe", en: "150px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
    { k: "teslim", ad: "Teslim", en: "130px", sirala: (x) => TESLIM[x.teslim ?? ""], hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
    { k: "durum", ad: "Durum", en: "190px", sirala: (x) => (x.asama === "kargo" ? 0 : x.asama === "sevk" ? 1 : 2), hucre: (x) => x.asama === "kargo"
      ? <Etiket ton="turuncu">Kargo No Bekliyor</Etiket>
      : <span className="text-sm text-muted-foreground">{x.asama === "uretim" ? "Üretimde" : "Sevk bekliyor"} · <span className="sayi">{x.parca_hazir ?? 0}/{x.parca_toplam ?? 0}</span></span> },
    { k: "termin", ad: "Termin", en: "124px", sirala: (x) => x.termin, hucre: (x) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 && "text-late")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; } },
    { k: "islem", ad: "", en: "170px", hucre: (x) => x.asama === "kargo" ? (
      <span className="relative z-10 flex justify-end"><Islem gorunum="koyu" className="h-9 px-3.5" baslik="Kargo Girişi" aciklama={`${x.no} · ${kisaAd(x.bayi)}. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`}
        alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, x.siparis_id)}><PackageCheck aria-hidden />Kargoyu Kapat</Islem></span>
    ) : null },
  ];
  const L = p.sira ? sirali(once, sutunlar, p.sira) : once;
  return (
    <>
      <SayfaBasi baslik="Kargo" alt={<><span className="sayi">{bekleyen}</span> iş kargo numarası bekliyor · <span className="sayi">{L.length - bekleyen}</span> kargo işi üretimde ya da sevkte</>} />
      <IlSuzgec yol="/kargo" satirlar={tum} p={p} sakla={{ sira: p.sira }} className="mb-3" />
      <Tablo ad="Kargo işleri" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.siparis_id} enAz={1180} sira={p.sira} siraGit={(x) => adres("/kargo", { il: p.il, ilce: p.ilce, sira: x })} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos={p.il ? "Bu il ya da ilçede kargo işi yok." : "Kargo ya da fabrika teslim açık iş yok."} />
    </>
  );
}

export default function Kargo({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

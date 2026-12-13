// Kargo: kargo ya da fabrika teslim işlerde kargo numarası girilir; kayıtla sipariş kapanır ve hakedişe düşer.
import { Suspense } from "react";
import { PackageCheck } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Kargo · AtOlye 2.0" };
const TESLIM: Record<string, string> = { kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);

async function Icerik() {
  const sb = await sunucuSb();
  const tum = await hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).in("teslim", ["kargo", "fabrika"]).order("siparis_id"), sb);
  const bugun = bugunTr();
  const L = [...tum].sort((a, b) => (a.asama === "kargo" ? 0 : 1) - (b.asama === "kargo" ? 0 : 1) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const bekleyen = L.filter((x) => x.asama === "kargo").length;
  const sutunlar: Sutun<Is>[] = [
    { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "no", ad: "Sip No", en: "104px", tip: "sip", hucre: (x) => x.no },
    { k: "ad", ad: "Sipariş Adı", en: "minmax(220px,1.4fr)", hucre: (x) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk">{[baslik(x.il), baslik(x.yetkili), x.telefon].filter(Boolean).join(" · ")}</span></> },
    { k: "teslim", ad: "Teslim", en: "130px", hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
    { k: "durum", ad: "Durum", en: "190px", hucre: (x) => x.asama === "kargo"
      ? <span className="inline-flex h-7 items-center rounded-[14px] bg-[#FFE9E0] px-2.5 text-sm font-medium whitespace-nowrap text-[#B93A0C]">Kargo No Bekliyor</span>
      : <span className="text-sm text-muted-foreground">{x.asama === "uretim" ? "Üretimde" : "Sevk bekliyor"} · <span className="sayi">{x.parca_hazir ?? 0}/{x.parca_toplam ?? 0}</span></span> },
    { k: "termin", ad: "Termin", en: "124px", hucre: (x) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className={cn("whitespace-nowrap", k !== null && k < 0 && "text-late")}><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 && "text-late")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; } },
    { k: "islem", ad: "", en: "170px", hucre: (x) => x.asama === "kargo" ? (
      <span className="relative z-10 flex justify-end"><Islem gorunum="koyu" className="h-9 px-3.5" baslik="Kargo Girişi" aciklama={`${x.no} · ${kisaAd(x.bayi)}. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`}
        alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, x.siparis_id)}><PackageCheck aria-hidden />Kargoyu Kapat</Islem></span>
    ) : null },
  ];
  return (
    <>
      <SayfaBasi baslik="Kargo" alt={<><span className="sayi">{bekleyen}</span> iş kargo numarası bekliyor · <span className="sayi">{L.length - bekleyen}</span> kargo işi üretimde ya da sevkte</>} />
      <Tablo ad="Kargo işleri" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.siparis_id} enAz={1040} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos="Kargo ya da fabrika teslim açık iş yok." />
    </>
  );
}

export default function Kargo() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik /></Suspense>;
}

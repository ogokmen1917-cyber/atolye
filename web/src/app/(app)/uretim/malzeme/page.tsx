// Malzeme: açık işlerin ihtiyacı ile eldeki stok. Eksik olan en üstte.
import { Suspense } from "react";
import { BosDurum, SayfaBasi } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { MIKTAR, sayidan, yaz } from "@/lib/para";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Malzeme · AtOlye 2.0" };
type Durum = { malzeme_id: number; kod: string; ad: string; birim: string; eldeki: number; min_stok: number | null; kritik: boolean; yolda_veya_talep: number | null };
type Ihtiyac = { malzeme_id: number; ihtiyac: number; eksik: number };
type Satir = Durum & { ihtiyac: bigint; eksik: bigint };
const m = (v: number | bigint | null | undefined) => yaz(typeof v === "bigint" ? v : sayidan(v ?? 0, MIKTAR) ?? 0n, MIKTAR);

async function Icerik() {
  const sb = await sunucuSb();
  const [D, I] = await Promise.all([
    hepsi<Durum>((s) => s.from("malzeme_durum").select("malzeme_id,kod,ad,birim,eldeki,min_stok,kritik,yolda_veya_talep").eq("aktif", true).order("kod"), sb),
    hepsi<Ihtiyac>((s) => s.from("malzeme_ihtiyac").select("malzeme_id,ihtiyac,eksik").order("malzeme_id"), sb),
  ]);
  const iht = new Map(I.map((i) => [i.malzeme_id, i]));
  const L: Satir[] = D.map((d) => ({ ...d, ihtiyac: sayidan(iht.get(d.malzeme_id)?.ihtiyac ?? 0, MIKTAR) ?? 0n, eksik: sayidan(iht.get(d.malzeme_id)?.eksik ?? 0, MIKTAR) ?? 0n }))
    .sort((a, b) => Number(b.eksik > 0n) - Number(a.eksik > 0n) || Number(b.kritik) - Number(a.kritik) || a.kod.localeCompare(b.kod, "tr"));
  const eksik = L.filter((x) => x.eksik > 0n).length, kritik = L.filter((x) => x.kritik).length;
  const sutunlar: Sutun<Satir>[] = [
    { k: "kod", ad: "Kod", en: "120px", hucre: (x) => <span className="sayi text-sm font-medium">{x.kod}</span> },
    { k: "ad", ad: "Malzeme", en: "minmax(220px,1fr)", hucre: (x) => <span className="block truncate font-medium">{x.ad}</span> },
    { k: "eldeki", ad: "Eldeki", en: "120px", tip: "sayi", hucre: (x) => <>{m(x.eldeki)} <span className="font-sans text-sm text-muted-foreground">{x.birim}</span></> },
    { k: "iht", ad: "Açık İşlerin İhtiyacı", en: "170px", tip: "sayi", hucre: (x) => (x.ihtiyac > 0n ? m(x.ihtiyac) : <span className="text-muted-foreground">—</span>) },
    { k: "eksik", ad: "Eksik", en: "110px", tip: "sayi", hucre: (x) => (x.eksik > 0n ? <span className="font-semibold text-late">{m(x.eksik)}</span> : <span className="text-muted-foreground">—</span>) },
    { k: "yolda", ad: "Yolda ya da Talepte", en: "150px", tip: "sayi", hucre: (x) => (Number(x.yolda_veya_talep ?? 0) > 0 ? m(x.yolda_veya_talep) : <span className="text-muted-foreground">—</span>) },
    { k: "durum", ad: "Durum", en: "150px", hucre: (x) => <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", x.eksik > 0n ? "bg-late-soft text-late" : x.kritik ? "bg-[#FFE9E0] text-[#B93A0C]" : "bg-done-soft text-done")}>{x.eksik > 0n ? "Eksik" : x.kritik ? "En Az Stokta" : "Yeterli"}</span> },
  ];
  return (
    <>
      <SayfaBasi baslik="Malzeme" alt={L.length ? `${L.length} malzeme${eksik ? ` · ${eksik} malzeme açık işlere yetmiyor` : ""}${kritik ? ` · ${kritik} malzeme en az stokta` : ""}` : "Açık işlerin ihtiyacı ile eldeki stok"} />
      {L.length ? <Tablo ad="Malzemeler" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.malzeme_id} enAz={1040} bos="" />
        : <BosDurum baslik="Malzeme kartı girilmemiş">Malzemeler ve ürün reçeteleri girilince, açık işlerin ihtiyacı ve eksikler burada görünür.</BosDurum>}
    </>
  );
}

export default function Malzeme() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}><Icerik /></Suspense>;
}

// Rapor: bölümlerin son iki haftada bitirdiği adımlar ve kalan iş. Süre girilmediği için saat değil adım sayılır.
import { Suspense } from "react";
import { SayfaBasi } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { baslik, bugunTr, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim Raporu · AtOlye 2.0" };
type Satir = { id: number; kod: string; ad: string; bu: number; gecen: number; acik: number };
const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);

async function Icerik() {
  const sb = await sunucuSb();
  const bugun = bugunTr();
  const pzt = gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7)), oncekiPzt = gunEkle(pzt, -7);
  const [B, Y, A] = await Promise.all([
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_yuk").select("bolum_id,acik_adim"),
    hepsi<{ bolum_id: number; bitis_at: string }>((s) => s.from("adim").select("bolum_id,bitis_at").eq("durum", "bitti").gte("bitis_at", oncekiPzt + "T00:00:00+03:00").order("id"), sb),
  ]);
  const acik = new Map(((Y.data ?? []) as { bolum_id: number; acik_adim: number }[]).map((y) => [y.bolum_id, Number(y.acik_adim)]));
  const gun = (t: string) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const L: Satir[] = ((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => {
    const D = A.filter((a) => a.bolum_id === b.id && a.bitis_at).map((a) => gun(a.bitis_at));
    return { ...b, bu: D.filter((d) => d >= pzt).length, gecen: D.filter((d) => d >= oncekiPzt && d < pzt).length, acik: acik.get(b.id) ?? 0 };
  });
  const t = (k: "bu" | "gecen" | "acik") => L.reduce((a, x) => a + x[k], 0);
  const enCok = Math.max(1, ...L.map((x) => Math.max(x.bu, x.gecen)));
  const sutunlar: Sutun<Satir>[] = [
    { k: "kod", ad: "", en: "44px", hucre: (x) => <span className="sayi grid size-9 place-items-center rounded-xl bg-navy-soft text-sm font-semibold text-[#1F2A44]">{x.kod}</span> },
    { k: "ad", ad: "Bölüm", en: "minmax(180px,1fr)", ayak: "Toplam", hucre: (x) => <span className="block truncate font-medium">{baslik(x.ad)}</span> },
    { k: "bu", ad: "Bu Hafta Biten", en: "minmax(200px,1fr)", ayak: <span className="sayi">{t("bu")}</span>, hucre: (x) => <span className="flex items-center gap-2.5"><span aria-hidden className="h-2.5 flex-1 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-done" style={{ width: `${(x.bu / enCok) * 100}%` }} /></span><span className="sayi w-10 text-right text-sm font-semibold">{x.bu}</span></span> },
    { k: "gecen", ad: "Geçen Hafta", en: "120px", tip: "sayi", ayak: t("gecen"), hucre: (x) => x.gecen },
    { k: "fark", ad: "Fark", en: "90px", tip: "sayi", hucre: (x) => { const f = x.bu - x.gecen; return <span className={cn(f > 0 ? "text-done" : f < 0 ? "text-late" : "text-muted-foreground")}>{f > 0 ? `+${f}` : f}</span>; } },
    { k: "acik", ad: "Kalan Açık Adım", en: "150px", tip: "sayi", ayak: t("acik"), hucre: (x) => x.acik },
  ];
  return (
    <>
      <SayfaBasi baslik="Üretim Raporu" alt={`Bu hafta ${tarih(pzt)} pazartesiden bugüne, geçen hafta ${tarih(oncekiPzt)} – ${tarih(gunEkle(pzt, -1))}. Ürün süreleri girilmediği için saat değil biten adım sayılır`} />
      <Tablo ad="Bölüm bazında biten adımlar" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.id} enAz={900} bos="Tanımlı bölüm yok." />
    </>
  );
}

export default function Rapor() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}><Icerik /></Suspense>;
}

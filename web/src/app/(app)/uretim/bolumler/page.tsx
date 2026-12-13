// Bölümler: iş nerede birikiyor. Üretim müdürü ve planlayıcı için; en çok yapılabilir işi olan bölüm en üstte.
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";
import { SayfaBasi } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { baslik, bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { redirect } from "next/navigation";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Bölümler · AtOlye 2.0" };
type Bolum = { id: number; kod: string; ad: string };
type Yuk = { bolum_id: number; acik_adim: number; suresiz_adim: number };
type Kuyruk = { bolum_id: number; calisan: number; bekleyen: number; sirada: number };
type Satir = Bolum & { usta: string; acik: number; yap: number; onceki: number; sorun: number; siparis: number; geciken: number; suresiz: number };
const KART = "rounded-3xl bg-yuz p-5 shadow-kabarik";

async function Icerik() {
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [B, Y, K, U, A, T] = await Promise.all([
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_yuk").select("bolum_id,acik_adim,suresiz_adim"),
    sb.from("bolum_kuyruk").select("bolum_id,calisan,bekleyen,sirada"),
    sb.from("bolum_yetkili").select("bolum_id,kisi_id,kisi(ad)"),
    hepsi<{ siparis_id: number; bolum_id: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
  ]);
  const bugun = bugunTr();
  const yuk = new Map(((Y.data ?? []) as Yuk[]).map((y) => [y.bolum_id, y]));
  const kuyruk = new Map(((K.data ?? []) as Kuyruk[]).map((k) => [k.bolum_id, k]));
  const gecikmis = new Set(T.filter((t) => t.ic_termin < bugun).map((t) => t.siparis_id));
  const yetki = (U.data ?? []) as unknown as { bolum_id: number; kisi_id: number; kisi: { ad: string } | null }[];
  // Usta yalnız kendi bölümünü görür; tek bölümü varsa doğrudan oraya gider.
  const benim = ben?.rol === "usta" ? yetki.filter((u) => u.kisi_id === ben.id).map((u) => u.bolum_id) : null;
  if (benim?.length === 1) redirect(`/uretim/bolum/${benim[0]}`);
  const ustalar = new Map<number, string[]>();
  for (const u of yetki) if (u.kisi) ustalar.set(u.bolum_id, [...(ustalar.get(u.bolum_id) ?? []), baslik(u.kisi.ad)]);
  const L: Satir[] = ((B.data ?? []) as Bolum[]).filter((b) => !benim || benim.includes(b.id)).map((b) => {
    const y = yuk.get(b.id), k = kuyruk.get(b.id), S = A.filter((a) => a.bolum_id === b.id);
    const acik = Number(y?.acik_adim ?? 0), yap = Number(k?.sirada ?? 0), calisan = Number(k?.calisan ?? 0), sorun = Number(k?.bekleyen ?? 0);
    return { ...b, usta: (ustalar.get(b.id) ?? []).join(", "), acik, yap, sorun, onceki: Math.max(0, acik - yap - calisan - sorun), siparis: S.length, geciken: S.filter((a) => gecikmis.has(a.siparis_id)).length, suresiz: Number(y?.suresiz_adim ?? 0) };
  }).sort((a, b) => b.yap - a.yap || b.acik - a.acik);
  const toplam = (k: "acik" | "yap" | "onceki" | "suresiz") => L.reduce((a, x) => a + x[k], 0);
  const enCok = Math.max(1, ...L.map((x) => x.acik));
  const dar = L[0];

  const sutunlar: Sutun<Satir>[] = [
    { k: "kod", ad: "", en: "44px", hucre: (x) => <span className="sayi grid size-9 place-items-center rounded-xl bg-navy-soft text-sm font-semibold text-[#1F2A44]">{x.kod}</span> },
    { k: "ad", ad: "Bölüm", en: "minmax(180px,1.2fr)", ayak: "Toplam", hucre: (x) => <><span className="block truncate font-medium">{baslik(x.ad)}</span><span className="block truncate t-yan">{x.usta || <span className="text-late">Yetkili atanmadı</span>}</span></> },
    { k: "sip", ad: "Sipariş", en: "84px", tip: "sayi", hucre: (x) => x.siparis },
    { k: "gec", ad: "Geciken", en: "84px", tip: "sayi", hucre: (x) => (x.geciken ? <span className="text-late">{x.geciken}</span> : <span className="text-muted-foreground">0</span>) },
    { k: "yap", ad: "Şimdi Yapılabilir", en: "140px", tip: "sayi", ayak: toplam("yap"), hucre: (x) => <span className="font-semibold">{x.yap}</span> },
    { k: "onc", ad: "Önceki Bölümde", en: "150px", tip: "sayi", ayak: toplam("onceki"), hucre: (x) => <span className="text-muted-foreground">{x.onceki}</span> },
    { k: "yuk", ad: "Açık Adım", en: "minmax(160px,1fr)", ayak: <span className="sayi block text-right text-sm">{toplam("acik")}</span>, hucre: (x) => (
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="flex h-2.5 flex-1 overflow-hidden rounded-full shadow-gomuk"><i className="h-full bg-ink" style={{ width: `${(x.yap / enCok) * 100}%` }} /><i className="h-full bg-input" style={{ width: `${((x.acik - x.yap) / enCok) * 100}%` }} /></span>
        <span className="sayi w-10 text-right text-sm">{x.acik}</span>
      </span>
    ) },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];

  return (
    <>
      <SayfaBasi baslik="Bölümler" alt="İş nerede birikiyor. Koyu çubuk şimdi yapılabilir, açık çubuk önceki bölümü bekleyen adımlar" />
      <div className="mb-5 grid grid-cols-2 gap-5 xl:grid-cols-4">
        {[
          ["Açık Adım", toplam("acik"), "bütün bölümlerde"],
          ["Şimdi Yapılabilir", toplam("yap"), "önü açık, başlanabilir"],
          ["En Yoğun Bölüm", dar && dar.yap ? baslik(dar.ad) : "—", dar && dar.yap ? `${dar.yap} adım yapılabilir` : "bekleyen iş yok"],
          ["Süresi Girilmemiş", toplam("suresiz"), toplam("suresiz") ? "yük saat olarak hesaplanamıyor" : "bütün adımların süresi var"],
        ].map(([ad, deger, alt]) => (
          <section key={ad} aria-label={String(ad)} className={KART}>
            <p className="t-etiket">{ad}</p>
            <p className={typeof deger === "number" ? "sayi mt-2 text-[40px] leading-none tracking-[-0.05em]" : "mt-2 truncate t-bolum leading-10"}>{deger}</p>
            <p className="mt-1 truncate t-yan">{alt}</p>
          </section>
        ))}
      </div>
      <Tablo ad="Bölümler" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.id} enAz={960}
        href={(x) => ({ yol: `/uretim/bolum/${x.id}`, ad: `${baslik(x.ad)} bölüm ekranı` })} bos="Tanımlı bölüm yok." />
    </>
  );
}

export default function Bolumler() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}><Icerik /></Suspense>;
}

import { Suspense } from "react";
import Link from "next/link";
import { Check, Send } from "lucide-react";
import { Islem } from "@/components/islem";
import { SatisSekme } from "@/components/satis-sekme";
import { Tablo, type Sutun } from "@/components/tablo";
import { hakedisIlerle } from "@/lib/islem";
import { PARA, paraYaz, sayidan, topla } from "@/lib/para";
import { HAKEDIS_AD, TESLIM_AD, baslik, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Hakediş · AtOlye 2.0" };
type Arama = Promise<{ d?: string }>;
type Satir = Is & { hakedis_tutar: number | null };
type Hk = { siparis_id: number; durum: string; tutar: number | null; bedelsiz: string | null; fatura_no: string | null; olustu_at: string | null; gonderildi_at: string | null; odendi_at: string | null };
const SEKME = ["hazirlanacak", "gonderildi", "odendi"];
const ALT: Record<string, string> = { hazirlanacak: "sizde bekliyor", gonderildi: "ödeme bekliyor", odendi: "kapandı" };
const TARIH_AD: Record<string, string> = { hazirlanacak: "Açıldı", gonderildi: "Gönderildi", odendi: "Ödendi" };

async function Liste({ sp }: { sp: Arama }) {
  const secili = SEKME.includes((await sp).d ?? "") ? (await sp).d! : "hazirlanacak";
  const sb = await sunucuSb();
  const [tum, H] = await Promise.all([
    hepsi<Satir>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,kategori,teslim,asama,termin,yetkili,telefon,survey_durum,montaj_randevu,kargo_no,hakedis_durum,hakedis_tutar,parca_toplam,parca_hazir,parca_sevk").in("asama", ["hakedis", "tamam"]).order("siparis_id", { ascending: false }), sb),
    hepsi<Hk>((s) => s.from("hakedis").select("siparis_id,durum,tutar,bedelsiz,fatura_no,olustu_at,gonderildi_at,odendi_at").order("id"), sb),
  ]);
  const hk = new Map(H.map((h) => [h.siparis_id, h]));
  const durum = (x: Satir) => x.hakedis_durum ?? hk.get(x.siparis_id)?.durum ?? "hazirlanacak";
  const L = tum.filter((x) => durum(x) === secili);
  /** Hakediş tutarı kuruş olarak; girilmediyse 0. */
  const kurus = (x: Satir) => sayidan(hk.get(x.siparis_id)?.tutar ?? x.hakedis_tutar, PARA) ?? 0n;
  const toplam = (k: string) => { const t = topla(tum.filter((x) => durum(x) === k).map(kurus)); return t > 0n ? paraYaz(t) : null; };
  const sutunlar: Sutun<Satir>[] = [
    { k: "no", ad: "Sipariş", en: "120px", tip: "sip", hucre: (x) => x.no },
    { k: "ist", ad: "İstasyon", en: "minmax(200px,1.4fr)", ayak: `${L.length} Hakediş`, hucre: (x) => (
      <>
        <span className="block truncate font-medium">{kisaAd(x.bayi)}</span>
        <span className="block truncate t-yan">{[baslik(x.il), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</span>
      </>
    ) },
    { k: "kat", ad: "Kategori", en: "190px", hucre: (x) => <span className="flex items-center gap-2 t-yan"><i aria-hidden className="size-3 shrink-0 rounded-[4px]" style={{ background: katHex(x.kategori) }} /><span className="truncate">{x.kategori}</span></span> },
    { k: "tarih", ad: TARIH_AD[secili], en: "90px", hucre: (x) => { const h = hk.get(x.siparis_id); return <span className="sayi text-sm">{tarih(secili === "odendi" ? h?.odendi_at : secili === "gonderildi" ? h?.gonderildi_at : h?.olustu_at) ?? "—"}</span>; } },
    { k: "fatura", ad: "Fatura No", en: "130px", hucre: (x) => hk.get(x.siparis_id)?.fatura_no ? <span className="sayi text-sm">{hk.get(x.siparis_id)!.fatura_no}</span> : <span className="t-yan">girilmedi</span> },
    { k: "tutar", ad: "Tutar · KDV Hariç", en: "160px", tip: "para", ayak: paraYaz(topla(L.map(kurus))), hucre: (x) => { const h = hk.get(x.siparis_id); return h?.bedelsiz ? <span className="font-sans t-yan">{h.bedelsiz === "garanti" ? "Garanti Kapsamında" : "Bedelsiz"}</span> : kurus(x) > 0n ? paraYaz(kurus(x)) : <span className="font-sans t-yan">fiyat girilmedi</span>; } },
    { k: "islem", ad: "", en: "150px", hucre: (x) => (
      <span className="relative z-10 flex justify-end">
        {secili === "hazirlanacak" ? <Islem gorunum="birincil" baslik="Hakediş Gönderildi" aciklama={`${x.no} hakedişi gönderildi olarak işaretlenecek.`} alanlar={[{ k: "fatura", etiket: "Fatura No" }]} onay="İşaretle" islem={hakedisIlerle.bind(null, x.siparis_id, "gonderildi")}><Send aria-hidden /> Gönderildi</Islem> : null}
        {secili === "gonderildi" ? <Islem gorunum="yesil" baslik="Hakediş Ödendi" aciklama={`${x.no} hakedişi ödendi olarak işaretlenecek ve iş tamamlananlara geçecek.`} onay="İşaretle" islem={hakedisIlerle.bind(null, x.siparis_id, "odendi")}><Check aria-hidden /> Ödendi</Islem> : null}
      </span>
    ) },
  ];

  return (
    <>
      <nav aria-label="Hakediş durumuna göre süz" className="mb-4 flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {SEKME.map((k) => (
          <Link key={k} href={k === "hazirlanacak" ? "/hakedis" : `/hakedis?d=${k}`} aria-current={secili === k ? "true" : undefined}
            className={cn("flex min-h-[84px] min-w-[150px] flex-1 shrink-0 flex-col justify-center rounded-xl border bg-card px-5 py-2 hover:bg-accent", secili === k && "border-ink bg-ink text-white hover:bg-ink")}>
            <span className={cn("text-xs text-muted-foreground", secili === k && "text-white/70")}>{HAKEDIS_AD[k]} · {ALT[k]}</span>
            <b className="text-2xl leading-tight font-semibold">{tum.filter((x) => durum(x) === k).length} <span className="text-sm font-medium">iş</span></b>
            <span className={cn("text-xs text-muted-foreground", secili === k && "text-white/70")}>{toplam(k) ?? "tutar girilmedi"}</span>
          </Link>
        ))}
      </nav>
      <Tablo ad="Hakedişler" sutunlar={sutunlar} satirlar={L} anahtar={(x) => x.siparis_id} enAz={980}
        href={(x) => ({ yol: `/hakedis/${x.siparis_id}`, ad: `${x.no} hakediş kalemleri` })}
        bos="Bu durumda hakediş yok. Kargo işi kapanınca, montajlı iş montaj bitince buraya düşer." />
    </>
  );
}

export default function Hakedis({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <SatisSekme />
      <div className="mb-5">
        <h1 className="text-5xl font-semibold tracking-tight">Hakediş</h1>
        <p className="mt-1 text-sm text-muted-foreground">Montajı ya da kargosu kapanan işler. Kalemleri ve fiyatları düzenle, gönderildi ve ödendi adımlarını işaretle</p>
      </div>
      <Suspense fallback={<div aria-busy="true" className="h-[60dvh] animate-pulse rounded-2xl border bg-card" />}>
        <Liste sp={searchParams} />
      </Suspense>
    </>
  );
}

import { Suspense } from "react";
import { YalnizMasaustu } from "@/components/masaustu";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Etiket } from "@/components/parca";
import { MIKTAR, PARA, kutu, sayidan } from "@/lib/para";
import { HAKEDIS_AD, TESLIM_AD, baslik, kisaAd, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { HakedisForm, type Satir, type Urun } from "./hakedis-form";

export const metadata = { title: "Hakediş Kalemleri · AtOlye 2.0" };
type Hk = { id: number; durum: string; tutar: number | null; fatura_no: string | null; bedelsiz: string | null; bedelsiz_not: string | null; duzeltme_at: string | null };
type Ham = { id: number; kaynak: string; birim: string; miktar: number; birim_fiyat: number | null; dahil: boolean; aciklama: string | null; urun: { kod: string; ad: string; tur: string } | null };
const BEDELSIZ: Record<string, string> = { garanti: "Garanti Kapsamında", bedelsiz: "Bedelsiz" };

/** Bir siparişin hakediş kalemleri. Adresteki numara sipariş numarasıdır (sipariş sayfasıyla aynı). */
async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const sid = +(await params).id;
  if (!Number.isInteger(sid)) notFound();
  const sb = await sunucuSb();
  const [is, hk] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il,kategori,teslim").eq("siparis_id", sid).maybeSingle(),
    sb.from("hakedis").select("id,durum,tutar,fatura_no,bedelsiz,bedelsiz_not,duzeltme_at").eq("siparis_id", sid).maybeSingle(),
  ]);
  const x = is.data as Pick<Is, "siparis_id" | "no" | "bayi" | "il" | "kategori" | "teslim"> | null;
  const h = hk.data as Hk | null;
  if (!x || !h) notFound();
  const acik = h.durum === "hazirlanacak", duzeltme = h.durum === "gonderildi" && !h.bedelsiz;
  const [K, U, FY] = await Promise.all([
    hepsi<Ham>((s) => s.from("hakedis_kalem").select("id,kaynak,birim,miktar,birim_fiyat,dahil,aciklama,urun(kod,ad,tur)").eq("hakedis_id", h.id).order("id"), sb),
    acik || duzeltme ? hepsi<Urun>((s) => s.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).order("kod"), sb) : Promise.resolve([] as Urun[]),
    acik || duzeltme ? sb.rpc("hakedis_fiyatlar", { p_hakedis: h.id }) : Promise.resolve({ data: null }),
  ]);
  // Müşterinin bugünkü liste fiyatları: Kalem Ekle penceresi ve Excel karşılaştırması bunu kullanır.
  const fiyatlar = Object.fromEntries((Array.isArray(FY.data) ? (FY.data as { urun_id: number; birim_fiyat: number | string }[]) : []).map((x) => [x.urun_id, kutu(sayidan(x.birim_fiyat, PARA), PARA)]));
  const satirlar: Satir[] = K.map((k) => ({ id: k.id, kaynak: k.kaynak === "ek" ? "ek" : "siparis", kod: k.urun?.kod ?? "", ad: k.urun?.ad ?? "", tur: k.urun?.tur ?? "", birim: k.birim, miktar: kutu(sayidan(k.miktar, MIKTAR), MIKTAR), fiyat: kutu(sayidan(k.birim_fiyat, PARA), PARA), dahil: k.dahil, aciklama: k.aciklama ?? "" }));

  return (
    <>
      <Link href={h.durum === "hazirlanacak" ? "/hakedis" : `/hakedis?d=${h.durum}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Hakediş
      </Link>
      <div className="mt-2 mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="t-sayfa"><Link href={`/siparis/${sid}`} className="sayi text-primary hover:underline">{x.no}</Link> · {kisaAd(x.bayi)}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {[x.kategori, baslik(x.il), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}
            <Etiket ton={h.durum === "odendi" ? "yesil" : h.durum === "gonderildi" ? "mavi" : "turuncu"}>{h.bedelsiz ? BEDELSIZ[h.bedelsiz] : HAKEDIS_AD[h.durum]}</Etiket>
            {h.fatura_no ? <span>Fatura {h.fatura_no}</span> : null}
            {h.duzeltme_at ? <span className="rozet bg-warn-soft text-warn">Gönderildikten sonra düzeltildi · {new Date(h.duzeltme_at).toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" })}</span> : null}
          </p>
          {h.bedelsiz_not ? <p className="mt-1 text-sm">{h.bedelsiz_not}</p> : null}
        </div>
        <Link href={`/hakedis/${sid}/dokum`} className="inline-flex h-[34px] items-center gap-1.5 rounded-[9px] border border-border bg-card px-3.5 text-sm font-medium whitespace-nowrap hover:bg-tile">Dökümü Yazdır</Link>
      </div>
      <HakedisForm key={K.map((k) => [k.id, k.miktar, k.birim_fiyat, k.dahil, k.aciklama].join(":")).join("|") + h.durum} hid={h.id} sid={sid} no={x.no} acik={acik} duzeltme={duzeltme} ilk={satirlar} urunler={U} katalog={x.kategori ?? null} fiyatlar={fiyatlar} />
    </>
  );
}

export default function HakedisKalemleri({ params }: { params: Promise<{ id: string }> }) {
  return (
    <YalnizMasaustu ad="Hakediş Kalemleri" yerine={[{ href: "/hakedis", ad: "Hakediş Listesi" }, { href: "/ana", ad: "Ana Ekran" }]}>
      <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
        <Icerik params={params} />
      </Suspense>
    </YalnizMasaustu>
  );
}

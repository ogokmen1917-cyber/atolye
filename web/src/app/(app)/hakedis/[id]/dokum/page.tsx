// Hakediş Dökümü: müşteriye giden kağıt. Hakedişe dahil kalemler, birim fiyat, tutar ve KDV hariç toplam. A4'e basılır.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BelgeBasligi } from "@/components/belge-basligi";
import { YazdirDugme } from "@/components/rapor-arac";
import { MIKTAR, PARA, paraYaz, sayidan, topla, tutar, yaz } from "@/lib/para";
import { HAKEDIS_AD, baslik, bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Hakediş Dökümü · AtOlye 2.0" };
type Hk = { id: number; durum: string; fatura_no: string | null; bedelsiz: string | null };
type Ham = { id: number; kaynak: string; birim: string; miktar: number; birim_fiyat: number | null; dahil: boolean; aciklama: string | null; urun: { kod: string; ad: string; tur: string } | null };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const sid = +(await params).id;
  if (!Number.isInteger(sid) || sid <= 0) notFound();
  const sb = await sunucuSb();
  const [is, hk] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il,ilce,kategori,musteri").eq("siparis_id", sid).maybeSingle(),
    sb.from("hakedis").select("id,durum,fatura_no,bedelsiz").eq("siparis_id", sid).maybeSingle(),
  ]);
  const x = is.data as { no: string; bayi: string | null; il: string | null; ilce: string | null; kategori: string | null; musteri: string | null } | null;
  const h = hk.data as Hk | null;
  if (!x || !h) notFound();
  const K = (await hepsi<Ham>((s) => s.from("hakedis_kalem").select("id,kaynak,birim,miktar,birim_fiyat,dahil,aciklama,urun(kod,ad,tur)").eq("hakedis_id", h.id).order("id"), sb)).filter((k) => k.dahil);
  const satir = K.map((k) => { const m = sayidan(k.miktar, MIKTAR), f = sayidan(k.birim_fiyat, PARA); return { k, m, f, t: m != null && f != null ? tutar(m, f) : null }; });
  const toplam = topla(satir.map((r) => r.t ?? 0n)), fiyatsiz = satir.filter((r) => r.t == null).length;

  return (
    <>
      <Link href={`/hakedis/${sid}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Hakediş Kalemleri</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <h1 className="t-sayfa">Hakediş Dökümü</h1>
        <YazdirDugme />
      </div>
      {fiyatsiz ? <p role="alert" className="mb-3 rounded-md bg-warn-soft px-3 py-2 text-sm text-warn print:hidden"><span className="sayi font-semibold">{fiyatsiz}</span> kalemin fiyatı yok; toplam eksik çıkar. Önce Hakediş Kalemleri ekranında fiyatları tamamla.</p> : null}

      <article aria-label="Hakediş dökümü" className="kagit mx-auto max-w-[800px] rounded-lg border border-border bg-white p-8 text-foreground print:max-w-none print:rounded-none print:border-0 print:p-0">
        <BelgeBasligi belge="Hakediş Dökümü" alt={[x.musteri ? baslik(x.musteri) : null, x.kategori].filter(Boolean).join(" · ") || undefined}
          sag={<><p className="sayi text-2xl font-semibold">{x.no}</p><p className="sayi">{tarih(bugunTr())}{h.fatura_no ? ` · Fatura ${h.fatura_no}` : ""}</p></>} />

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-b border-border py-4 text-sm">
          <div><dt className="text-muted-foreground">İstasyon / Bayi</dt><dd className="font-medium">{kisaAd(x.bayi)}</dd></div>
          <div><dt className="text-muted-foreground">İl · İlçe</dt><dd className="font-medium">{[baslik(x.il), x.ilce ? baslik(x.ilce) : null].filter(Boolean).join(" · ") || "-"}</dd></div>
          <div><dt className="text-muted-foreground">Durum</dt><dd className="font-medium">{h.bedelsiz ? "Bedelsiz" : HAKEDIS_AD[h.durum] ?? h.durum}</dd></div>
          <div><dt className="text-muted-foreground">Kalem</dt><dd className="sayi font-medium">{satir.length}</dd></div>
        </dl>

        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-foreground text-left">
              <th className="w-10 py-2 font-medium">#</th>
              <th className="w-32 py-2 font-medium">Kod</th>
              <th className="py-2 font-medium">Kalem</th>
              <th className="w-24 py-2 text-right font-medium">Miktar</th>
              <th className="w-28 py-2 text-right font-medium">Birim Fiyat</th>
              <th className="w-32 py-2 text-right font-medium">Tutar</th>
            </tr>
          </thead>
          <tbody>
            {satir.length ? satir.map((r, i) => (
              <tr key={r.k.id} className="break-inside-avoid border-b border-border align-top">
                <td className="sayi py-2">{i + 1}</td>
                <td className="sayi py-2 pr-2 break-all">{r.k.urun?.kod ?? ""}</td>
                <td className="py-2">{baslik(r.k.urun?.ad ?? "Kalem")}{r.k.kaynak === "ek" ? <span className="text-muted-foreground"> · ek kalem</span> : null}{r.k.aciklama ? <span className="block text-xs text-muted-foreground">{r.k.aciklama}</span> : null}</td>
                <td className="sayi py-2 text-right whitespace-nowrap">{r.m != null ? yaz(r.m, MIKTAR) : "-"} {r.k.birim}</td>
                <td className="sayi py-2 text-right whitespace-nowrap">{r.f != null ? paraYaz(r.f) : "-"}</td>
                <td className="sayi py-2 text-right font-medium whitespace-nowrap">{r.t != null ? paraYaz(r.t) : "-"}</td>
              </tr>
            )) : <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Hakedişe dahil kalem yok.</td></tr>}
          </tbody>
          <tfoot>
            <tr><td colSpan={5} className="pt-3 text-right font-medium">Toplam (KDV Hariç)</td><td className="sayi pt-3 text-right text-base font-semibold whitespace-nowrap">{paraYaz(toplam)}</td></tr>
          </tfoot>
        </table>

        <footer className="mt-12 grid grid-cols-2 gap-10 text-sm">
          {["Hazırlayan", "Onaylayan"].map((a) => (
            <div key={a} className="break-inside-avoid"><p className="font-medium">{a}</p><p className="mt-1 text-muted-foreground">Ad Soyad, tarih, imza</p><div className="mt-10 border-b border-foreground" /></div>
          ))}
        </footer>
      </article>
    </>
  );
}

export default function HakedisDokumu({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<p className="t-yan">Yükleniyor…</p>}><Icerik params={params} /></Suspense>;
}

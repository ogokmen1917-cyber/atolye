// Siparişin basılan formları: Sipariş Formu (üretime ve dosyaya), Montaj İş Emri (ekibin elinde), Teslim Tutanağı (bayiye imzalatılır).
// Üçü aynı sayfadır; `t` hangi formun basılacağını seçer. Fiyat yazmaz. A4'e tek sayfa basılır, ekranda da aynı düzen görünür.
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BelgeBasligi } from "@/components/belge-basligi";
import { YazdirDugme } from "@/components/rapor-arac";
import { baslik, bugunTr, kisaAd, tarih, type Is, IS_SUTUN } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Sipariş Formları · AtOlye 2.0" };
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const FORM = { siparis: "Sipariş Formu", survey: "Survey Formu", montaj: "Montaj İş Emri", teslim: "Teslim Tutanağı" } as const;
type Tur = keyof typeof FORM;
type KD = { kalem_id: number; kod: string | null; ad: string | null; tur: string; miktar: number; birim?: string | null };
const adet = (n: number) => String(+n).replace(".", ",");

async function Icerik({ pr, sp }: { pr: Promise<{ id: string }>; sp: Promise<{ t?: string }> }) {
  const id = +(await pr).id, p = await sp;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  const [S, K, A] = await Promise.all([
    sb.from("satis_liste").select(`${IS_SUTUN},musteri`).eq("siparis_id", id).maybeSingle(),
    sb.from("kalem_durum").select("kalem_id,kod,ad,tur,miktar").eq("siparis_id", id).order("kalem_id"),
    sb.from("siparis").select("aciklama").eq("id", id).maybeSingle(),
  ]);
  const is = S.data as unknown as (Is & { musteri?: string | null }) | null;
  if (!is) notFound();
  const t: Tur = p.t === "montaj" || p.t === "teslim" || p.t === "survey" ? p.t : "siparis";
  // Hizmet kalemleri (montaj, nakliye) işçiliktir: ekibin ve bayinin kağıdında yer almaz.
  const kalemler = ((K.data ?? []) as KD[]).filter((k) => t === "siparis" || k.tur !== "hizmet");
  const not = (A.data as { aciklama?: string | null } | null)?.aciklama ?? null;
  const imza = t === "siparis" ? ["Siparişi Açan", "Üretim Müdürü"] : t === "survey" ? ["Survey Yapan", "Bayi Yetkilisi"] : t === "montaj" ? ["Ekip Sorumlusu", "Bayi Yetkilisi"] : ["Teslim Eden", "Teslim Alan"];
  const son = t === "siparis" ? "Kontrol" : t === "survey" ? "Uygun" : t === "montaj" ? "Takıldı" : "Teslim";

  return (
    <>
      <Link href={`/siparis/${id}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> {is.no}</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <h1 className="t-sayfa">{FORM[t]}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Form türü" className="anahtar">
            {(Object.keys(FORM) as Tur[]).filter((k) => k === "siparis" || k === "teslim" || is.teslim === "montajli").map((k) => (
              <Link key={k} href={`/siparis/${id}/form${k === "siparis" ? "" : `?t=${k}`}`} aria-current={t === k ? "true" : undefined} className="anahtar-oge">{FORM[k]}</Link>
            ))}
          </nav>
          <YazdirDugme />
        </div>
      </div>

      <article aria-label={FORM[t]} className="kagit mx-auto max-w-[800px] rounded-lg border border-border bg-white p-8 text-foreground print:max-w-none print:rounded-none print:border-0 print:p-0">
        <BelgeBasligi belge={FORM[t]} alt={[is.musteri ? baslik(is.musteri) : null, is.kategori].filter(Boolean).join(" · ") || undefined}
          sag={<><p className="sayi text-2xl font-semibold">{is.no}</p><p className="sayi">Basım {tarih(bugunTr())}</p></>} />

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-b border-border py-4 text-sm">
          <div><dt className="text-muted-foreground">İstasyon / Bayi</dt><dd className="font-medium">{kisaAd(is.bayi)}</dd></div>
          <div><dt className="text-muted-foreground">İl · İlçe</dt><dd className="font-medium">{[baslik(is.il), is.ilce ? baslik(is.ilce) : null].filter(Boolean).join(" · ") || "-"}</dd></div>
          <div><dt className="text-muted-foreground">Yetkili</dt><dd className="font-medium">{[is.yetkili ? baslik(is.yetkili) : null, is.telefon].filter(Boolean).join(" · ") || "-"}</dd></div>
          <div><dt className="text-muted-foreground">Teslim Şekli · Termin</dt><dd className="font-medium">{[TESLIM[is.teslim ?? ""], is.termin ? tarih(is.termin) : null].filter(Boolean).join(" · ") || "-"}</dd></div>
          {t === "montaj" || t === "teslim" ? <>
            <div><dt className="text-muted-foreground">Montaj Ekibi</dt><dd className="font-medium">{is.montaj_ekip ? baslik(is.montaj_ekip) : "Atanmadı"}</dd></div>
            <div><dt className="text-muted-foreground">Montaj Günü</dt><dd className="font-medium">{is.montaj_randevu ? tarih(is.montaj_randevu) : "Planlanmadı"}</dd></div>
          </> : null}
        </dl>

        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-foreground text-left">
              <th className="w-10 py-2 font-medium">#</th>
              <th className="w-32 py-2 font-medium">Kod</th>
              <th className="py-2 font-medium">Kalem</th>
              <th className="w-20 py-2 text-right font-medium">Adet</th>
              {t === "montaj" ? <><th className="w-20 py-2 text-center font-medium">Hasarlı</th><th className="w-20 py-2 text-center font-medium">Gelmeyen</th></> : null}
              {t === "survey" ? <th className="w-56 py-2 pl-4 font-medium">Yerinde Ölçü ve Not</th> : null}
              <th className="w-20 py-2 text-center font-medium">{son}</th>
            </tr>
          </thead>
          <tbody>
            {kalemler.length ? kalemler.map((k, i) => (
              <tr key={k.kalem_id} className="break-inside-avoid border-b border-border">
                <td className="sayi py-2">{i + 1}</td>
                <td className="sayi py-2 pr-2 break-all">{k.kod ?? ""}</td>
                <td className="py-2">{baslik(k.ad ?? "Kalem")}</td>
                <td className="sayi py-2 text-right">{adet(k.miktar)}</td>
                {t === "montaj" ? <><td className="py-2"><span aria-hidden className="mx-auto block h-5 w-12 border-b border-foreground" /></td><td className="py-2"><span aria-hidden className="mx-auto block h-5 w-12 border-b border-foreground" /></td></> : null}
                {t === "survey" ? <td className="py-2 pl-4"><span aria-hidden className="block h-6 border-b border-foreground" /></td> : null}
                <td className="py-2"><span aria-hidden className="mx-auto block size-4 border border-foreground" /></td>
              </tr>
            )) : <tr><td colSpan={t === "montaj" ? 7 : t === "survey" ? 6 : 5} className="py-6 text-center text-muted-foreground">Bu siparişte kalem yok.</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={3} className="pt-2 font-medium">Toplam</td><td className="pt-2 text-right font-medium"><span className="sayi">{kalemler.length}</span> kalem</td><td colSpan={t === "montaj" ? 3 : t === "survey" ? 2 : 1} /></tr></tfoot>
        </table>

        {not && t !== "teslim" ? <p className="mt-4 rounded-md border border-border px-3 py-2 text-sm"><b className="font-medium">Not:</b> {not}</p> : null}
        {t === "montaj" ? <div className="mt-4 text-sm"><p className="font-medium">Sahada Görülenler</p><div className="mt-7 border-b border-border" /><div className="mt-7 border-b border-border" /></div> : null}
        {t === "survey" ? <div className="mt-4 text-sm"><p className="font-medium">Kroki ve Yerleşim</p><div aria-hidden className="mt-2 h-44 rounded-md border border-border" /><p className="mt-3 font-medium">Zemin, Elektrik ve Erişim Notları</p><div className="mt-7 border-b border-border" /><div className="mt-7 border-b border-border" /></div> : null}
        {t === "teslim" ? <p className="mt-4 text-sm">Yukarıda yazılı ürünler eksiksiz ve hasarsız olarak teslim alınmış, montajı yapılmıştır. Varsa eksik ya da kusur aşağıya yazılır.</p> : null}
        {t === "teslim" ? <div className="mt-7 border-b border-border" /> : null}

        <footer className="mt-12 grid grid-cols-2 gap-10 text-sm">
          {imza.map((a) => (
            <div key={a} className="break-inside-avoid"><p className="font-medium">{a}</p><p className="mt-1 text-muted-foreground">Ad Soyad, tarih, imza</p><div className="mt-10 border-b border-foreground" /></div>
          ))}
        </footer>
      </article>
    </>
  );
}

export default function SiparisFormu({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  return <Suspense fallback={<p className="t-yan">Yükleniyor…</p>}><Icerik pr={params} sp={searchParams} /></Suspense>;
}

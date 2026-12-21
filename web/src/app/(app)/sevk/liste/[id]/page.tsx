// Sevk Listesi: bir sevkiyatın araçla giden kâğıdı. Kalem kalem kaç parça yüklendiği, alıcı ve araç bilgisi,
// teslim eden ve teslim alan imza alanları. A4'e tek sayfa basılır; ekranda da aynı düzen görünür.
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { YazdirDugme } from "@/components/rapor-arac";
import { baslik, kisaAd, type Is, IS_SUTUN } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Sevk Listesi · AtOlye 2.0" };
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
type Sevk = { id: number; siparis_id: number; at: string; arac: string | null; plaka: string | null; sofor: string | null; aciklama: string | null; kargo_firma: string | null; sevk_parca: { parca_id: number }[]; sevk_kalem: { kalem_id: number; miktar: number }[] | null };
type KD = { kalem_id: number; kod: string | null; ad: string | null; tur: string; miktar: number };

async function Icerik({ pr }: { pr: Promise<{ id: string }> }) {
  const id = +(await pr).id;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  const { data } = await sb.from("sevk").select("id,siparis_id,at,arac,plaka,sofor,aciklama,kargo_firma,sevk_parca(parca_id),sevk_kalem(kalem_id,miktar)").eq("id", id).maybeSingle();
  const s = data as unknown as Sevk | null;
  if (!s) notFound();
  const [S, K, T] = await Promise.all([
    sb.from("satis_liste").select(IS_SUTUN).eq("siparis_id", s.siparis_id).maybeSingle(),
    sb.from("kalem_durum").select("kalem_id,kod,ad,tur,miktar").eq("siparis_id", s.siparis_id).order("kalem_id"),
    sb.from("sevk").select("id").eq("siparis_id", s.siparis_id).order("at"),
  ]);
  const is = S.data as Is | null;
  if (!is) notFound();
  const kalemler = (K.data ?? []) as KD[];
  const pid = s.sevk_parca.map((p) => p.parca_id);
  const parcalar = pid.length ? await hepsi<{ id: number; kalem_id: number; no: number }>((q) => q.from("parca").select("id,kalem_id,no").in("id", pid).order("no"), sb) : [];
  const toplam = new Map<number, number>();
  // Her kalemin toplam parça sayısı "3 / 5" yazmak için gerekir.
  const tumParca = kalemler.length ? await hepsi<{ kalem_id: number }>((q) => q.from("parca").select("kalem_id").in("kalem_id", kalemler.map((k) => k.kalem_id)).neq("durum", "iptal"), sb) : [];
  for (const p of tumParca) toplam.set(p.kalem_id, (toplam.get(p.kalem_id) ?? 0) + 1);

  const satir = kalemler.flatMap((k) => {
    const pk = parcalar.filter((p) => p.kalem_id === k.kalem_id);
    const stok = (s.sevk_kalem ?? []).find((x) => x.kalem_id === k.kalem_id);
    if (pk.length) return [{ k, adet: pk.length, top: toplam.get(k.kalem_id) ?? pk.length, nolar: pk.map((p) => p.no).join(", ") }];
    if (stok) return [{ k, adet: +stok.miktar, top: +k.miktar, nolar: "stok" }];
    return [];
  });
  const kacinci = ((T.data ?? []) as { id: number }[]).findIndex((x) => x.id === s.id) + 1;
  const tarih = new Date(s.at).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
  const toplamAdet = satir.reduce((a, r) => a + r.adet, 0);

  return (
    <>
      <Link href={`/sevk/yukle/${s.siparis_id}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Yükleme</Link>
      <div className="mt-1 mb-4 flex flex-wrap items-end justify-between gap-3 print:hidden">
        <h1 className="t-sayfa">Sevk Listesi</h1>
        <YazdirDugme />
      </div>

      <article aria-label="Sevk listesi" className="mx-auto max-w-[800px] rounded-2xl bg-white p-8 text-foreground shadow-kabarik print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-foreground pb-4">
          <div>
            <p className="text-sm font-semibold">Osmanlı Reklam</p>
            <h2 className="mt-1 text-2xl font-semibold">Sevk Listesi</h2>
            <p className="mt-1 text-sm">{kacinci > 0 ? `${kacinci}. sevkiyat · ` : ""}{tarih}</p>
          </div>
          <div className="text-right">
            <p className="sayi text-2xl font-medium text-primary print:text-foreground">{is.no}</p>
            <p className="sayi text-sm">Sevk No S{s.id}</p>
          </div>
        </header>

        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 border-b border-border py-4 text-sm">
          <div><dt className="text-muted-foreground">Alıcı</dt><dd className="font-medium">{kisaAd(is.bayi)}</dd></div>
          <div><dt className="text-muted-foreground">İl · Teslim</dt><dd className="font-medium">{[baslik(is.il), TESLIM[is.teslim ?? ""]].filter(Boolean).join(" · ") || "-"}</dd></div>
          <div><dt className="text-muted-foreground">Yetkili</dt><dd className="font-medium">{[is.yetkili ? baslik(is.yetkili) : null, is.telefon].filter(Boolean).join(" · ") || "-"}</dd></div>
          <div><dt className="text-muted-foreground">Araç</dt><dd className="font-medium">{[s.plaka, s.sofor ? baslik(s.sofor) : null, s.arac, s.kargo_firma].filter(Boolean).join(" · ") || "-"}</dd></div>
        </dl>

        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-foreground text-left">
              <th className="w-10 py-2 font-medium">#</th>
              <th className="w-28 py-2 font-medium">Kod</th>
              <th className="py-2 font-medium">Kalem</th>
              <th className="w-24 py-2 text-right font-medium">Yüklenen</th>
              <th className="w-28 py-2 pl-4 font-medium">Parça No</th>
              <th className="w-14 py-2 text-center font-medium">Kontrol</th>
            </tr>
          </thead>
          <tbody>
            {satir.length ? satir.map((r, i) => (
              <tr key={r.k.kalem_id} className="break-inside-avoid border-b border-border">
                <td className="sayi py-2">{i + 1}</td>
                <td className="sayi py-2">{r.k.kod ?? ""}</td>
                <td className="py-2">{baslik(r.k.ad ?? "Kalem")}</td>
                <td className="py-2 text-right"><span className="sayi">{r.adet}</span><span className="text-muted-foreground"> / <span className="sayi">{r.top}</span></span></td>
                <td className="sayi py-2 pl-4 text-xs">{r.nolar}</td>
                <td className="py-2"><span aria-hidden className="mx-auto block size-4 border border-foreground" /></td>
              </tr>
            )) : <tr><td colSpan={6} className="py-6 text-center text-muted-foreground">Bu sevkiyata kalem kaydedilmemiş.</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={3} className="pt-2 font-medium">Toplam</td><td className="pt-2 text-right font-medium"><span className="sayi">{toplamAdet}</span> adet</td><td colSpan={2} /></tr></tfoot>
        </table>

        {s.aciklama ? <p className="mt-4 rounded-lg bg-tile px-3 py-2 text-sm print:border print:border-border"><b className="font-medium">Not:</b> {s.aciklama}</p> : null}

        <footer className="mt-12 grid grid-cols-2 gap-10 text-sm">
          {["Teslim Eden", "Teslim Alan"].map((a) => (
            <div key={a}><p className="font-medium">{a}</p><p className="mt-1 text-muted-foreground">Ad Soyad, imza</p><div className="mt-10 border-b border-foreground" /></div>
          ))}
        </footer>
      </article>
    </>
  );
}

export default function SevkListesi({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik pr={params} /></Suspense>;
}

// Yükleme ekranı: bir işin sıradaki sevkiyatı. 1.0'daki kurgu: solda sevkiyat özeti ve onay, sağda sevke hazır kalemler,
// gitmeyecekler ve önceki sevkiyatlar. Seçim ve gönderme istemci bileşenindedir (Yukleme).
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { sevkHazirlik } from "@/lib/islem";
import { baslik, kisaAd, type Is, IS_SUTUN } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { Yukleme, type Onceki, type Gitmez } from "./yukleme";

export const metadata = { title: "Yükleme · AtOlye 2.0" };
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
type KD = { kalem_id: number; kod: string | null; ad: string | null; tur: string; miktar: number; bekliyor: number; uretimde: number; su_an_bolum: string | null };

async function Icerik({ pr }: { pr: Promise<{ id: string }> }) {
  const id = +(await pr).id;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  if (!ben) redirect("/giris");
  const [S, veri, K, M, G] = await Promise.all([
    sb.from("satis_liste").select(IS_SUTUN).eq("siparis_id", id).maybeSingle(),
    sevkHazirlik(id),
    sb.from("kalem_durum").select("kalem_id,kod,ad,tur,miktar,bekliyor,uretimde,su_an_bolum").eq("siparis_id", id).order("kalem_id"),
    sb.from("montaj_isi").select("randevu,ekip(ad)").eq("siparis_id", id).maybeSingle(),
    sb.from("sevk").select("id,at,arac,plaka,sofor,aciklama,sevk_parca(parca_id)").eq("siparis_id", id).order("at"),
  ]);
  const is = S.data as Is | null;
  if (!is) notFound();
  const gitmez: Gitmez[] = ((K.data ?? []) as KD[]).filter((k) => k.tur === "uretim" && (k.bekliyor ?? 0) + (k.uretimde ?? 0) > 0)
    .map((k) => ({ kod: k.kod ?? "", ad: k.ad ?? "Kalem", adet: (k.bekliyor ?? 0) + (k.uretimde ?? 0), yer: k.uretimde ? `üretimde${k.su_an_bolum ? `, ${baslik(k.su_an_bolum)}` : ""}` : "üretime girmedi" }));
  const onceki: Onceki[] = ((G.data ?? []) as unknown as { id: number; at: string; arac: string | null; plaka: string | null; sofor: string | null; aciklama: string | null; sevk_parca: { parca_id: number }[] }[])
    .map((g) => ({ id: g.id, at: g.at, parca: g.sevk_parca.length, arac: [g.plaka, g.sofor ? baslik(g.sofor) : null, g.arac].filter(Boolean).join(" · "), not: g.aciklama }));
  const m = M.data as unknown as { randevu: string | null; ekip: { ad: string } | null } | null;
  const sevkEder = ben.rol === "sevkiyat" || ben.rol === "yonetici";

  return (
    <>
      <Link href="/sevk" className="inline-flex items-center gap-1 t-yan hover:text-foreground"><ChevronLeft className="size-4" aria-hidden /> Sevkiyat</Link>
      <header className="mt-1 mb-4">
        <h1 className="t-sayfa"><span className="sayi text-primary">{is.no}</span> · {kisaAd(is.bayi)}</h1>
        <p className="t-yan">{[baslik(is.il), TESLIM[is.teslim ?? ""], is.kategori, `${(K.data ?? []).length} kalem`].filter(Boolean).join(" · ")}</p>
      </header>
      <Yukleme siparis={id} no={is.no} ad={kisaAd(is.bayi)} veri={veri} gitmez={gitmez} onceki={onceki} kacinci={onceki.length + 1}
        ekip={m?.ekip?.ad ? baslik(m.ekip.ad) : null} randevu={m?.randevu ?? null} montajli={is.teslim === "montajli"} yetki={sevkEder} />
    </>
  );
}

export default function YuklemeSayfasi({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik pr={params} /></Suspense>;
}

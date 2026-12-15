// Okutulan parçanın sayfası: hangi sipariş, hangi ürün, rotada nerede. Sıradaki bölümün "bitti" bildirimi buradan yapılır.
import { Suspense } from "react";
import Link from "next/link";
import { Check, ClipboardList, QrCode } from "lucide-react";
import { Islem } from "@/components/islem";
import { BosDurum, KatIkon } from "@/components/parca";
import { Tik } from "@/components/tik";
import { adimMiktarBildir } from "@/lib/islem";
import { MIKTAR, kutu, sayidan, yaz } from "@/lib/para";
import { baslik, katRenk, kisaAd } from "@/lib/satis";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Parça · AtOlye 2.0" };
const KOD = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Adim = { id: number; sira: number; bolum_id: number; durum: string; biten: number };
type Parca = { id: number; no: number; miktar: number; durum: string; kalem_id: number; adim: Adim[]; kalem: { siparis_id: number; birim: string | null; urun: { kod: string; ad: string } | null } | null };
const DURUM: Record<string, string> = { bekliyor: "Üretim Bekliyor", uretimde: "Üretimde", hazir: "Hazır · Sevk Bekliyor", sevk: "Sevk Edildi", teslim: "Teslim Edildi", iptal: "İptal" };
const m = (v: number | null | undefined) => sayidan(v ?? 0, MIKTAR) ?? 0n;

async function Icerik({ params }: { params: Promise<{ qr: string }> }) {
  const qr = (await params).qr;
  const tekrar = <Link href="/oku" className="mx-auto mt-4 flex h-11 w-fit items-center gap-2 rounded-[10px] bg-navy px-5 text-sm font-medium text-white"><QrCode className="size-[18px]" aria-hidden />Başka Parça Okut</Link>;
  if (!KOD.test(qr)) return <><BosDurum baslik="Bu kod bir parça etiketi değil">Parçanın üstündeki AtOlye etiketini okut.</BosDurum>{tekrar}</>;
  const sb = await sunucuSb();
  const { data } = await sb.from("parca").select("id,no,miktar,durum,kalem_id,adim(id,sira,bolum_id,durum,biten),kalem(siparis_id,birim,urun(kod,ad))").eq("qr", qr.toLowerCase()).maybeSingle();
  const p = data as unknown as Parca | null;
  if (!p?.kalem) return <><BosDurum baslik="Parça bulunamadı">Etiket eski bir siparişe ait olabilir ya da bu parçayı görme yetkin yok.</BosDurum>{tekrar}</>;
  const [I, B, N] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il,kategori").eq("siparis_id", p.kalem.siparis_id).maybeSingle(),
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("parca").select("id", { count: "exact", head: true }).eq("kalem_id", p.kalem_id),
  ]);
  const x = I.data as { siparis_id: number; no: string; bayi: string | null; il: string | null; kategori: string | null } | null;
  const bolum = new Map(((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => [b.id, b]));
  const A = [...(p.adim ?? [])].sort((a, b) => a.sira - b.sira), hedef = m(p.miktar), birim = p.kalem.birim ?? "adet";
  const uretimde = p.durum === "bekliyor" || p.durum === "uretimde";
  // Sıradaki adım: bitmemiş ilk adım. Bildirilebilecek miktar, önceki bölümden gelen kadardır.
  const i = uretimde ? A.findIndex((a) => a.durum !== "bitti") : -1, su = i >= 0 ? A[i] : null;
  const gelen = su ? (i > 0 ? m(A[i - 1].biten) : hedef) : 0n, yap = su && su.durum !== "onay_bekliyor" ? (gelen < hedef ? gelen : hedef) - m(su.biten) : 0n;
  const suAd = su ? baslik(bolum.get(su.bolum_id)?.ad ?? "") : "", urun = p.kalem.urun;

  return (
    <div className="mx-auto max-w-[640px]">
      <section className="overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
        <header className={cn("flex items-center gap-3 px-5 py-4", katRenk(x?.kategori ?? null))}>
          <KatIkon kat={x?.kategori ?? null} />
          <div className="min-w-0">
            <p className="text-sm text-foreground/70">Parça <span className="sayi font-medium">{p.no}{N.count ? ` / ${N.count}` : ""}</span> · {DURUM[p.durum] ?? p.durum}</p>
            <h1 className="t-sayfa">{baslik(urun?.ad ?? "Ürün")}</h1>
            <p className="text-sm"><span className="sayi font-semibold text-primary">{urun?.kod}</span> · <span className="sayi">{yaz(hedef, MIKTAR)}</span> {birim}</p>
          </div>
        </header>
        <dl className="grid grid-cols-2 border-t border-background">
          <div className="px-5 py-3"><dt className="t-kucuk">Sipariş</dt><dd className="sayi font-semibold text-primary">{x?.no ?? "—"}</dd></div>
          <div className="border-l border-background px-5 py-3"><dt className="t-kucuk">İstasyon</dt><dd className="truncate font-medium">{kisaAd(x?.bayi ?? null)}{x?.il ? <span className="ml-1.5 text-sm font-normal text-muted-foreground">{baslik(x.il)}</span> : null}</dd></div>
        </dl>
      </section>

      <section aria-label="Rota" className="mt-3 rounded-2xl bg-card px-5 py-4 shadow-kabarik-kucuk">
        <h2 className="mb-3 text-sm font-semibold">Rota</h2>
        <ol className="grid gap-2">
          {A.map((a) => {
            const b = bolum.get(a.bolum_id), bitti = !uretimde || a.durum === "bitti", burada = a.id === su?.id;
            return (
              <li key={a.id} aria-current={burada ? "step" : undefined} className={cn("flex min-h-10 items-center gap-3 rounded-xl px-2.5", burada && "bg-navy-soft")}>
                <span className={cn("sayi grid h-7 min-w-10 place-items-center rounded-lg px-1.5 text-xs font-medium", bitti ? "bg-done-soft text-[#2F7A57]" : burada ? "bg-navy text-white" : "bg-yuz text-muted-foreground shadow-gomuk")}>{b?.kod ?? "?"}</span>
                <span className={cn("min-w-0 flex-1 truncate", burada && "font-medium")}>{baslik(b?.ad ?? "")}</span>
                <span className="text-sm text-muted-foreground">{bitti ? <span className="inline-flex items-center gap-1 text-done"><Check className="size-4" strokeWidth={2.6} aria-hidden />Bitti</span> : burada ? <span className="sayi">{yaz(m(a.biten), MIKTAR)} / {yaz(hedef, MIKTAR)}</span> : "Sırada"}</span>
              </li>
            );
          })}
        </ol>
        {!A.length ? <p className="t-yan">Bu parçanın rotası yok.</p> : null}
      </section>

      <section aria-label="İşlem" className="mt-3 grid gap-2">
        {su && yap > 0n ? (hedef === 1000n
          ? <div className="flex items-center gap-3 rounded-2xl bg-yuz p-3 shadow-kabarik-kucuk"><span className="min-w-0 flex-1 pl-2"><b className="block font-medium">{suAd} Bitti mi?</b><span className="t-yan">Onaylayınca parça sonraki bölüme geçer.</span></span><span className="flex w-28"><Tik buyuk ad={`${suAd} bitti, sonraki bölüme geç`} islem={adimMiktarBildir.bind(null, [{ id: su.id, en: Number(yap) / 1000, biten: Number(m(su.biten)) / 1000 }])} /></span></div>
          : <Islem gorunum="koyu" className="h-12 w-full justify-center rounded-[10px]" baslik="Biten Miktarı Bildir" aciklama={`${x?.no ?? ""} · ${baslik(urun?.ad ?? "")} · ${suAd}. Şu an en çok ${yaz(yap, MIKTAR)} ${birim} bildirilebilir.`}
              alanlar={[{ k: "miktar", etiket: `Biten Miktar (${birim})`, zorunlu: true, ilk: kutu(yap, MIKTAR) }]} onay="Bildir" islem={adimMiktarBildir.bind(null, [{ id: su.id, en: Number(yap) / 1000, biten: Number(m(su.biten)) / 1000 }])}><Check aria-hidden />{suAd}: Miktar Gir</Islem>
        ) : su ? <p className="rounded-2xl bg-yuz px-5 py-4 t-yan shadow-gomuk">{su.durum === "onay_bekliyor" ? "Çizim değişti; fark kartı onaylanmadan bu parça ilerlemez." : "Önceki bölüm bitmeden bu bölümde bildirim yapılamaz."}</p>
          : <p className="flex items-center gap-2 rounded-2xl bg-done-soft px-5 py-4 font-medium text-[#2F7A57]"><Check className="size-5" strokeWidth={2.6} aria-hidden />{DURUM[p.durum] ?? "Hazır"}</p>}
        <div className="flex flex-wrap gap-2">
          <Link href="/oku" className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] bg-navy-soft px-4 text-sm font-medium text-[#1C1C1A] shadow-kabarik-kucuk"><QrCode className="size-[18px]" aria-hidden />Başka Parça Okut</Link>
          {x ? <Link href={`/uretim/is/${x.siparis_id}`} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[10px] bg-navy-soft px-4 text-sm font-medium text-[#1C1C1A] shadow-kabarik-kucuk"><ClipboardList className="size-[18px]" aria-hidden />İş Kartı</Link> : null}
        </div>
      </section>
    </div>
  );
}

export default function ParcaSayfasi({ params }: { params: Promise<{ qr: string }> }) {
  return <Suspense fallback={<div aria-busy="true" className="mx-auto h-[60dvh] max-w-[640px] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} /></Suspense>;
}

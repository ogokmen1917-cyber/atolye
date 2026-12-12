import { Suspense } from "react";
import Link from "next/link";
import { Check, Send } from "lucide-react";
import { Islem } from "@/components/islem";
import { SatisSekme } from "@/components/satis-sekme";
import { hakedisIlerle } from "@/lib/islem";
import { HAKEDIS_AD, TESLIM_AD, baslik, katRenk, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Hakediş · AtOlye 2.0" };
type Arama = Promise<{ d?: string }>;
type Satir = Is & { hakedis_tutar: number | null };
type Hk = { siparis_id: number; durum: string; tutar: number | null; bedelsiz: string | null; fatura_no: string | null; olustu_at: string | null; gonderildi_at: string | null; odendi_at: string | null };
const SEKME = ["hazirlanacak", "gonderildi", "odendi"];
const ALT: Record<string, string> = { hazirlanacak: "sizde bekliyor", gonderildi: "ödeme bekliyor", odendi: "kapandı" };
const HAP: Record<string, string> = { hazirlanacak: "bg-warn text-foreground", gonderildi: "bg-ink text-white", odendi: "bg-done text-white" };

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
  const para = (n: number | null | undefined) => (n != null ? `${Number(n).toLocaleString("tr-TR")} ₺` : null);
  const toplam = (k: string) => { const t = tum.filter((x) => durum(x) === k).reduce((a, x) => a + Number(hk.get(x.siparis_id)?.tutar ?? x.hakedis_tutar ?? 0), 0); return t > 0 ? para(t) : null; };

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
      <ul className="grid gap-2.5">
        {L.map((x) => {
          const h = hk.get(x.siparis_id);
          return (
            <li key={x.siparis_id} className="grid grid-cols-1 overflow-hidden rounded-2xl border bg-card md:grid-cols-[200px_minmax(0,1.4fr)_minmax(0,1fr)_auto]">
              <div className={cn("flex flex-col justify-center gap-1 px-4 py-3", katRenk(x.kategori))}>
                <span className="text-xs text-foreground/70">{x.kategori}</span>
                <Link href={`/siparis/${x.siparis_id}`} className="text-lg leading-tight font-semibold hover:underline">{x.no}</Link>
              </div>
              <div className="min-w-0 px-4 py-3">
                <p className="truncate text-base font-semibold">{baslik(x.bayi)}</p>
                <p className="truncate text-xs text-muted-foreground">{[baslik(x.il), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium", HAP[secili])}>{HAKEDIS_AD[secili]}</span>
                  <span className="text-muted-foreground">{secili === "odendi" ? tarih(h?.odendi_at) : secili === "gonderildi" ? tarih(h?.gonderildi_at) : tarih(h?.olustu_at)}</span>
                </p>
              </div>
              <dl className="grid content-center gap-0.5 px-4 py-3 text-sm max-md:grid-cols-2 max-md:border-t">
                <div><dt className="text-xs text-muted-foreground">Tutar</dt><dd className="font-medium">{h?.bedelsiz ? (h.bedelsiz === "garanti" ? "Garanti Kapsamında" : "Bedelsiz") : Number(h?.tutar ?? x.hakedis_tutar ?? 0) > 0 ? para(h?.tutar ?? x.hakedis_tutar) : <span className="font-normal text-muted-foreground">fiyat girilmedi</span>}</dd></div>
                <div><dt className="text-xs text-muted-foreground md:sr-only">Fatura No</dt><dd className="text-xs text-muted-foreground">{h?.fatura_no ? `Fatura ${h.fatura_no}` : "fatura no girilmedi"}</dd></div>
              </dl>
              <div className="flex flex-wrap items-center gap-2 px-4 py-3 max-md:border-t max-md:[&>button]:flex-1">
                {secili === "hazirlanacak" ? <Islem gorunum="birincil" baslik="Hakediş Gönderildi" aciklama={`${x.no} hakedişi gönderildi olarak işaretlenecek.`} alanlar={[{ k: "fatura", etiket: "Fatura No" }]} onay="İşaretle" islem={hakedisIlerle.bind(null, x.siparis_id, "gonderildi")}><Send aria-hidden /> Gönderildi</Islem> : null}
                {secili === "gonderildi" ? <Islem gorunum="yesil" baslik="Hakediş Ödendi" aciklama={`${x.no} hakedişi ödendi olarak işaretlenecek ve iş tamamlananlara geçecek.`} onay="İşaretle" islem={hakedisIlerle.bind(null, x.siparis_id, "odendi")}><Check aria-hidden /> Ödendi</Islem> : null}
                <Link href={`/hakedis/${x.siparis_id}`} className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-medium text-white hover:bg-ink/85">Kalemler</Link>
              </div>
            </li>
          );
        })}
        {!L.length ? <li className="rounded-2xl border bg-card px-5 py-12 text-center text-sm text-muted-foreground">Bu durumda hakediş yok. Kargo işi kapanınca, montajlı iş montaj bitince buraya düşer.</li> : null}
      </ul>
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

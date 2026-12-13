import { Suspense } from "react";
import Link from "next/link";
import { Pencil, Phone, Plus, Search } from "lucide-react";
import { Islem } from "@/components/islem";
import { firmaGuncelle, yetkiliGuncelle } from "@/lib/islem";
import { baslik } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Müşteri ve İstasyonlar · AtOlye 2.0" };
type Arama = Promise<{ m?: string; q?: string; il?: string; acik?: string; mk?: string }>;
type M = { id: number; ad: string; ust_musteri_id: number | null; vergi_dairesi: string | null; vergi_no: string | null; fatura_adresi: string | null };
type B = { id: number; ad: string; il: string | null; ilce: string | null; adres: string | null; yetkili: string | null; telefon: string | null; musteri_id: number | null };
const adres = (p: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return q ? "/musteri?" + q : "/musteri";
};

async function Icerik({ sp }: { sp: Arama }) {
  const { m, q, il, acik, mk } = await sp;
  const sb = await sunucuSb();
  const [ben, MM, BB, AC] = await Promise.all([
    benKimim(),
    hepsi<M>((s) => s.from("musteri").select("id,ad,ust_musteri_id,vergi_dairesi,vergi_no,fatura_adresi").order("ad"), sb),
    hepsi<B>((s) => s.from("bayi").select("id,ad,il,ilce,adres,yetkili,telefon,musteri_id").order("ad"), sb),
    hepsi<{ bayi_id: number }>((s) => s.from("satis_liste").select("bayi_id").not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb),
  ]);
  const vergiGorur = ben?.rol === "satis" || ben?.rol === "yonetici";
  const acikIs = new Map<number, number>();
  AC.forEach((x) => acikIs.set(x.bayi_id, (acikIs.get(x.bayi_id) ?? 0) + 1));
  const byId = new Map(MM.map((x) => [x.id, x]));
  const kok = (x: M) => { let c = x; for (let i = 0; i < 5 && c.ust_musteri_id && byId.get(c.ust_musteri_id); i++) c = byId.get(c.ust_musteri_id)!; return c; };
  const gruplar = MM.filter((x) => !x.ust_musteri_id).map((f) => ({ f, markalar: MM.filter((x) => x.ust_musteri_id && kok(x).id === f.id), ist: BB.filter((b) => b.musteri_id && byId.get(b.musteri_id) && kok(byId.get(b.musteri_id)!).id === f.id) }));
  const ara = (q ?? "").trim().toLocaleLowerCase("tr");
  const uyar = (b: B, firmaAd: string) => (!il || b.il === il) && (!acik || (acikIs.get(b.id) ?? 0) > 0) && (!ara || [b.ad, b.il, b.ilce, b.yetkili, firmaAd].join(" ").toLocaleLowerCase("tr").includes(ara));
  const suzgecVar = !!(ara || il || acik);
  const liste = gruplar.map((g) => ({ ...g, uyan: g.ist.filter((b) => uyar(b, g.f.ad)) })).filter((g) => !suzgecVar || g.uyan.length || (ara && !il && !acik && g.f.ad.toLocaleLowerCase("tr").includes(ara)));
  const sec = liste.find((g) => String(g.f.id) === m) ?? liste[0];
  const iller = [...new Set(BB.map((b) => b.il).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "tr")) as string[];
  const istasyonlar = sec ? sec.uyan.filter((b) => !mk || String(b.musteri_id) === mk) : [];

  return (
    <>
      <form action="/musteri" role="search" className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={q ?? ""} aria-label="Müşteri ya da istasyon ara" placeholder="Müşteri, istasyon, il ya da yetkili ara"
            className="h-10 w-full rounded-[20px] bg-yuz pr-4 pl-11 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        </div>
        <select name="il" defaultValue={il ?? ""} aria-label="İl" className="h-10 rounded-[20px] bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy">
          <option value="">Tüm İller</option>
          {iller.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
        </select>
        <label className="inline-flex h-12 items-center gap-2 rounded-2xl bg-yuz shadow-kabarik-kucuk px-4 text-sm font-medium">
          <input type="checkbox" name="acik" value="1" defaultChecked={!!acik} className="size-4 accent-[var(--primary)]" /> Açık İşi Olanlar
        </label>
        <button type="submit" className="h-12 rounded-xl bg-navy px-5 text-sm font-medium text-white">Süz</button>
        {suzgecVar ? <Link href="/musteri" className="text-sm text-muted-foreground underline">Temizle</Link> : null}
      </form>

      <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="rounded-3xl bg-yuz shadow-kabarik">
          <header className="flex min-h-14 items-center justify-between px-5"><h2 className="text-base font-semibold">Müşteriler</h2><span className="text-sm text-muted-foreground">{liste.length} kayıt</span></header>
          <ul className="max-h-[60dvh] divide-y overflow-y-auto border-t lg:max-h-[70dvh]">
            {liste.map((g) => {
              const secili = sec?.f.id === g.f.id;
              return (
                <li key={g.f.id}>
                  <Link href={adres({ m: String(g.f.id), q, il, acik })} aria-current={secili ? "true" : undefined} className={cn("block px-5 py-3 hover:bg-card", secili && "bg-navy-soft hover:bg-navy-soft")}>
                    <span className="block truncate text-sm font-semibold">{baslik(g.f.ad)}</span>
                    <span className="t-yan">{[g.markalar.length ? `${g.markalar.length} marka` : null, `${g.ist.length} istasyon`, `${g.ist.reduce((a, b) => a + (acikIs.get(b.id) ?? 0), 0)} açık iş`].filter(Boolean).join(" · ")}</span>
                  </Link>
                </li>
              );
            })}
            {!liste.length ? <li className="px-5 py-10 text-center text-sm text-muted-foreground">Eşleşen müşteri yok.</li> : null}
          </ul>
        </section>

        {sec ? (
          <div className="grid min-w-0 gap-4">
            <section className="rounded-3xl bg-yuz shadow-kabarik">
              <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-5 py-2">
                <h2 className="t-bolum">{baslik(sec.f.ad)}</h2>
                {vergiGorur ? <Islem gorunum="hayalet" baslik="Firma Bilgisi" aciklama="Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür." alanlar={[{ k: "vd", etiket: "Vergi Dairesi", ilk: sec.f.vergi_dairesi ?? "" }, { k: "vn", etiket: "Vergi No", ilk: sec.f.vergi_no ?? "" }, { k: "fa", etiket: "Fatura Adresi", tip: "textarea", ilk: sec.f.fatura_adresi ?? "" }]} islem={firmaGuncelle.bind(null, sec.f.id)}><Pencil aria-hidden /> Düzenle</Islem> : null}
              </header>
              {vergiGorur ? (
                <dl className="grid border-t sm:grid-cols-3 sm:divide-x">
                  {[["Vergi Dairesi", sec.f.vergi_dairesi], ["Vergi No", sec.f.vergi_no], ["Fatura Adresi", sec.f.fatura_adresi]].map(([ad, v]) => (
                    <div key={ad} className="px-5 py-3 max-sm:border-t max-sm:first:border-t-0"><dt className="t-yan">{ad}</dt><dd className="mt-0.5 text-sm font-medium break-words">{v || <span className="font-normal text-muted-foreground">girilmedi</span>}</dd></div>
                  ))}
                </dl>
              ) : <p className="border-t px-5 py-3 t-yan">Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür.</p>}
            </section>

            <section className="rounded-3xl bg-yuz shadow-kabarik">
              <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 px-5 py-2">
                <h2 className="text-base font-semibold">İstasyonlar</h2>
                <span className="flex items-center gap-3 text-sm text-muted-foreground">{istasyonlar.length} kayıt
                  <Link href="/yeni" className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-done hover:bg-done-soft"><Plus className="size-4" aria-hidden /> Yeni Kayıt</Link></span>
              </header>
              {sec.markalar.length ? (
                <div role="group" aria-label="Markaya göre süz" className="flex flex-wrap gap-1.5 px-5 pb-3">
                  {[{ id: "", ad: "Tüm Markalar" }, { id: String(sec.f.id), ad: sec.f.ad }, ...sec.markalar.map((x) => ({ id: String(x.id), ad: x.ad }))].map((x) => (
                    <Link key={x.id} href={adres({ m: String(sec.f.id), q, il, acik, mk: x.id || undefined })} aria-pressed={(mk ?? "") === x.id}
                      className={cn("inline-flex h-9 items-center rounded-[18px] bg-yuz px-3.5 text-sm font-medium text-muted-foreground shadow-gomuk", (mk ?? "") === x.id && "bg-navy text-white")}>{baslik(x.ad)}</Link>
                  ))}
                </div>
              ) : null}
              <ul className="divide-y border-t">
                {istasyonlar.map((b) => {
                  const n = acikIs.get(b.id) ?? 0;
                  return (
                    <li key={b.id} className="grid grid-cols-1 items-center gap-x-4 gap-y-2 px-5 py-3 text-sm md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{baslik(b.ad)}</p>
                        <p className="truncate t-yan">{[baslik(b.il), baslik(b.ilce)].filter(Boolean).join(" / ") || "il girilmedi"}{sec.markalar.length && b.musteri_id !== sec.f.id ? ` · ${baslik(byId.get(b.musteri_id!)?.ad ?? "")}` : ""}</p>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium">{baslik(b.yetkili) || <span className="font-normal text-muted-foreground">yetkili girilmedi</span>}</p>
                        {b.telefon ? <a href={`tel:${b.telefon.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline"><Phone className="size-3" aria-hidden />{b.telefon}</a> : <p className="t-yan">telefon girilmedi</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", n ? "bg-navy-soft text-[#1F2A44]" : "bg-tile text-muted-foreground")}>{n ? `${n} Açık İş` : "Açık İş Yok"}</span>
                        <Link href={`/satis?q=${encodeURIComponent(b.ad)}`} className="inline-flex h-10 items-center rounded-[20px] bg-navy-soft px-4 text-sm font-medium text-[#1F2A44] shadow-kabarik-kucuk hover:bg-navy-soft/80">Siparişler</Link>
                        <Islem baslik="Yetkili Bilgisi" aciklama={`${baslik(b.ad)} yetkilisi ve telefonu.`} alanlar={[{ k: "yetkili", etiket: "Yetkili", ilk: b.yetkili ?? "" }, { k: "telefon", etiket: "Telefon", tip: "tel", ilk: b.telefon ?? "" }]} islem={yetkiliGuncelle.bind(null, b.id)}><Pencil aria-hidden /> Yetkili</Islem>
                      </div>
                    </li>
                  );
                })}
                {!istasyonlar.length ? <li className="px-5 py-10 text-center text-sm text-muted-foreground">{suzgecVar ? "Bu süzgece uyan istasyon yok." : "Bu müşterinin istasyonu yok. Yeni Kayıt ekranından eklenir."}</li> : null}
              </ul>
            </section>
          </div>
        ) : <p className="rounded-3xl bg-yuz shadow-kabarik px-5 py-12 text-center text-sm text-muted-foreground">Müşteri bulunamadı.</p>}
      </div>
    </>
  );
}

export default function Musteri({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <div className="mb-5">
        <h1 className="t-sayfa">Müşteriler</h1>
        <p className="mt-1 text-sm text-muted-foreground">Fatura firmaları, markaları ve istasyonları. Yetkili ve vergi bilgisi buradan güncellenir</p>
      </div>
      <Suspense fallback={<div aria-busy="true" className="h-[60dvh] animate-pulse rounded-3xl bg-yuz" />}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

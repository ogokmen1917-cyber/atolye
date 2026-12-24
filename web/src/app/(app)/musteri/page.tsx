// Müşteriler: müşteri kartları üstte, seçilen müşterinin özeti ve istasyon tablosu altta.
// Temsilci buradan arar, eksik bilgiyi görür, istasyonun işlerine geçer.
import { Suspense } from "react";
import Link from "next/link";
import { Building2, CalendarClock, ClipboardList, ListChecks, MapPin, Pencil, Phone, Plus, Search, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { Islem } from "@/components/islem";
import { SayfaBasi, Sayfalama } from "@/components/parca";
import { OtoSec } from "@/components/oto-sec";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { firmaGuncelle, yetkiliGuncelle } from "@/lib/islem";
import { baslik, bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { IstasyonAktar } from "./istasyon-aktar";

export const metadata = { title: "Müşteriler · AtOlye 2.0" };
type Arama = Promise<{ m?: string; q?: string; il?: string; ilce?: string; goster?: string; mk?: string; sira?: string; sayfa?: string }>;
type M = { id: number; ad: string; ust_musteri_id: number | null; vergi_dairesi: string | null; vergi_no: string | null; fatura_adresi: string | null; garanti_yil: number | null };
type B = { id: number; ad: string; uhk_kodu: string | null; bayi_kodu: string | null; il: string | null; ilce: string | null; adres: string | null; yetkili: string | null; telefon: string | null; musteri_id: number | null };
type Ist = B & { acik: number; toplam: number; geciken: number; son: string | null; marka: string | null };
const SAYFA = 20;
const adres = (p: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return q ? "/musteri?" + q : "/musteri";
};
const HAP = "inline-flex h-9 items-center gap-1.5 rounded-md bg-yuz px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy";

async function AktarDugmesi() {
  const ben = await benKimim();
  return ben?.rol === "yonetici" || ben?.rol === "satis" ? <IstasyonAktar /> : null;
}

async function Icerik({ sp }: { sp: Arama }) {
  const { m, q, il, ilce, goster, mk, sira, sayfa: sy } = await sp;
  const sb = await sunucuSb();
  const [ben, MM, BB, IS, SP] = await Promise.all([
    benKimim(),
    hepsi<M>((s) => s.from("musteri").select("id,ad,ust_musteri_id,vergi_dairesi,vergi_no,fatura_adresi,garanti_yil").order("ad"), sb),
    hepsi<B>((s) => s.from("bayi").select("id,ad,uhk_kodu,bayi_kodu,il,ilce,adres,yetkili,telefon,musteri_id").order("ad"), sb),
    hepsi<{ siparis_id: number; bayi_id: number; asama: string; termin: string | null }>((s) => s.from("satis_liste").select("siparis_id,bayi_id,asama,termin").order("siparis_id"), sb),
    hepsi<{ id: number; siparis_tarihi: string | null; olusturma: string | null }>((s) => s.from("siparis").select("id,siparis_tarihi,olusturma").order("id"), sb),
  ]);
  const vergiGorur = ben?.rol === "satis" || ben?.rol === "yonetici";
  const bugun = bugunTr();
  const tarihOf = new Map(SP.map((s) => [s.id, s.siparis_tarihi ?? s.olusturma?.slice(0, 10) ?? null]));
  const byId = new Map(MM.map((x) => [x.id, x]));
  const kok = (x: M) => { let c = x; for (let i = 0; i < 5 && c.ust_musteri_id && byId.get(c.ust_musteri_id); i++) c = byId.get(c.ust_musteri_id)!; return c; };
  const ozet = new Map<number, { acik: number; toplam: number; geciken: number; son: string | null }>();
  for (const x of IS) {
    if (x.asama === "iptal") continue;
    const o = ozet.get(x.bayi_id) ?? { acik: 0, toplam: 0, geciken: 0, son: null };
    const acik = x.asama !== "tamam", t = tarihOf.get(x.siparis_id) ?? null;
    o.toplam++; if (acik) o.acik++;
    if (acik && x.asama !== "hakedis" && x.termin && x.termin < bugun) o.geciken++;
    if (t && (!o.son || t > o.son)) o.son = t;
    ozet.set(x.bayi_id, o);
  }
  const ist = (b: B, kokId: number): Ist => ({ ...b, ...(ozet.get(b.id) ?? { acik: 0, toplam: 0, geciken: 0, son: null }), marka: b.musteri_id && b.musteri_id !== kokId ? byId.get(b.musteri_id)?.ad ?? null : null });
  const gruplar = MM.filter((x) => !x.ust_musteri_id).map((f) => {
    const I = BB.filter((b) => b.musteri_id && byId.get(b.musteri_id) && kok(byId.get(b.musteri_id)!).id === f.id).map((b) => ist(b, f.id));
    const t = (k: "acik" | "toplam" | "geciken") => I.reduce((a, b) => a + b[k], 0);
    return { f, markalar: MM.filter((x) => x.ust_musteri_id && kok(x).id === f.id), I, acik: t("acik"), toplam: t("toplam"), geciken: t("geciken"), son: I.reduce<string | null>((a, b) => (b.son && (!a || b.son > a) ? b.son : a), null), eksik: I.filter((b) => !b.yetkili || !b.telefon).length };
  }).sort((a, b) => b.acik - a.acik || b.I.length - a.I.length);
  const ara = (q ?? "").trim().toLocaleLowerCase("tr");
  const uyar = (b: Ist) => !ara || [b.ad, b.uhk_kodu, b.bayi_kodu, b.il, b.ilce, b.yetkili, b.telefon].join(" ").toLocaleLowerCase("tr").includes(ara);
  // Müşteri seçilmeden arama yapıldıysa, aranan istasyonun müşterisi açılır.
  const sec = gruplar.find((g) => String(g.f.id) === m) ?? (ara ? gruplar.find((g) => g.I.some(uyar)) : undefined) ?? gruplar[0];
  if (!sec) return <p className="rounded-2xl bg-yuz px-5 py-12 text-center shadow-kabarik t-yan">Müşteri yok. İlk müşteri Yeni Kayıt ekranından eklenir.</p>;

  const iller = [...new Set(sec.I.map((b) => b.il).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "tr")) as string[];
  const ilceler = il ? [...new Set(sec.I.filter((b) => b.il === il).map((b) => b.ilce).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "tr")) as string[] : [];
  const suzulmus = sec.I.filter((b) => (!il || b.il === il) && (!il || !ilce || b.ilce === ilce) && (!mk || String(b.musteri_id) === mk)
    && (!goster || (goster === "acik" && b.acik > 0) || (goster === "geciken" && b.geciken > 0) || (goster === "eksik" && (!b.yetkili || !b.telefon)))
    && uyar(b));
  const sayfa = Math.max(1, +(sy ?? 1) || 1);
  const git = (d: Record<string, string | undefined>) => adres({ m: String(sec.f.id), q, il, ilce: il ? ilce : undefined, goster, mk, sira, ...d, sayfa: d.sayfa });

  const sutunlar: Sutun<Ist>[] = [
    { k: "ad", ad: "İstasyon", en: "minmax(220px,1.4fr)", sirala: (b) => b.ad, hucre: (b) => <><span className="block truncate font-medium" title={baslik(b.ad)}>{kisaAd(b.ad)}</span>{b.marka || b.uhk_kodu ? <span className="block truncate t-kucuk">{[b.marka && baslik(b.marka), b.uhk_kodu && `UHK ${b.uhk_kodu}`].filter(Boolean).join(" · ")}</span> : null}</> },
    { k: "il", ad: "İl / İlçe", en: "150px", sirala: (b) => b.il ? `${b.il} ${b.ilce ?? ""}` : null, hucre: (b) => b.il ? <span className="block truncate text-sm">{[baslik(b.il), baslik(b.ilce)].filter(Boolean).join(" / ")}</span> : <span className="inline-flex items-center gap-1 text-sm text-late"><TriangleAlert className="size-3.5" aria-hidden />İl yok</span> },
    { k: "yetkili", ad: "Yetkili", en: "minmax(150px,1fr)", sirala: (b) => b.yetkili, hucre: (b) => b.yetkili ? <span className="flex min-w-0 items-center gap-1.5 text-sm"><UserRound className="size-4 shrink-0 text-navy" aria-hidden /><span className="truncate">{baslik(b.yetkili)}</span></span> : <span className="inline-flex items-center gap-1 text-sm text-late"><TriangleAlert className="size-3.5" aria-hidden />Yetkili yok</span> },
    { k: "tel", ad: "Telefon", en: "170px", hucre: (b) => b.telefon
      ? <a href={`tel:${b.telefon.replace(/[^\d+]/g, "")}`} className="relative z-10 inline-flex h-8 items-center gap-1.5 rounded-md bg-navy-soft pr-3 pl-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-navy"><Phone className="size-4 text-navy" aria-hidden /><span className="sayi">{b.telefon}</span></a>
      : <span className="inline-flex items-center gap-1 text-sm text-late"><TriangleAlert className="size-3.5" aria-hidden />Telefon yok</span> },
    { k: "acik", ad: "Açık İş", en: "84px", tip: "sayi", sirala: (b) => b.acik, hucre: (b) => b.acik ? <span className="font-semibold">{b.acik}{b.geciken ? <span className="ml-1 font-sans text-xs font-normal text-late" title={`${b.geciken} işin termini geçti`}>({b.geciken} gecikti)</span> : null}</span> : <span className="text-muted-foreground">0</span> },
    { k: "toplam", ad: "Toplam İş", en: "96px", tip: "sayi", sirala: (b) => b.toplam, hucre: (b) => b.toplam || <span className="text-muted-foreground">0</span> },
    { k: "son", ad: "Son Sipariş", en: "112px", sirala: (b) => b.son, hucre: (b) => <span className="sayi text-sm">{b.son ? new Date(b.son).toLocaleDateString("tr-TR", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }) : "—"}</span> },
    { k: "islem", ad: "", en: "88px", hucre: (b) => (
      <span className="relative z-10 flex justify-end gap-1.5">
        <Link href={`/ara?q=${encodeURIComponent(b.ad)}`} title="Bu istasyonun siparişleri" aria-label={`${kisaAd(b.ad)} siparişleri`} className="grid size-9 place-items-center rounded-xl bg-navy-soft text-navy outline-none hover:bg-navy-soft/70 focus-visible:ring-2 focus-visible:ring-navy"><ClipboardList className="size-[18px]" aria-hidden /></Link>
        <Islem gorunum="ikincil" className="size-9 rounded-xl px-0 shadow-none" baslik="Yetkili Bilgisi" aciklama={`${baslik(b.ad)} yetkilisi ve telefonu.`} alanlar={[{ k: "yetkili", etiket: "Yetkili", ilk: b.yetkili ?? "" }, { k: "telefon", etiket: "Telefon", tip: "tel", ilk: b.telefon ?? "" }]} islem={yetkiliGuncelle.bind(null, b.id)}><Pencil aria-hidden /><span className="sr-only">{kisaAd(b.ad)} yetkilisini düzenle</span></Islem>
      </span>
    ) },
  ];
  // Başlığa tıklanmadıysa açık işi olan istasyonlar üstte, sonra ada göre.
  const L = sira ? sirali(suzulmus, sutunlar, sira) : [...suzulmus].sort((a, b) => b.acik - a.acik || a.ad.localeCompare(b.ad, "tr"));
  const KUTU: [typeof Building2, string, React.ReactNode, string?][] = [
    [MapPin, "İstasyon", sec.I.length], [ListChecks, "Açık İş", sec.acik], [CalendarClock, "Termini Geçen", sec.geciken, sec.geciken ? "text-late" : undefined],
    [ClipboardList, "Toplam İş", sec.toplam], [ShieldCheck, "Garanti", sec.f.garanti_yil ? `${sec.f.garanti_yil} yıl` : "—"],
  ];

  return (
    <>
      <nav aria-label="Müşteriler" className="mb-4 flex gap-3 -mx-px -mt-px overflow-x-auto px-px pt-px pb-2 [scrollbar-width:none]">
        {gruplar.map((g) => {
          const on = g.f.id === sec.f.id;
          return (
            <Link key={g.f.id} href={adres({ m: String(g.f.id) })} aria-current={on ? "true" : undefined}
              className={cn("flex w-64 shrink-0 items-center gap-3 rounded-lg p-3 outline-none focus-visible:ring-2 focus-visible:ring-navy", on ? "bg-card shadow-kabarik ring-[1.5px] ring-navy" : "bg-yuz shadow-kabarik-kucuk hover:bg-card")}>
              <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-2xl font-semibold", on ? "bg-navy text-white" : "bg-navy-soft text-foreground")}>{baslik(g.f.ad).slice(0, 2)}</span>
              <span className="min-w-0 leading-tight">
                <b className="block truncate font-semibold">{baslik(g.f.ad.split(" ").slice(0, 3).join(" "))}</b>
                <span className="block t-kucuk"><span className="sayi">{g.I.length}</span> istasyon · <span className="sayi">{g.acik}</span> açık iş</span>{g.geciken ? <span className="block t-kucuk text-late"><span className="sayi">{g.geciken}</span> işin termini geçti</span> : null}
              </span>
            </Link>
          );
        })}
      </nav>

      <section aria-label={baslik(sec.f.ad)} className="mb-4 rounded-2xl bg-yuz shadow-kabarik">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
          <Building2 className="size-5 text-navy" aria-hidden />
          <h2 className="min-w-0 truncate t-bolum">{baslik(sec.f.ad)}</h2>
          {sec.son ? <span className="t-yan">Son sipariş <span className="sayi">{tarih(sec.son, true)}</span></span> : null}
          {sec.eksik ? <Link href={git({ goster: "eksik" })} className="inline-flex h-7 items-center gap-1 rounded-lg bg-late-soft px-2.5 text-sm font-medium text-late"><TriangleAlert className="size-3.5" aria-hidden /><span className="sayi">{sec.eksik}</span> istasyonda yetkili ya da telefon eksik</Link> : null}
          {vergiGorur ? <span className="ml-auto"><Islem gorunum="hayalet" baslik="Firma Bilgisi" aciklama="Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür." alanlar={[{ k: "vd", etiket: "Vergi Dairesi", ilk: sec.f.vergi_dairesi ?? "" }, { k: "vn", etiket: "Vergi No", ilk: sec.f.vergi_no ?? "" }, { k: "fa", etiket: "Fatura Adresi", tip: "textarea", ilk: sec.f.fatura_adresi ?? "" }]} islem={firmaGuncelle.bind(null, sec.f.id)}><Pencil aria-hidden /> Firma Bilgisi</Islem></span> : null}
        </header>
        <dl className="grid grid-cols-2 border-t border-(--satir-cizgi) sm:grid-cols-3 lg:grid-cols-5">
          {KUTU.map(([Ikon, ad, v, renk]) => (
            <div key={ad} className="flex items-center gap-3 border-(--satir-cizgi) px-5 py-3 lg:border-r lg:last:border-r-0">
              <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-xl bg-navy-soft text-navy"><Ikon className="size-[18px]" /></span>
              <div><dt className="t-kucuk">{ad}</dt><dd className={cn("sayi text-base leading-tight font-medium", renk)}>{v}</dd></div>
            </div>
          ))}
        </dl>
        {vergiGorur ? <p className="border-t border-(--satir-cizgi) px-5 py-2.5 t-yan">Vergi Dairesi <b className="font-medium text-foreground">{sec.f.vergi_dairesi || "girilmedi"}</b> · Vergi No <b className="sayi font-medium text-foreground">{sec.f.vergi_no || "girilmedi"}</b> · Fatura Adresi <b className="font-medium text-foreground">{sec.f.fatura_adresi || "girilmedi"}</b></p> : null}
      </section>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form action="/musteri" role="search" className="flex flex-wrap items-center gap-2">
          {m ? <input type="hidden" name="m" value={sec.f.id} /> : null}
          {goster ? <input type="hidden" name="goster" value={goster} /> : null}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={q ?? ""} aria-label="İstasyon ara" placeholder="İstasyon, UHK kodu, İl, Yetkili ya da Telefon" className="h-10 w-full rounded-md bg-yuz pr-4 pl-10 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
          </div>
          {mk ? <input type="hidden" name="mk" value={mk} /> : null}
          {sira ? <input type="hidden" name="sira" value={sira} /> : null}
          <OtoSec name="il" deger={il ?? ""} etiket="İl" sifirla="ilce" className="h-10 rounded-md bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy">
            <option value="">Tüm İller</option>
            {iller.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
          </OtoSec>
          <OtoSec name="ilce" deger={il ? ilce ?? "" : ""} etiket="İlçe" className={cn("h-10 rounded-md bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", !il && "text-muted-foreground")}>
            <option value="">{il ? "Tüm İlçeler" : "Önce il seç"}</option>
            {ilceler.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
          </OtoSec>
          <button type="submit" className="h-10 rounded-md bg-navy px-4 text-sm font-medium text-white">Ara</button>
        </form>
        <div role="group" aria-label="Göster" className="anahtar">
          {([["", "Tümü", sec.I.length], ["acik", "Açık İşi Olan", sec.I.filter((b) => b.acik).length], ["geciken", "Termini Geçen", sec.I.filter((b) => b.geciken).length], ["eksik", "Bilgisi Eksik", sec.eksik]] as [string, string, number][]).map(([k, ad, n]) => (
            <Link key={k} href={git({ goster: k || undefined })} aria-current={(goster ?? "") === k ? "true" : undefined} className="anahtar-oge">{ad} <span className="sayi text-xs opacity-60">{n}</span></Link>
          ))}
        </div>
        {sec.markalar.length ? (
          <div role="group" aria-label="Marka" className="flex flex-wrap gap-1.5">
            {[{ id: "", ad: "Tüm Markalar" }, ...sec.markalar.map((x) => ({ id: String(x.id), ad: x.ad }))].map((x) => (
              <Link key={x.id} href={git({ mk: x.id || undefined })} aria-current={(mk ?? "") === x.id ? "true" : undefined} className={cn(HAP, (mk ?? "") === x.id && "bg-navy-soft text-foreground shadow-none")}>{baslik(x.ad)}</Link>
            ))}
          </div>
        ) : null}
        <Link href="/yeni" className="ml-auto inline-flex h-10 items-center gap-1.5 rounded-md bg-navy-soft px-4 text-sm font-medium text-foreground shadow-kabarik-kucuk"><Plus className="size-4" aria-hidden /> Yeni İstasyon</Link>
      </div>

      <Tablo ad={`${baslik(sec.f.ad)} istasyonları`} sutunlar={sutunlar} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(b) => b.id} enAz={1120} sira={sira} siraGit={(x) => git({ sira: x })}
        bos={ara || il || goster || mk ? "Bu süzgece uyan istasyon yok." : "Bu müşterinin istasyonu yok. Yeni Kayıt ekranından eklenir."} />
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
    </>
  );
}

export default function Musteri({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <SayfaBasi baslik="Müşteriler" alt="Müşteri seç; istasyonları, yetkilileri ve işleri altında açılır"><Suspense fallback={null}><AktarDugmesi /></Suspense></SayfaBasi>
      <Suspense fallback={<div aria-busy="true" className="h-[60dvh] animate-pulse rounded-2xl bg-yuz" />}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

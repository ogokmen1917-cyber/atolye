// Ürün Kartları: katalog sekmeleri, arama ve rota durumu. Rota, ürünün üretimde hangi bölümlerden geçeceğini belirler.
import { Suspense } from "react";
import { YalnizMasaustu } from "@/components/masaustu";
import Link from "next/link";
import { ChevronRight, Plus, Search, TriangleAlert } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { urunEkle } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Ürün Kartları · AtOlye 2.0" };
type Sorgu = Promise<{ k?: string; q?: string; tur?: string; goster?: string; sira?: string; sayfa?: string }>;
type U = { id: number; kod: string; ad: string; katalog: string | null; tur: string; birim: string; toplam_sure_dk: number | null; aktif: boolean; olcu: string | null };
type Satir = U & { rota: string[] };
const SAYFA = 20;
const TUR_AD: Record<string, string> = { uretim: "Üretim", hazir: "Hazır Ürün", hizmet: "Hizmet" };
const BIRIM: [string, string][] = [["adet", "adet"], ["takim", "takım"], ["m2", "m²"], ["mtul", "mtül"], ["km", "km"], ["is", "iş"]];
const HAP = "inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-yuz px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy";

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [UU, R, B] = await Promise.all([
    hepsi<U>((s) => s.from("urun").select("id,kod,ad,katalog,tur,birim,toplam_sure_dk,aktif,olcu").order("kod"), sb),
    hepsi<{ urun_id: number; sira: number; bolum_id: number }>((s) => s.from("urun_rota").select("urun_id,sira,bolum_id").order("urun_id").order("sira"), sb),
    sb.from("bolum").select("id,kod").order("id"),
  ]);
  const kod = new Map(((B.data ?? []) as { id: number; kod: string }[]).map((b) => [b.id, b.kod]));
  const rota = new Map<number, string[]>();
  for (const r of R) rota.set(r.urun_id, [...(rota.get(r.urun_id) ?? []), kod.get(r.bolum_id) ?? "?"]);
  const duzenler = ["yonetici", "uretim_mudur", "cizim"].includes(ben?.rol ?? "");
  const aktif = UU.filter((u) => u.aktif);
  const kataloglar = [...new Set(aktif.map((u) => u.katalog ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const katalog = kataloglar.includes(p.k ?? "") ? p.k! : kataloglar[0] ?? "Diğer";
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  // Arama bütün kataloglarda yapılır; aramasız görünüm seçili katalogdur.
  const taban: Satir[] = (q ? UU : UU.filter((u) => (u.katalog ?? "Diğer") === katalog)).map((u) => ({ ...u, rota: rota.get(u.id) ?? [] }));
  const rotasiz = (u: Satir) => u.aktif && u.tur === "uretim" && !u.rota.length;
  const L = taban.filter((u) => (p.goster === "pasif" ? !u.aktif : u.aktif) && (!q || `${u.kod} ${u.ad}`.toLocaleLowerCase("tr").includes(q)) && (!p.tur || u.tur === p.tur) && (p.goster !== "rotasiz" || rotasiz(u)));
  const git = (d: Record<string, string | undefined>) => adres("/urun", { k: p.k, q: p.q, tur: p.tur, goster: p.goster, sira: p.sira, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const sutunlar: Sutun<Satir>[] = [
    { k: "kod", ad: "Kod", en: "136px", tip: "sip", sirala: (u) => u.kod, hucre: (u) => u.kod },
    { k: "ad", ad: "Ürün", en: "minmax(260px,1.6fr)", sirala: (u) => u.ad, hucre: (u) => <><span className="block truncate" title={u.ad}>{u.ad}</span>{q || u.olcu ? <span className="block truncate t-kucuk">{[q ? u.katalog ?? "Diğer" : null, u.olcu].filter(Boolean).join(" · ")}</span> : null}</> },
    { k: "tur", ad: "Tür", en: "110px", sirala: (u) => TUR_AD[u.tur] ?? u.tur, hucre: (u) => <span className="text-sm">{TUR_AD[u.tur] ?? u.tur}</span> },
    { k: "birim", ad: "Birim", en: "76px", sirala: (u) => u.birim, hucre: (u) => <span className="t-yan">{BIRIM.find(([k]) => k === u.birim)?.[1] ?? u.birim}</span> },
    { k: "rota", ad: "Rota", en: "minmax(220px,1.2fr)", hucre: (u) => u.rota.length
      ? <span className="flex flex-wrap items-center gap-y-1">{u.rota.map((b, i) => <span key={i} className="flex items-center">{i ? <i aria-hidden className="h-px w-1.5 bg-input" /> : null}<span className="sayi grid h-6 min-w-9 place-items-center rounded-lg bg-navy-soft px-1.5 text-xs font-medium text-foreground">{b}</span></span>)}</span>
      : u.tur === "uretim" ? <span className="inline-flex items-center gap-1 text-sm text-late"><TriangleAlert className="size-3.5" aria-hidden />Rota yok, üretime düşmez</span> : <span className="t-yan">Üretime girmez</span> },
    { k: "sure", ad: "Süre (dk)", en: "104px", tip: "sayi", sirala: (u) => (u.toplam_sure_dk ? Number(u.toplam_sure_dk) : null), hucre: (u) => u.toplam_sure_dk ? Number(u.toplam_sure_dk).toLocaleString("tr-TR") : <span className="text-muted-foreground">—</span> },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];

  return (
    <>
      <SayfaBasi baslik="Ürün Kartları" alt={<><span className="sayi">{aktif.length}</span> ürün · <span className="sayi">{aktif.filter((u) => u.tur === "uretim" && !(rota.get(u.id)?.length)).length}</span> üretim ürününün rotası yok</>}>
        {duzenler ? <Islem gorunum="koyu" baslik="Yeni Ürün Kartı" aciklama="Kart açılır, rota ve diğer bilgiler kartın sayfasından girilir."
          alanlar={[{ k: "kod", etiket: "Ürün Kodu", zorunlu: true }, { k: "ad", etiket: "Ürün Adı", zorunlu: true }, { k: "katalog", etiket: "Katalog", tip: "select", ilk: katalog, secenek: kataloglar.map((k) => [k, k]) },
            { k: "tur", etiket: "Tür", tip: "select", zorunlu: true, ilk: "uretim", secenek: Object.entries(TUR_AD) }, { k: "birim", etiket: "Birim", tip: "select", zorunlu: true, ilk: "adet", secenek: BIRIM }]} onay="Kartı Aç" islem={urunEkle}><Plus aria-hidden />Yeni Ürün Kartı</Islem> : null}
      </SayfaBasi>
      <nav aria-label="Katalog" className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {kataloglar.map((k) => {
          const on = !q && k === katalog;
          return (
            <Link key={k} href={adres("/urun", { k })} aria-current={on ? "true" : undefined} className={cn("flex h-12 shrink-0 items-center gap-2.5 rounded-[10px] py-1.5 pr-4 pl-2.5 outline-none focus-visible:ring-2 focus-visible:ring-navy", on ? "bg-card shadow-kabarik ring-[1.5px] ring-navy" : "bg-yuz shadow-kabarik-kucuk hover:bg-card")}>
              <KatIkon kat={k} /><b className="font-semibold whitespace-nowrap">{k}</b><span className="sayi t-yan">{aktif.filter((u) => (u.katalog ?? "Diğer") === k).length}</span>
            </Link>
          );
        })}
      </nav>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form action="/urun" role="search" className="relative w-full sm:w-80">
          <input type="hidden" name="k" value={katalog} />
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={p.q ?? ""} aria-label="Ürün ara" placeholder="Kod ya da Ürün Adı, Bütün Kataloglarda" className="h-10 w-full rounded-[10px] bg-yuz pr-4 pl-10 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        </form>
        <div role="group" aria-label="Tür" className="anahtar">
          {[["", "Tümü"], ...Object.entries(TUR_AD)].map(([k, ad]) => <Link key={k} href={git({ tur: k || undefined })} aria-current={(p.tur ?? "") === k ? "true" : undefined} className="anahtar-oge">{ad}</Link>)}
        </div>
        <div role="group" aria-label="Göster" className="ml-auto flex flex-wrap gap-1.5">
          <Link href={git({ goster: p.goster === "rotasiz" ? undefined : "rotasiz" })} aria-pressed={p.goster === "rotasiz"} className={cn(HAP, p.goster === "rotasiz" && "bg-late-soft text-late shadow-none")}><TriangleAlert className="size-4" aria-hidden />Rotası Olmayanlar</Link>
          <Link href={git({ goster: p.goster === "pasif" ? undefined : "pasif" })} aria-pressed={p.goster === "pasif"} className={cn(HAP, p.goster === "pasif" && "bg-navy-soft text-foreground shadow-none")}>Kullanımdan Kalkanlar</Link>
        </div>
      </div>
      <Tablo ad="Ürün kartları" sutunlar={sutunlar} satirlar={sirali(L, sutunlar, p.sira).slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(u) => u.id} enAz={1060} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} href={(u) => ({ yol: `/urun/${u.id}`, ad: `${u.kod} ${u.ad} ürün kartı` })} bos={q || p.tur || p.goster ? "Bu süzgece uyan ürün yok." : "Bu katalogda ürün yok."} />
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
    </>
  );
}

export default function Urunler({ searchParams }: { searchParams: Sorgu }) {
  return <YalnizMasaustu ad="Ürün Kartları" yerine={[{ href: "/uretim/bolum", ad: "Usta Ekranı" }, { href: "/ana", ad: "Ana Ekran" }]}><Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense></YalnizMasaustu>;
}

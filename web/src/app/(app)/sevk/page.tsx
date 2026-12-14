// Sevkiyat: sevke hazır parçası olan işler (parçalı sevk dahil), kargoya verilecekler ve gidenler.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, History, PackageCheck, Truck, TriangleAlert } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { SevkEt } from "./sevk-et";

export const metadata = { title: "Sevkiyat · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; kat?: string; sayfa?: string }>;
type Satir = Is & { yuk: number; ekip: string | null; randevu: string | null; plan: string | null };
type Giden = { id: number; at: string; siparis_id: number; arac: string | null; plaka: string | null; kisi: { ad: string } | null; sevk_parca: { parca_id: number }[] };
const SAYFA = 20;
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);
const HAP = "flex h-10 shrink-0 items-center gap-2 rounded-[20px] pr-1.5 pl-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy";

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const g = p.g === "kargo" || p.g === "giden" ? p.g : "bekleyen";
  const [tum, M] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).order("siparis_id"), sb),
    hepsi<{ siparis_id: number; randevu: string | null; sevk_plan: string | null; ekip: { ad: string } | null }>((s) => s.from("montaj_isi").select("siparis_id,randevu,sevk_plan,ekip(ad)").order("siparis_id"), sb),
  ]);
  const montaj = new Map(M.map((m) => [m.siparis_id, m]));
  const bugun = bugunTr();
  const sevkEder = ben?.rol === "sevkiyat" || ben?.rol === "yonetici", kargoKapatir = ben?.rol === "satis" || ben?.rol === "yonetici" || ben?.rol === "sevkiyat";
  const bekleyen: Satir[] = tum.filter((x) => x.asama !== "kargo").map((x) => ({ ...x, yuk: (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0), ekip: montaj.get(x.siparis_id)?.ekip?.ad ?? null, randevu: montaj.get(x.siparis_id)?.randevu ?? null, plan: montaj.get(x.siparis_id)?.sevk_plan ?? null }))
    .filter((x) => x.yuk > 0 || x.asama === "sevk").sort((a, b) => (a.plan ?? "9999").localeCompare(b.plan ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const kargo = tum.filter((x) => x.asama === "kargo").sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const ekipsiz = bekleyen.filter((x) => x.teslim === "montajli" && !x.ekip).length;
  const git = (d: Record<string, string | undefined>) => adres("/sevk", { g: p.g, kat: p.kat, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const siparisH = (x: Is) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></>;
  const terminH = (x: Is) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className={cn("sayi text-sm font-medium", k !== null && k < 0 && "text-late")}>{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 ? "text-late" : k <= 3 ? "text-[#B93A0C]" : "")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; };

  const sekmeler: [string, string, number | null, typeof Truck][] = [["bekleyen", "Sevk Bekleyen", bekleyen.length, Truck], ["kargo", "Kargoya Verilecek", kargo.length, PackageCheck], ["giden", "Son Gidenler", null, History]];
  const ust = (
    <>
      <SayfaBasi baslik="Sevkiyat" alt={<><span className="sayi">{bekleyen.reduce((a, x) => a + x.yuk, 0)}</span> parça yüklenmeyi bekliyor{ekipsiz ? <span className="text-late"> · <span className="sayi">{ekipsiz}</span> montajlı işte ekip atanmamış</span> : null}</>} />
      <nav aria-label="Görünüm" className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {sekmeler.map(([k, ad, n, Ikon]) => (
          <Link key={k} href={git({ g: k === "bekleyen" ? undefined : k })} aria-current={g === k ? "true" : undefined} className={cn(HAP, n === null && "pr-3.5", g === k ? "bg-navy text-white shadow-kabarik-kucuk" : "bg-yuz shadow-kabarik-kucuk hover:bg-navy-soft")}>
            <Ikon className={cn("size-4", g === k ? "text-white" : "text-navy")} aria-hidden />{ad}
            {n !== null ? <span className={cn("sayi grid h-7 min-w-7 place-items-center rounded-full px-1.5", g === k ? "bg-white/20" : "bg-navy-soft text-[#2A2A26]")}>{n}</span> : null}
          </Link>
        ))}
      </nav>
    </>
  );

  if (g === "giden") {
    const G = ((await sb.from("sevk").select("id,at,siparis_id,arac,plaka,kisi(ad),sevk_parca(parca_id)").order("at", { ascending: false }).limit(60)).data ?? []) as unknown as Giden[];
    const no = new Map(((await sb.from("satis_liste").select("siparis_id,no,bayi,il,kategori").in("siparis_id", [...new Set(G.map((x) => x.siparis_id))])).data ?? [] as { siparis_id: number; no: string; bayi: string; il: string | null; kategori: string | null }[]).map((x) => [x.siparis_id as number, x as { siparis_id: number; no: string; bayi: string; il: string | null; kategori: string | null }]));
    const sut: Sutun<Giden>[] = [
      { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={no.get(x.siparis_id)?.kategori ?? null} /> },
      { k: "at", ad: "Sevk Tarihi", en: "150px", hucre: (x) => <span className="sayi text-sm">{new Date(x.at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</span> },
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", hucre: (x) => { const s = no.get(x.siparis_id); return <><span className="block truncate font-medium">{kisaAd(s?.bayi ?? null)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{s?.no}</span>{s?.il ? ` · ${baslik(s.il)}` : ""}</span></>; } },
      { k: "parca", ad: "Giden Parça", en: "120px", tip: "sayi", hucre: (x) => x.sevk_parca.length },
      { k: "arac", ad: "Araç", en: "minmax(120px,1fr)", hucre: (x) => <span className="text-sm">{[x.arac, x.plaka].filter(Boolean).join(" · ") || <span className="text-muted-foreground">—</span>}</span> },
      { k: "kisi", ad: "Sevk Eden", en: "minmax(140px,1fr)", hucre: (x) => <span className="block truncate text-sm">{baslik(x.kisi?.ad ?? null) || "—"}</span> },
      { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
    ];
    return <>{ust}<Tablo ad="Son gidenler" sutunlar={sut} satirlar={G.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={920} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${no.get(x.siparis_id)?.no ?? ""} iş kartı` })} bos="Henüz sevk kaydı yok." /><Sayfalama sayfa={sayfa} toplam={G.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  if (g === "kargo") {
    const sut: Sutun<Is>[] = [
      { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", hucre: siparisH },
      { k: "teslim", ad: "Teslim", en: "130px", hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
      { k: "parca", ad: "Parça", en: "100px", tip: "sayi", hucre: (x) => <>{x.parca_sevk ?? 0} / {x.parca_toplam ?? 0}</> },
      { k: "termin", ad: "Termin", en: "124px", hucre: terminH },
      { k: "islem", ad: "", en: "170px", hucre: (x) => kargoKapatir ? (
        <span className="relative z-10 flex justify-end"><Islem gorunum="koyu" className="h-9 px-3.5" baslik="Kargo Girişi" aciklama={`${x.no} · ${kisaAd(x.bayi)}. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`}
          alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, x.siparis_id)}><PackageCheck aria-hidden />Kargoyu Kapat</Islem></span>
      ) : null },
    ];
    return <>{ust}<Tablo ad="Kargoya verilecekler" sutunlar={sut} satirlar={kargo.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={900} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos="Kargo numarası bekleyen iş yok." /><Sayfalama sayfa={sayfa} toplam={kargo.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  const sut: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "sip", ad: "Sipariş", en: "minmax(220px,1.3fr)", hucre: siparisH },
    { k: "teslim", ad: "Teslim", en: "120px", hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
    { k: "yuk", ad: "Yüklenecek", en: "104px", tip: "sayi", hucre: (x) => x.yuk > 0 ? <span className="text-base font-semibold">{x.yuk}</span> : <span className="text-muted-foreground">0</span> },
    { k: "durum", ad: "Hazır / Giden / Toplam", en: "190px", hucre: (x) => { const t = x.parca_toplam ?? 0, h = x.parca_hazir ?? 0, s = x.parca_sevk ?? 0; return (
      <span className="block"><span className="sayi text-sm">{h} / {s} / {t}</span>
        <span aria-hidden className="mt-1 flex h-2 overflow-hidden rounded-full shadow-gomuk"><i className="h-full bg-done" style={{ width: `${t ? (s / t) * 100 : 0}%` }} /><i className="h-full bg-navy" style={{ width: `${t ? ((h - s) / t) * 100 : 0}%` }} /></span></span>
    ); } },
    { k: "ekip", ad: "Montaj Ekibi", en: "minmax(150px,1fr)", hucre: (x) => x.teslim !== "montajli" ? <span className="t-yan">Montaj yok</span> : x.ekip ? <><span className="block truncate text-sm font-medium">{baslik(x.ekip)}</span>{x.randevu ? <span className="sayi t-kucuk">{tarih(x.randevu)}</span> : null}</> : <Link href="/montaj" className="relative z-10 inline-flex items-center gap-1 text-sm text-late underline-offset-4 hover:underline"><TriangleAlert className="size-3.5" aria-hidden />Ekip atanmadı</Link> },
    { k: "plan", ad: "Sevk Planı", en: "118px", hucre: (x) => x.plan
      ? <span className="whitespace-nowrap"><span className={cn("sayi text-sm font-medium", x.plan < bugun && "text-late")}>{tarih(x.plan)}</span><span className={cn("block t-kucuk", x.plan < bugun ? "text-late" : "text-[#14633A]")}>{x.plan < bugun ? "günü geçti" : x.plan === bugun ? "bugün yüklenecek" : "planlandı"}</span></span>
      : x.teslim === "montajli" ? <Link href="/sevk/plan" className="relative z-10 t-kucuk text-navy hover:underline">Plana ekle</Link> : <span className="t-yan">—</span> },
    { k: "termin", ad: "Termin", en: "118px", hucre: terminH },
    { k: "islem", ad: "", en: "116px", hucre: (x) => x.yuk > 0 && sevkEder ? <span className="flex justify-end"><SevkEt siparis={x.siparis_id} no={x.no} ad={kisaAd(x.bayi)} /></span> : x.yuk > 0 ? null : <span className="t-kucuk">Hazır parça yok</span> },
  ];
  return (
    <>
      {ust}
      <Tablo ad="Sevk bekleyenler" sutunlar={sut} satirlar={bekleyen.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1240} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${x.no} iş kartı` })} bos="Sevke hazır parça yok. Üretimde parça hazır oldukça burada görünür." />
      <Sayfalama sayfa={sayfa} toplam={bekleyen.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
      <p className="mt-3 t-yan">Çubukta yeşil giden, lacivert yüklenmeyi bekleyen parçadır. Üretimi süren işin hazır parçaları da parçalı sevk edilebilir.</p>
    </>
  );
}

export default function Sevk({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

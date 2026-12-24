// Sevkiyat: sevke hazır parçası olan işler (parçalı sevk dahil), kargoya verilecekler ve gidenler.
import { Suspense } from "react";
import Link from "next/link";
import { Box, CalendarDays, ChevronRight, Clock, ClockAlert, History, PackageCheck, Printer, Route, Truck, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { ekipRengi } from "@/lib/plan-ortak";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { TeslimEt } from "./teslim";

export const metadata = { title: "Sevkiyat · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; kat?: string; t?: string; il?: string; ilce?: string; sira?: string; sayfa?: string }>;
type Satir = Is & { kacinci: number; yuk: number; ekip: string | null; ekipId: number | null; randevu: string | null; bitis: string | null; plan: string | null };
type Yolda = { id: number; at: string; siparis_id: number; arac: string | null; plaka: string | null; sofor: string | null; kargo_firma: string | null; sevk_parca: { count: number }[]; sevk_kalem: { count: number }[] };
type YSatir = Yolda & { no: string; bayi: string | null; il: string | null; kategori: string | null; teslim: string | null; kacinci: number; gun: number; parca: number };
const ESIK = 3;
const ARAC: Record<string, string> = { kamyon: "Kamyon", kamyonet: "Kamyonet", tir: "Tır", ekip: "Ekip aracı", panelvan: "Panelvan" };
type Giden = { id: number; at: string; siparis_id: number; arac: string | null; plaka: string | null; kisi: { ad: string } | null; sevk_parca: { parca_id: number }[] };
const SAYFA = 20;
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);
const HAP = "flex h-10 shrink-0 items-center gap-2 rounded-[10px] pr-1.5 pl-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy";

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const g = p.g === "kargo" || p.g === "giden" || p.g === "yolda" ? p.g : "bekleyen";
  const [tum, M] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).order("siparis_id"), sb),
    hepsi<{ siparis_id: number; randevu: string | null; plan_bitis: string | null; sevk_plan: string | null; ekip: { id: number; ad: string } | null }>((s) => s.from("montaj_isi").select("siparis_id,randevu,plan_bitis,sevk_plan,ekip(id,ad)").order("siparis_id"), sb),
  ]);
  const montaj = new Map(M.map((m) => [m.siparis_id, m]));
  // Kaçıncı sevkiyat: işin daha önce kaç sevki var, bu bir fazlası.
  const SV = await hepsi<{ siparis_id: number }>((s) => s.from("sevk").select("siparis_id").in("siparis_id", tum.map((x) => x.siparis_id)).order("id"), sb);
  const sevkSay = new Map<number, number>(); for (const x of SV) sevkSay.set(x.siparis_id, (sevkSay.get(x.siparis_id) ?? 0) + 1);
  const bugun = bugunTr();
  const esikAt = new Date(Date.parse(bugun + "T00:00:00+03:00") - (ESIK - 1) * 86400000).toISOString();
  const [yoldaN, gecenN] = await Promise.all([
    sb.from("sevk").select("id", { count: "exact", head: true }).is("teslim_at", null),
    sb.from("sevk").select("id", { count: "exact", head: true }).is("teslim_at", null).lt("at", esikAt),
  ]).then((r) => r.map((x) => x.count ?? 0));
  const sevkEder = ben?.rol === "sevkiyat" || ben?.rol === "yonetici", kargoKapatir = ben?.rol === "satis" || ben?.rol === "yonetici" || ben?.rol === "sevkiyat";
  const bekleyen: Satir[] = tum.filter((x) => x.asama !== "kargo").map((x) => { const m = montaj.get(x.siparis_id); return { ...x, kacinci: (sevkSay.get(x.siparis_id) ?? 0) + 1, yuk: (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0), ekip: m?.ekip?.ad ?? null, ekipId: m?.ekip?.id ?? null, randevu: m?.randevu ?? null, bitis: m?.plan_bitis ?? null, plan: m?.sevk_plan ?? null }; })
    .filter((x) => x.yuk > 0 || x.asama === "sevk").sort((a, b) => (a.plan ?? "9999").localeCompare(b.plan ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const kargo = tum.filter((x) => x.asama === "kargo").sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const ekipsiz = bekleyen.filter((x) => x.teslim === "montajli" && !x.ekip).length;
  const git = (d: Record<string, string | undefined>) => adres("/sevk", { g: p.g, kat: p.kat, t: p.t, il: p.il, ilce: p.ilce, sira: p.sira, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const siparisH = (x: Is) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></>;
  const terminH = (x: Is) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 ? "text-late" : k <= 3 ? "text-warn" : "")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; };

  const sekmeler: [string, string, number | null, typeof Truck][] = [["bekleyen", "Sevk Bekleyen", bekleyen.length, Truck], ["yolda", "Yolda", yoldaN, Route], ["kargo", "Kargoya Verilecek", kargo.length, PackageCheck], ["giden", "Son Gidenler", null, History]];
  const ust = (
    <>
      <SayfaBasi baslik="Sevkiyat" alt={<><span className="sayi">{bekleyen.reduce((a, x) => a + x.yuk, 0)}</span> parça yüklenmeyi bekliyor{gecenN ? <span className="text-late"> · <span className="sayi">{gecenN}</span> sevkiyat {ESIK} günü geçti, teslim girilmedi</span> : null}{ekipsiz ? <span className="text-late"> · <span className="sayi">{ekipsiz}</span> montajlı işte ekip atanmamış</span> : null}</>} />
      <nav aria-label="Görünüm" className="anahtar mb-3">
        {sekmeler.map(([k, ad, n, Ikon]) => (
          <Link key={k} href={git({ g: k === "bekleyen" ? undefined : k, il: undefined, ilce: undefined, sira: undefined })} aria-current={g === k ? "true" : undefined} className="anahtar-oge">
            <Ikon className="size-4" aria-hidden />{ad}
            {n !== null ? <span className="sayi text-xs opacity-60">{n}</span> : null}
            {k === "yolda" && gecenN ? <span className="sayi rounded-md bg-late px-1.5 text-[11px] leading-[18px] text-white" aria-label={`${gecenN} tanesi ${ESIK} günü geçti`}>{gecenN}</span> : null}
          </Link>
        ))}
      </nav>
    </>
  );

  if (g === "yolda") {
    const Y = await hepsi<Yolda>((q) => q.from("sevk").select("id,at,siparis_id,arac,plaka,sofor,kargo_firma,sevk_parca(count),sevk_kalem(count)").is("teslim_at", null).order("at").order("id"), sb);
    const ids = [...new Set(Y.map((x) => x.siparis_id))];
    type Bilgi = { siparis_id: number; no: string; bayi: string | null; il: string | null; kategori: string | null; teslim: string | null };
    const [B, Onceki, Son] = await Promise.all([
      ids.length ? hepsi<Bilgi>((q) => q.from("satis_liste").select("siparis_id,no,bayi,il,kategori,teslim").in("siparis_id", ids).order("siparis_id"), sb) : Promise.resolve([] as Bilgi[]),
      ids.length ? hepsi<{ id: number; siparis_id: number }>((q) => q.from("sevk").select("id,siparis_id").in("siparis_id", ids).order("id"), sb) : Promise.resolve([] as { id: number; siparis_id: number }[]),
      hepsi<{ at: string; teslim_at: string; arac: string | null; plaka: string | null; sevk_parca: { count: number }[] }>((q) => q.from("sevk").select("at,teslim_at,arac,plaka,sevk_parca(count)").gte("at", new Date(Date.parse(bugun + "T00:00:00+03:00") - 6 * 86400000).toISOString()).order("id"), sb),
    ]);
    const bilgi = new Map(B.map((x) => [x.siparis_id, x]));
    const sira = new Map<number, number>(); { const c = new Map<number, number>(); for (const x of Onceki) { c.set(x.siparis_id, (c.get(x.siparis_id) ?? 0) + 1); sira.set(x.id, c.get(x.siparis_id)!); } }
    const gunTr = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
    const ESKI = Date.parse("2020-01-01");
    const gunFark = (iso: string) => Date.parse(iso) < ESKI ? 999 : Math.round((Date.parse(bugun) - Date.parse(gunTr(iso))) / 86400000);
    const tum: YSatir[] = Y.map((x) => { const b = bilgi.get(x.siparis_id); return { ...x, no: b?.no ?? `#${x.siparis_id}`, bayi: b?.bayi ?? null, il: b?.il ?? null, kategori: b?.kategori ?? null, teslim: b?.teslim ?? null, kacinci: sira.get(x.id) ?? 1, gun: gunFark(x.at), parca: (x.sevk_parca[0]?.count ?? 0) + (x.sevk_kalem[0]?.count ?? 0) }; });
    const T = tum.filter((x) => !p.t || (p.t === "gecen" ? x.gun >= ESIK : p.t === "montajli" ? x.teslim === "montajli" : x.teslim !== "montajli"));
    const aracH = (x: { kargo_firma?: string | null; arac: string | null; plaka: string | null; sofor?: string | null }) => [x.kargo_firma || (x.arac ? ARAC[x.arac.toLowerCase()] ?? baslik(x.arac) : null), x.plaka, x.sofor ? baslik(x.sofor) : null].filter(Boolean).join(" · ");
    const cikis = (iso: string) => Date.parse(iso) < ESKI ? "tarih yok" : new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });
    const gunH = (n: number) => n >= 999 ? <span className="flex items-center gap-1.5 text-sm font-medium text-late"><ClockAlert className="size-4 shrink-0" aria-hidden />Tarihsiz</span> : n >= ESIK ? <span className="flex items-center gap-1.5 text-sm font-medium text-late"><ClockAlert className="size-4 shrink-0" aria-hidden /><span><span className="sayi">{n}</span> gün</span></span>
      : n <= 0 ? <span className="flex items-center gap-1.5 t-yan"><Clock className="size-4 shrink-0" aria-hidden />Bugün çıktı</span>
      : <span className="flex items-center gap-1.5 text-sm font-medium"><Clock className="size-4 shrink-0" aria-hidden /><span><span className="sayi">{n}</span> gün</span></span>;
    const teslimV = (x: YSatir) => ({ id: x.id, siparis: x.siparis_id, no: x.no, bayi: kisaAd(x.bayi), yer: baslik(x.il) ?? "", parca: x.parca, arac: aracH(x), cikis: cikis(x.at) });
    const bugunCikan = Son.filter((x) => gunTr(x.at) === bugun);
    const teslimli = Son.filter((x) => x.teslim_at && Date.parse(x.teslim_at) >= Date.parse(x.at));
    const ort = teslimli.length ? teslimli.reduce((a, x) => a + (Date.parse(x.teslim_at) - Date.parse(x.at)) / 86400000, 0) / teslimli.length : null;
    const gecen = tum.filter((x) => x.gun >= ESIK);
    const ozet: [string, number, React.ReactNode, LucideIcon, string, boolean][] = [
      ["Yolda", tum.length, <><span className="sayi">{tum.reduce((a, x) => a + x.parca, 0)}</span> parça teslim bekliyor</>, Truck, "bg-navy-soft text-navy", false],
      [`${ESIK} Günü Geçti`, gecen.length, "teslim girilmedi, ara ve sor", ClockAlert, "bg-late-soft text-late", gecen.length > 0],
      ["Bugün Çıkan", bugunCikan.length, <><span className="sayi">{bugunCikan.reduce((a, x) => a + (x.sevk_parca[0]?.count ?? 0), 0)}</span> parça · <span className="sayi">{new Set(bugunCikan.map((x) => x.plaka || x.arac).filter(Boolean)).size}</span> araç</>, Route, "bg-warn-soft text-warn", false],
      ["Son 7 Gün Teslim", teslimli.length, ort === null ? "henüz teslim girilmedi" : <>ortalama <span className="sayi">{ort.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}</span> günde</>, PackageCheck, "bg-done-soft text-done", false],
    ];
    const grubu = (x: YSatir) => x.gun >= ESIK ? `${ESIK} Günü Geçti, Teslim Girilmedi` : "Yolda";
    const sut: Sutun<YSatir>[] = [
      { k: "kat", ad: "", en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
      { k: "sevk", ad: "Sevkiyat", en: "112px", hucre: (x) => <><span className="sayi block text-sm font-medium">S{x.id}</span><span className="sayi block t-kucuk">{cikis(x.at)}</span></> },
      { k: "sip", ad: "Sipariş", en: "minmax(240px,1.6fr)", hucre: (x) => <><span className="block truncate font-medium"><span className="sayi font-semibold text-primary">{x.no}</span> · {kisaAd(x.bayi)}</span><span className="block truncate t-yan">{[baslik(x.il), TESLIM[x.teslim ?? ""], `${x.kacinci}. sevkiyat`].filter(Boolean).join(" · ")}</span></> },
      { k: "arac", ad: "Araç · Kargo", en: "minmax(150px,1fr)", hucre: (x) => <span className="block truncate text-sm">{aracH(x) || <span className="text-muted-foreground">—</span>}</span> },
      { k: "parca", ad: "Parça", en: "64px", tip: "sayi", hucre: (x) => x.parca },
      { k: "gun", ad: "Yolda", en: "116px", hucre: (x) => gunH(x.gun) },
      { k: "islem", ad: "", en: sevkEder ? "176px" : "44px", hucre: (x) => (
        <span className="flex justify-end gap-2">
          <Link href={`/sevk/liste/${x.id}`} aria-label={`Sevk Listesi: S${x.id}`} title="Sevk Listesi" className="relative z-10 grid size-9 place-items-center rounded-[10px] bg-card ring-1 ring-border hover:bg-tile"><Printer className="size-4" aria-hidden /></Link>
          {sevkEder ? <TeslimEt s={teslimV(x)} /> : null}
        </span>
      ) },
    ];
    const sekmeY: [string, string, number][] = [["", "Tümü", tum.length], ["gecen", `${ESIK} Günü Geçen`, gecen.length], ["montajli", "Montajlı", tum.filter((x) => x.teslim === "montajli").length], ["kargo", "Kargo", tum.filter((x) => x.teslim !== "montajli").length]];
    const sayfaT = T.slice((sayfa - 1) * 40, sayfa * 40);
    return (
      <>
        {ust}
        <p className="-mt-1 mb-3 t-yan">Yola çıkmış, teslimi girilmemiş sevkiyatlar. Araç teslim edince <span className="font-medium text-foreground">Teslim Edildi</span>&apos;ye bas; parçalar teslime geçer, iş yolda görünmez. {ESIK} günü geçen kırmızı olur.</p>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {ozet.map(([ad, n, alt, Ikon, renk, kirmizi]) => (
            <div key={ad} className="flex items-center gap-3.5 rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", renk)}><Ikon className="size-5" aria-hidden /></span>
              <span className="min-w-0"><span className="block text-sm font-medium">{ad}</span><b className={cn("sayi block text-[28px] leading-tight font-medium", kirmizi && "text-late")}>{n}</b><span className="block truncate t-yan">{alt}</span></span>
            </div>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <nav aria-label="Yolda süzgeci" className="anahtar">
            {sekmeY.map(([k, ad, n]) => { const sec = (p.t ?? "") === k; return (
              <Link key={k} href={git({ t: k || undefined, sayfa: undefined })} aria-current={sec ? "true" : undefined} className="anahtar-oge">{ad}<span className="sayi text-xs opacity-60">{n}</span></Link>
            ); })}
          </nav>
          <span className="t-yan">Sıra: en eski çıkış önce</span>
        </div>
        <div className="hidden md:block">
          <Tablo ad="Yoldaki sevkiyatlar" sutunlar={sut} satirlar={sayfaT} anahtar={(x) => x.id} enAz={960} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })}
            grup={grubu} grupSayi={(gr) => { const L = T.filter((x) => grubu(x) === gr); return <><span className="sayi">{L.length}</span> sevkiyat · <span className="sayi">{L.reduce((a, x) => a + x.parca, 0)}</span> parça</>; }}
            bos="Yolda sevkiyat yok. Hepsinin teslimi girilmiş." />
        </div>
        <ul className="grid gap-2.5 md:hidden">
          {sayfaT.length ? sayfaT.map((x) => (
            <li key={x.id} className="rounded-2xl border-l-4 bg-card p-3.5 shadow-kabarik-kucuk" style={{ borderLeftColor: katHex(x.kategori) }}>
              <div className="flex items-center justify-between gap-2"><Link href={`/siparis/${x.siparis_id}`} className="sayi text-[15px] font-semibold text-primary hover:underline">{x.no}</Link>{gunH(x.gun)}</div>
              <p className="mt-0.5 truncate text-[15px] font-medium">{kisaAd(x.bayi)}</p>
              <p className="t-yan">{[baslik(x.il), TESLIM[x.teslim ?? ""]].filter(Boolean).join(" · ")} · <span className="sayi">{x.parca}</span> parça</p>
              <p className="truncate t-yan"><span className="sayi">S{x.id}</span>{aracH(x) ? ` · ${aracH(x)}` : ""}</p>
              <div className="mt-3 flex gap-2">
                {sevkEder ? <TeslimEt s={teslimV(x)} buyuk /> : null}
                <Link href={`/sevk/liste/${x.id}`} aria-label={`Sevk Listesi: S${x.id}`} className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-card ring-1 ring-border hover:bg-tile"><Printer className="size-4" aria-hidden /></Link>
              </div>
            </li>
          )) : <li className="py-10 text-center t-yan">Yolda sevkiyat yok. Hepsinin teslimi girilmiş.</li>}
        </ul>
        <Sayfalama sayfa={sayfa} toplam={T.length} boy={40} git={(n) => git({ sayfa: String(n) })} />
      </>
    );
  }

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
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", sirala: (x) => kisaAd(x.bayi), hucre: siparisH },
      { k: "il", ad: "İl / İlçe", en: "140px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
      { k: "teslim", ad: "Teslim", en: "130px", sirala: (x) => TESLIM[x.teslim ?? ""], hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
      { k: "parca", ad: "Parça", en: "100px", tip: "sayi", sirala: (x) => x.parca_toplam ?? 0, hucre: (x) => <>{x.parca_sevk ?? 0} / {x.parca_toplam ?? 0}</> },
      { k: "termin", ad: "Termin", en: "124px", sirala: (x) => x.termin, hucre: terminH },
      { k: "islem", ad: "", en: "170px", hucre: (x) => kargoKapatir ? (
        <span className="relative z-10 flex justify-end"><Islem gorunum="koyu" className="h-9 px-3.5" baslik="Kargo Girişi" aciklama={`${x.no} · ${kisaAd(x.bayi)}. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`}
          alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, x.siparis_id)}><PackageCheck aria-hidden />Kargoyu Kapat</Islem></span>
      ) : null },
    ];
    const KL = sirali(ilSuz(kargo, p), sut, p.sira);
    return <>{ust}<IlSuzgec yol="/sevk" satirlar={kargo} p={p} sakla={{ g: "kargo", sira: p.sira }} className="mb-3" /><Tablo ad="Kargoya verilecekler" sutunlar={sut} satirlar={KL.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1040} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos="Kargo numarası bekleyen iş yok." /><Sayfalama sayfa={sayfa} toplam={KL.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  // ── Sevk bekleyenler: güne göre gruplu. Günler Sevk ve Montaj Planı'ndan gelir.
    const yarin = new Date(Date.parse(bugun) + 86400000).toISOString().slice(0, 10);
  const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" });
  /** Satırın grubu ve grubun sırası: önce günü geçenler, sonra gün gün plan, sonra günü verilmemiş hazır işler, en sonda parçalı sevk. */
  const grubu = (x: Satir): [string, string] => {
    if (x.plan && x.plan < bugun) return ["0", "Sevk Günü Geçti, Gitmedi"];
    if (x.plan === bugun) return ["1" + x.plan, `Bugün · ${gunAd(x.plan)}`];
    if (x.plan === yarin) return ["1" + x.plan, `Yarın · ${gunAd(x.plan)}`];
    if (x.plan) return ["1" + x.plan, gunAd(x.plan)];
    return x.asama === "sevk" ? ["2", "Hazır, Sevk Günü Bekliyor"] : ["3", "Parçalı Sevk · Üretim Sürüyor, Hazır Parçası Var"];
  };
  const T0 = ilSuz(bekleyen, p).filter((x) => !p.t || (p.t === "montajli" ? x.teslim === "montajli" : x.teslim !== "montajli"))
    .sort((a, b) => grubu(a)[0].localeCompare(grubu(b)[0]) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id);
  const eksikP = (x: Satir) => Math.max(0, (x.parca_toplam ?? 0) - (x.parca_hazir ?? 0));
  const bugunL = bekleyen.filter((x) => x.plan === bugun), kismi = bekleyen.filter((x) => x.yuk > 0 && eksikP(x) > 0), gunsuz = bekleyen.filter((x) => !x.plan && x.asama === "sevk");
  const ozet: [string, number, React.ReactNode, LucideIcon, string][] = [
    ["Bugün Yüklenecek", bugunL.length, <><span className="sayi">{bugunL.reduce((a, x) => a + x.yuk, 0)}</span> parça · <span className="sayi">{new Set(bugunL.map((x) => x.ekip).filter(Boolean)).size}</span> ekip</>, Truck, "bg-navy-soft text-navy"],
    ["Kısmi Gidecek", kismi.length, <><span className="sayi">{kismi.reduce((a, x) => a + eksikP(x), 0)}</span> parça sonraki sevkiyata kalır</>, Box, "bg-warn-soft text-warn"],
    ["Hazır, Gün Bekliyor", gunsuz.length, <><span className="sayi">{gunsuz.reduce((a, x) => a + x.yuk, 0)}</span> parça depoda</>, CalendarDays, "bg-done-soft text-done"],
    ["Ekip Atanmamış", ekipsiz, "montajlı iş", TriangleAlert, "bg-late-soft text-late"],
  ];
  const sayiH = (n: number, ad: string, renk: string) => <span className="block text-center leading-tight"><b className={cn("sayi block text-lg font-medium", renk)}>{n}</b><span className="t-kucuk">{ad}</span></span>;
  const sut: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
    { k: "sip", ad: "Sipariş", en: "minmax(240px,1.5fr)", sirala: (x) => x.no, hucre: (x) => <><span className="block truncate font-medium"><span className="sayi font-semibold text-primary">{x.no}</span> · {kisaAd(x.bayi)}</span><span className="block truncate t-yan">{[baslik(x.il), TESLIM[x.teslim ?? ""], `${x.kacinci}. sevkiyat`].filter(Boolean).join(" · ")}</span></> },
    { k: "il", ad: "İl / İlçe", en: "140px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
    { k: "ekip", ad: "Montaj Ekibi", en: "minmax(150px,1fr)", sirala: (x) => x.ekip, hucre: (x) => x.teslim !== "montajli" ? <span className="t-yan">Montaj yok</span> : x.ekip
      ? <span className="flex min-w-0 items-center gap-2 text-sm"><i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: ekipRengi(x.ekipId ?? 1) }} /><span className="min-w-0"><span className="block truncate">{baslik(x.ekip)}</span>{x.randevu ? <span className="block t-kucuk"><span className="sayi">{tarih(x.randevu)}</span> sahada</span> : null}</span></span>
      : <Link href="/montaj" className="relative z-10 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"><Users className="size-4 text-warn" aria-hidden />Ekip Atanmadı</Link> },
    { k: "hazir", ad: "Hazır", en: "72px", sirala: (x) => x.yuk, hucre: (x) => sayiH(x.yuk, "hazır", x.yuk ? "" : "text-muted-foreground") },
    { k: "eksik", ad: "Eksik", en: "72px", sirala: (x) => eksikP(x), hucre: (x) => sayiH(eksikP(x), "eksik", eksikP(x) ? "text-late" : "text-muted-foreground") },
    { k: "gitti", ad: "Gitti", en: "72px", sirala: (x) => x.parca_sevk ?? 0, hucre: (x) => sayiH(x.parca_sevk ?? 0, "gitti", x.parca_sevk ? "text-done" : "text-muted-foreground") },
    { k: "yuk", ad: "İlerleme", en: "minmax(150px,1fr)", hucre: (x) => { const t = x.parca_toplam ?? 0, sv = x.parca_sevk ?? 0; return (
      <span className="block max-w-48">
        <span aria-hidden className="flex h-2 overflow-hidden rounded-full bg-cubuk"><i className="h-full bg-done" style={{ width: `${t ? (sv / t) * 100 : 0}%` }} /><i className="h-full bg-[#9AA3AD]" style={{ width: `${t ? (x.yuk / t) * 100 : 0}%` }} /></span>
        <span className="mt-1 block t-kucuk"><span className="sayi">{sv} / {t}</span> parça gitti</span>
      </span>
    ); } },
    { k: "islem", ad: "", en: "124px", hucre: (x) => x.teslim === "montajli" && !x.ekip
      ? <span className="flex justify-end"><Link href="/montaj" className="relative z-10 inline-flex h-9 w-[118px] items-center justify-center gap-1.5 rounded-[10px] bg-card text-sm font-medium ring-1 ring-border hover:bg-tile"><Users className="size-4" aria-hidden />Ekip Ata<span className="sr-only">: {x.no}</span></Link></span>
      : x.yuk > 0 && sevkEder ? <span className="flex justify-end"><Link href={`/sevk/yukle/${x.siparis_id}`} aria-label={`Yükle: ${x.no} ${kisaAd(x.bayi)}`} className="relative z-10 inline-flex h-9 w-[118px] items-center justify-center gap-1.5 rounded-[10px] bg-navy text-sm font-medium text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)] hover:bg-navy/85"><Truck className="size-4" aria-hidden />Yükle</Link></span>
      : x.yuk > 0 ? null : <span className="t-kucuk">Hazır parça yok</span> },
  ];
  // Başlıktan sıralanınca gün grupları kalkar; sıralama kaldırılınca gün gün plana dönülür.
  const T = sirali(T0, sut, p.sira);
  const sekmeT: [string, string, number][] = [["", "Tümü", bekleyen.length], ["montajli", "Montajlı", bekleyen.filter((x) => x.teslim === "montajli").length], ["diger", "Kargo ve Fabrika Teslim", bekleyen.filter((x) => x.teslim !== "montajli").length]];
  return (
    <>
      {ust}
      <p className="-mt-1 mb-3 t-yan">Bugün ne yüklenecek, sonra ne var. Yükle&apos;ye bas, yükleme ekranı açılır; eksik kalan parça sonraki sevkiyatta gider. Günler <Link href="/sevk/plan" className="text-foreground underline-offset-4 hover:underline">Sevk Planı</Link>&apos;ndan gelir.</p>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {ozet.map(([ad, n, alt, Ikon, renk]) => (
          <div key={ad} className="flex items-center gap-3.5 rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk">
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", renk)}><Ikon className="size-5" aria-hidden /></span>
            <span className="min-w-0"><span className="block text-sm font-medium">{ad}</span><b className={cn("sayi block text-[28px] leading-tight font-medium", ad === "Ekip Atanmamış" && n ? "text-late" : "")}>{n}</b><span className="block truncate t-yan">{alt}</span></span>
          </div>
        ))}
      </div>
      <nav aria-label="Teslim şekli" className="anahtar mb-3">
        {sekmeT.map(([k, ad, n]) => { const sec = (p.t ?? "") === k; return (
          <Link key={k} href={git({ t: k || undefined })} aria-current={sec ? "true" : undefined} className="anahtar-oge">{ad}<span className="sayi text-xs opacity-60">{n}</span></Link>
        ); })}
      </nav>
      <IlSuzgec yol="/sevk" satirlar={bekleyen} p={p} sakla={{ t: p.t, sira: p.sira }} className="mb-3" />
      <Tablo ad="Sevk bekleyenler" sutunlar={sut} satirlar={T.slice((sayfa - 1) * 40, sayfa * 40)} anahtar={(x) => x.siparis_id} enAz={1200} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${x.no} iş kartı` })} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })}
        grup={p.sira ? undefined : (x) => grubu(x)[1]} grupSayi={(g) => { const L = T.filter((x) => grubu(x)[1] === g); return <><span className="sayi">{L.length}</span> sipariş · <span className="sayi">{L.reduce((a, x) => a + x.yuk, 0)}</span> parça</>; }}
        bos="Sevke hazır parça yok. Üretimde parça hazır oldukça burada görünür." />
      <Sayfalama sayfa={sayfa} toplam={T.length} boy={40} git={(n) => git({ sayfa: String(n) })} />
      <p className="mt-3 t-yan">Çubukta yeşil giden, gri yüklenmeyi bekleyen parçadır. Üretimi süren işin hazır parçaları da kısmi sevk edilebilir.</p>
    </>
  );
}

export default function Sevk({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

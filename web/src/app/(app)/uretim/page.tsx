// Üretim ana ekranı. Siparişe Göre: sipariş kartları, kart yerinde açılır ve kalemler oradan ilerletilir.
// Bölüme Göre: her bölümün altında o an iş yapılabilen siparişler.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Clock, FileText, Paperclip, Search } from "lucide-react";
import { KatIkon, Sayfalama } from "@/components/parca";
import { UretimBasi } from "@/components/uretim-basi";
import { UretimKalemleri, type BolumAd } from "@/components/uretim-kalem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { KOVA } from "@/lib/supabase/config";
import { DOSYA_TIP, dosyaAdi } from "@/lib/uretim";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { uretimKalemleri } from "@/lib/uretim";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; kat?: string; q?: string; acil?: string; ac?: string; sayfa?: string }>;
type AcikBolum = { siparis_id: number; bolum_id: number; ad: string; adim: number };
type Bolum = { id: number; kod: string; ad: string };
const SAYFA = 20;
const PANO_SINIR = 6;
const KART = "rounded-[20px] bg-card shadow-kabarik-kucuk";

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [tum, acik, ic, B, DS] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<AcikBolum>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    sb.from("bolum").select("id,kod,ad").order("id"),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("dosya").select("id,siparis_id").neq("tip", "montaj_foto").order("id"), sb),
  ]);
  const dosyaSayi = new Map<number, number>();
  for (const d of DS) dosyaSayi.set(d.siparis_id, (dosyaSayi.get(d.siparis_id) ?? 0) + 1);
  const bolumler = (B.data ?? []) as Bolum[];
  const bolumAd: BolumAd = new Map(bolumler.map((b) => [b.id, b]));
  const bugun = bugunTr();
  const icTermin = new Map(ic.map((t) => [t.siparis_id, t.ic_termin]));
  const cipler = Map.groupBy(acik, (a) => a.siparis_id);
  const termin = (x: Is) => icTermin.get(x.siparis_id) ?? null;
  const gec = (x: Is) => { const g = kalanGun(termin(x), bugun); return g !== null && g < 0; };
  const yonetir = ben?.rol === "uretim_mudur" || ben?.rol === "yonetici";
  const kalemSayi = acik.reduce((a, x) => a + x.adim, 0);
  const haftaSonu = new Date(Date.parse(bugun) + 6 * 86400000).toISOString().slice(0, 10);
  const OZET: [string, React.ReactNode, string?][] = [
    ["Açık adım, bütün bölümlerde", kalemSayi],
    ["Siparişin iç termini geçti", tum.filter(gec).length, "text-late"],
    ["Siparişin iç termini 7 gün içinde", tum.filter((x) => { const t = termin(x); return !!t && t >= bugun && t <= haftaSonu; }).length],
    ["Parça hazır, sevk bekliyor", tum.reduce((a, x) => a + Math.max(0, (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0)), 0), "text-done"],
  ];
  const gorunum = p.g === "bolum" ? "bolum" : "siparis";
  const alt = <><span className="sayi">{tum.length}</span> sipariş üretimde</>;

  if (gorunum === "bolum") {
    const sirali = [...tum].sort((a, b) => (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999"));
    const dolu = bolumler.map((b) => ({ b, L: sirali.filter((x) => acik.some((a) => a.siparis_id === x.siparis_id && a.bolum_id === b.id)) })).filter((x) => x.L.length).sort((a, b) => b.L.length - a.L.length);
    const bos = bolumler.filter((b) => !dolu.some((d) => d.b.id === b.id));
    const enYogun = dolu[0];
    return (
      <>
        <UretimBasi secili="bolum" alt={<>{alt}{enYogun ? <> · en yoğun <b className="font-medium text-foreground">{baslik(enYogun.b.ad)}</b>, <span className="sayi">{enYogun.L.length}</span> sipariş bekliyor</> : null}</>} />
        <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {dolu.map(({ b, L }) => (
            <section key={b.id} aria-label={baslik(b.ad)} className="min-w-0">
              <Link href={`/uretim/bolum/${b.id}`} className="flex items-center gap-2 border-b-2 border-navy pb-2 outline-none hover:text-navy focus-visible:ring-2 focus-visible:ring-navy">
                <span className="sayi grid h-7 min-w-9 place-items-center rounded-lg bg-navy px-1.5 text-xs font-medium text-white">{b.kod}</span>
                <h2 className="min-w-0 flex-1 truncate font-semibold">{baslik(b.ad)}</h2>
                <span className="sayi text-sm text-muted-foreground">{L.length}</span>
              </Link>
              <ul>
                {L.slice(0, PANO_SINIR).map((x) => {
                  const g = kalanGun(termin(x), bugun), n = acik.find((a) => a.siparis_id === x.siparis_id && a.bolum_id === b.id)?.adim ?? 0;
                  return (
                    <li key={x.siparis_id} className="border-b border-input/50">
                      <Link href={adres("/uretim", { ac: String(x.siparis_id) }) + `#s${x.siparis_id}`} className="flex gap-2.5 py-2 outline-none hover:bg-yuz focus-visible:ring-2 focus-visible:ring-navy">
                        <i aria-hidden className="w-1 shrink-0 rounded-full" style={{ background: katHex(x.kategori) }} />
                        <span className="min-w-0 leading-tight">
                          <b className="block truncate text-sm font-semibold">{kisaAd(x.bayi)}</b>
                          <span className="block t-kucuk"><span className="sayi">{n}</span> adım · <span className="sayi">{x.no}</span></span>
                          {g !== null ? <span className={cn("block t-kucuk", g < 0 ? "text-late" : g <= 3 ? "text-[#B93A0C]" : "")}>{g < 0 ? `${-g} gün gecikti` : g === 0 ? "termin bugün" : `${g} gün kaldı`}</span> : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {L.length > PANO_SINIR ? <Link href={`/uretim/bolum/${b.id}`} className="mt-2 inline-block t-yan underline-offset-4 hover:underline"><span className="sayi">{L.length - PANO_SINIR}</span> sipariş daha</Link> : null}
            </section>
          ))}
        </div>
        {!dolu.length ? <p className="rounded-2xl bg-yuz px-5 py-12 text-center shadow-kabarik t-yan">Üretimde iş yok. Satış bir siparişi onayladığında burada görünür.</p> : null}
        {bos.length ? <p className="mt-7 t-yan"><b className="font-medium text-foreground">Boş bölümler:</b> {bos.map((b, i) => <span key={b.id}>{i ? ", " : ""}<Link href={`/uretim/bolum/${b.id}`} className="underline-offset-4 hover:underline">{baslik(b.ad)}</Link></span>)}</p> : null}
        <p className="mt-2 t-yan">Sipariş, o an iş yapılabilen her bölümde görünür. Bölüm adına basınca o bölümün Usta Ekranı açılır.</p>
      </>
    );
  }

  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const L = tum.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (!q || `${x.no} ${x.bayi} ${x.il ?? ""}`.toLocaleLowerCase("tr").includes(q)))
    .sort((a, b) => p.acil ? (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999") || a.siparis_id - b.siparis_id : b.siparis_id - a.siparis_id);
  const git = (d: Record<string, string | undefined>) => adres("/uretim", { kat: p.kat, q: p.q, acil: p.acil, ac: p.ac, ...d, sayfa: d.sayfa });
  const acikId = +(p.ac ?? 0);
  // Açık kart başka sayfada kalmışsa onun sayfası gösterilir.
  const yer = L.findIndex((x) => x.siparis_id === acikId);
  const sayfa = p.sayfa ? Math.max(1, +p.sayfa || 1) : yer >= 0 ? Math.floor(yer / SAYFA) + 1 : 1;
  const gorunen = L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);
  const acikSiparis = gorunen.find((x) => x.siparis_id === acikId);
  const [kalemler, S, D] = acikSiparis ? await Promise.all([
    uretimKalemleri(sb, acikSiparis.siparis_id),
    sb.from("siparis").select("onay_at").eq("id", acikSiparis.siparis_id).maybeSingle(),
    sb.from("dosya").select("id,tip,yol,surum").eq("siparis_id", acikSiparis.siparis_id).neq("tip", "montaj_foto").order("at", { ascending: false }),
  ]) : [[], null, null];
  const dosyalar = (D?.data ?? []) as { id: number; tip: string; yol: string; surum: number | null }[];
  const imzaR = dosyalar.length ? await sb.storage.from(KOVA).createSignedUrls(dosyalar.map((d) => d.yol), 3600) : { data: [] as { path: string | null; signedUrl: string }[] };
  const imza = new Map((imzaR.data ?? []).filter((z) => z.path && z.signedUrl).map((z) => [z.path as string, z.signedUrl]));

  return (
    <>
      <UretimBasi secili="siparis" alt={alt} />
      <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {OZET.map(([ad, v, renk]) => (
          <div key={ad} className="flex items-center gap-3 rounded-[18px] bg-yuz px-4 py-2.5 shadow-kabarik-kucuk">
            <dd className={cn("sayi text-[28px] leading-none tracking-[-0.04em]", renk)}>{v}</dd><dt className="t-yan leading-tight">{ad}</dt>
          </div>
        ))}
      </dl>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form action="/uretim" role="search" className="relative w-full sm:w-80">
          {p.kat ? <input type="hidden" name="kat" value={p.kat} /> : null}{p.acil ? <input type="hidden" name="acil" value="1" /> : null}
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" defaultValue={p.q ?? ""} aria-label="Sipariş ara" placeholder="Bayi, Sipariş No ya da İl" className="h-10 w-full rounded-[20px] bg-yuz pr-4 pl-10 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        </form>
        <nav aria-label="Kategori" className="flex flex-wrap items-center gap-1.5">
          <Link href={git({ kat: undefined, ac: undefined })} aria-current={!p.kat ? "true" : undefined} className={cn("flex h-9 items-center gap-1.5 rounded-[18px] px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", !p.kat ? "bg-navy text-white" : "text-muted-foreground hover:bg-yuz")}>Tümü <span className="sayi">{tum.length}</span></Link>
          {kategoriler.map((k) => (
            <Link key={k} href={git({ kat: k, ac: undefined })} aria-current={p.kat === k ? "true" : undefined} className={cn("flex h-9 items-center gap-1.5 rounded-[18px] py-1 pr-3 pl-1 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", p.kat === k ? "bg-navy-soft text-[#1F2A44]" : "text-muted-foreground hover:bg-yuz")}>
              <KatIkon kat={k} kucuk />{k} <span className="sayi">{tum.filter((x) => (x.kategori ?? "Diğer") === k).length}</span>
            </Link>
          ))}
        </nav>
        <Link href={git({ acil: p.acil ? undefined : "1" })} aria-pressed={!!p.acil} title="İç termini en yakın olan en üstte" className={cn("ml-auto flex h-9 items-center gap-1.5 rounded-[18px] px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", p.acil ? "bg-navy text-white" : "bg-navy-soft text-[#1F2A44]")}><Clock className="size-4" aria-hidden />Acil Önce</Link>
      </div>

      <ul className="grid grid-cols-1 gap-2">
        {gorunen.map((x) => {
          const ac = x.siparis_id === acikId, t = termin(x), g = kalanGun(t, bugun);
          const C = [...(cipler.get(x.siparis_id) ?? [])].sort((a, b) => b.adim - a.adim);
          const hazir = x.parca_hazir ?? 0, top = x.parca_toplam ?? 0;
          return (
            <li key={x.siparis_id} id={`s${x.siparis_id}`} className={cn(KART, "min-w-0 scroll-mt-28 overflow-hidden", ac && "my-2 shadow-kabarik")}>
              <Link href={git({ ac: ac ? undefined : String(x.siparis_id) })} scroll={false} aria-expanded={ac} aria-label={`${kisaAd(x.bayi)} ${x.no}, kalemleri ${ac ? "kapat" : "aç"}`}
                className="grid min-h-[58px] grid-cols-[5px_32px_minmax(0,1fr)_20px] items-center gap-x-3.5 pr-4 outline-none hover:bg-yuz/60 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset lg:grid-cols-[5px_32px_minmax(0,280px)_minmax(0,1fr)_112px_200px_40px_20px]">
                <i aria-hidden className="self-stretch" style={{ background: katHex(x.kategori) }} />
                <KatIkon kat={x.kategori} />
                <span className="min-w-0 py-2 leading-tight">
                  <b className="block truncate font-semibold">{kisaAd(x.bayi)}</b>
                  <span className="block truncate t-yan"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}<span className="lg:hidden">{g !== null && g < 0 ? <span className="text-late"> · {-g} gün gecikti</span> : null} · <span className="sayi">{hazir}/{top}</span> hazır</span></span>
                </span>
                <span className="flex flex-wrap gap-1.5 py-2 max-lg:hidden">
                  {C.map((c, i) => <span key={c.bolum_id} className={cn("inline-flex h-7 items-center gap-1.5 rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", i === 0 ? "bg-navy-soft text-[#1F2A44]" : "bg-yuz shadow-gomuk")}>{baslik(c.ad)} <span className="sayi text-navy">{c.adim}</span></span>)}
                  {!C.length ? <span className="t-yan">{top && hazir >= top ? "Bütün parçalar hazır" : "Yapılabilir adım yok"}</span> : null}
                </span>
                <span className="text-sm leading-tight whitespace-nowrap max-lg:hidden">
                  {t ? <><b className={cn("sayi block font-medium", g !== null && g < 0 && "text-late")}>{tarih(t)}</b><span className={cn(g !== null && g < 0 ? "text-late" : g !== null && g <= 3 ? "text-[#B93A0C]" : "text-muted-foreground")}>{g === null ? "" : g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün`}</span></> : <span className="text-muted-foreground">Termin yok</span>}
                </span>
                <span className="flex items-center gap-2.5 max-lg:hidden">
                  <span aria-hidden className="h-2 flex-1 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-done" style={{ width: `${top ? (hazir / top) * 100 : 0}%` }} /></span>
                  <span className="sayi text-sm whitespace-nowrap">{hazir} / {top} <span className="font-sans text-muted-foreground">hazır</span></span>
                </span>
                {dosyaSayi.get(x.siparis_id) ? <span className="flex items-center gap-1 text-sm text-navy max-lg:hidden" title={`${dosyaSayi.get(x.siparis_id)} dosya`}><Paperclip className="size-4" aria-hidden /><span className="sayi">{dosyaSayi.get(x.siparis_id)}</span><span className="sr-only"> dosya</span></span> : <span className="max-lg:hidden" />}
                {ac ? <ChevronUp className="size-5 text-muted-foreground" aria-hidden /> : <ChevronDown className="size-5 text-muted-foreground" aria-hidden />}
              </Link>
              {ac ? (
                <div className="border-t border-background bg-[#F3F8FC]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2.5 t-yan">
                    <Link href={`/uretim/is/${x.siparis_id}`} className="flex h-8 items-center gap-1.5 rounded-2xl bg-card px-3 font-medium text-[#1F2A44] shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy"><FileText className="size-4 text-navy" aria-hidden />İş Kartı</Link>
                    <span>{S?.data?.onay_at ? <>Onay <span className="sayi">{tarih(String(S.data.onay_at).slice(0, 10))}</span> · </> : null}İç termin <span className="sayi">{tarih(t) ?? "yok"}</span> · Müşteri termini <span className="sayi">{tarih(x.termin) ?? "yok"}</span></span>
                    <span className="ml-auto"><span className="sayi">{kalemler.length}</span> kalem · <span className="sayi">{kalemler.filter((k) => k.su < 0).length}</span> hazır</span>
                  </div>
                  {/* Siparişe eklenen dosyalar: tek dokunuşla açılır, başka sayfaya gitmeden. */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-background px-5 py-2.5">
                    <span className="flex items-center gap-1.5 t-etiket"><Paperclip className="size-4 text-navy" aria-hidden />Dosyalar</span>
                    {dosyalar.map((d) => (
                      <a key={d.id} href={imza.get(d.yol) ?? undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!imza.get(d.yol)} title={`${DOSYA_TIP[d.tip] ?? d.tip}${d.surum ? ` · sürüm ${d.surum}` : ""}`}
                        className="flex h-9 max-w-72 items-center gap-2 rounded-[18px] bg-card pr-3.5 pl-2.5 text-sm font-medium text-[#1F2A44] shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy aria-disabled:pointer-events-none aria-disabled:opacity-60">
                        <FileText className="size-4 shrink-0 text-navy" aria-hidden /><span className="truncate">{dosyaAdi(d.yol)}</span><span className="shrink-0 t-kucuk">{DOSYA_TIP[d.tip] ?? d.tip}</span>
                      </a>
                    ))}
                    {!dosyalar.length ? <span className="t-yan">Bu siparişe dosya eklenmemiş. Çizim ve iş kağıdını Satış, sipariş sayfasından ekler.</span> : null}
                  </div>
                  <UretimKalemleri kalemler={kalemler} bolum={bolumAd} no={x.no} yonetir={yonetir} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!gorunen.length ? <p className="rounded-2xl bg-yuz px-5 py-12 text-center shadow-kabarik t-yan">{q || p.kat ? "Bu süzgece uyan sipariş yok." : "Üretimde iş yok. Satış bir siparişi onayladığında burada görünür."}</p> : null}
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n), ac: undefined })} />
    </>
  );
}

export default function Uretim({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

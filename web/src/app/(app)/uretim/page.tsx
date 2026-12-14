// Üretim ana ekranı. Siparişe Göre: sipariş kartları, kart yerinde açılır ve kalemler oradan ilerletilir.
// Bölüme Göre: her bölümün altında o an iş yapılabilen siparişler.
import { Fragment, Suspense } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, FileText, Fuel, List, Paperclip, Search, TriangleAlert } from "lucide-react";
import { YalnizMasaustu } from "@/components/masaustu";
import { AcilirSecenek, KatIkon, Sayfalama } from "@/components/parca";
import { ExcelDugme, YazdirDugme } from "@/components/rapor-arac";
import { UretimBasi } from "@/components/uretim-basi";
import { KalemIslem, type BolumAd } from "@/components/uretim-kalem";
import { adres } from "@/lib/liste";
import { MIKTAR, yaz } from "@/lib/para";
import type { Sat, Sut } from "@/lib/rapor";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { KOVA } from "@/lib/supabase/config";
import { DOSYA_TIP, dosyaAdi } from "@/lib/uretim";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { uretimKalemleri } from "@/lib/uretim";
import { SipNo } from "@/components/tablo";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; kat?: string; q?: string; gec?: string; grup?: string; ac?: string; sayfa?: string }>;
type AcikBolum = { siparis_id: number; bolum_id: number; ad: string; adim: number };
type Bolum = { id: number; kod: string; ad: string };
const SAYFA = 20;
const PANO_SINIR = 6;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [tum, acik, ic, B, DS, Y] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<AcikBolum>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    sb.from("bolum").select("id,kod,ad").order("id"),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("dosya").select("id,siparis_id").neq("tip", "montaj_foto").order("id"), sb),
    sb.from("bolum_yuk").select("bolum_id,acik_adim"),
  ]);
  const dosyaSayi = new Map<number, number>();
  for (const d of DS) dosyaSayi.set(d.siparis_id, (dosyaSayi.get(d.siparis_id) ?? 0) + 1);
  const bolumler = (B.data ?? []) as Bolum[];
  const bolumAd: BolumAd = new Map(bolumler.map((b) => [b.id, b]));
  const bugun = bugunTr();
  const icTermin = new Map(ic.map((t) => [t.siparis_id, t.ic_termin]));
  const termin = (x: Is) => icTermin.get(x.siparis_id) ?? null;
  const gec = (x: Is) => { const g = kalanGun(termin(x), bugun); return g !== null && g < 0; };
  const yonetir = ben?.rol === "uretim_mudur" || ben?.rol === "yonetici";
  const gorunum = p.g === "bolum" ? "bolum" : "siparis";
  const alt = <><span className="sayi">{tum.length}</span> sipariş üretimde</>;

  if (gorunum === "bolum") {
    const sirali = [...tum].sort((a, b) => (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999"));
    const dolu = bolumler.map((b) => ({ b, L: sirali.filter((x) => acik.some((a) => a.siparis_id === x.siparis_id && a.bolum_id === b.id)) })).filter((x) => x.L.length).sort((a, b) => b.L.length - a.L.length);
    const bos = bolumler.filter((b) => !dolu.some((d) => d.b.id === b.id));
    const enYogun = dolu[0];
    return (
      <YalnizMasaustu ad="Üretim" yerine={[{ href: "/uretim/bolum", ad: "Usta Ekranı" }, { href: "/oku", ad: "QR Oku" }]}>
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
      </YalnizMasaustu>
    );
  }

  // ── Siparişe Göre: her sipariş tek satır, her bölüm tek sütun.
  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const gruplu = p.grup !== "yok";
  const katSira = new Map([...Map.groupBy(tum, (x) => x.kategori ?? "Diğer")].sort((a, b) => b[1].length - a[1].length).map(([k], i) => [k, i]));
  const L = tum.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (!p.gec || gec(x)) && (!q || `${x.no} ${x.bayi} ${x.il ?? ""}`.toLocaleLowerCase("tr").includes(q)))
    .sort((a, b) => (gruplu ? katSira.get(a.kategori ?? "Diğer")! - katSira.get(b.kategori ?? "Diğer")! : 0) || (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999") || a.siparis_id - b.siparis_id);
  const git = (d: Record<string, string | undefined>) => adres("/uretim", { kat: p.kat, q: p.q, gec: p.gec, grup: p.grup, ac: p.ac, ...d, sayfa: d.sayfa });
  const acikId = +(p.ac ?? 0);
  // Açık satır başka sayfada kalmışsa onun sayfası gösterilir.
  const yer = L.findIndex((x) => x.siparis_id === acikId);
  const sayfa = p.sayfa ? Math.max(1, +p.sayfa || 1) : yer >= 0 ? Math.floor(yer / SAYFA) + 1 : 1;
  const gorunen = L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);
  const acikSiparis = gorunen.find((x) => x.siparis_id === acikId);

  // Bölüm sütunları için: her siparişin her bölümdeki adımları (toplam ve biten). Parça hazırsa bütün adımları bitmiş sayılır.
  const ids = L.map((x) => x.siparis_id);
  const KL = ids.length ? await hepsi<{ id: number; siparis_id: number }>((s) => s.from("kalem").select("id,siparis_id").in("siparis_id", ids).order("id"), sb) : [];
  const kalemSip = new Map(KL.map((k) => [k.id, k.siparis_id]));
  const PR = KL.length ? await hepsi<{ kalem_id: number; durum: string; adim: { bolum_id: number; durum: string }[] | null }>((s) => s.from("parca").select("kalem_id,durum,adim(bolum_id,durum)").in("kalem_id", KL.map((k) => k.id)).order("id"), sb) : [];
  const adimlar = new Map<string, { top: number; biten: number }>();
  for (const pr of PR) {
    const sid = kalemSip.get(pr.kalem_id);
    if (!sid || pr.durum === "iptal") continue;
    const hazirParca = pr.durum !== "bekliyor" && pr.durum !== "uretimde";
    for (const a of pr.adim ?? []) { const k = `${sid}:${a.bolum_id}`, v = adimlar.get(k) ?? { top: 0, biten: 0 }; v.top++; if (hazirParca || a.durum === "bitti") v.biten++; adimlar.set(k, v); }
  }
  const kalemSayisi = new Map<number, number>();
  for (const k of KL) kalemSayisi.set(k.siparis_id, (kalemSayisi.get(k.siparis_id) ?? 0) + 1);
  /** Siparişin bir bölümdeki yeri: bitti, burada (bekleyen adım sayısıyla), sırada ya da rotada yok. */
  const yeri = (sid: number, bid: number): "bitti" | "sirada" | number | null => {
    const v = adimlar.get(`${sid}:${bid}`), burada = acik.find((a) => a.siparis_id === sid && a.bolum_id === bid)?.adim ?? 0;
    if (!v) return burada || null;
    return v.biten >= v.top ? "bitti" : burada || "sirada";
  };
  const yuk = new Map(((Y.data ?? []) as { bolum_id: number; acik_adim: number }[]).map((y) => [y.bolum_id, Number(y.acik_adim)]));
  const yogun = new Set([...yuk].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => id));

  const [kalemler, S, D] = acikSiparis ? await Promise.all([
    uretimKalemleri(sb, acikSiparis.siparis_id),
    sb.from("siparis").select("onay_at").eq("id", acikSiparis.siparis_id).maybeSingle(),
    sb.from("dosya").select("id,tip,yol,surum").eq("siparis_id", acikSiparis.siparis_id).neq("tip", "montaj_foto").order("at", { ascending: false }),
  ]) : [[], null, null];
  const dosyalar = (D?.data ?? []) as { id: number; tip: string; yol: string; surum: number | null }[];
  const imzaR = dosyalar.length ? await sb.storage.from(KOVA).createSignedUrls(dosyalar.map((d) => d.yol), 3600) : { data: [] as { path: string | null; signedUrl: string }[] };
  const imza = new Map((imzaR.data ?? []).filter((z) => z.path && z.signedUrl).map((z) => [z.path as string, z.signedUrl]));

  // Excel: ekrandaki tablonun tamamı (yalnız görünen sayfa değil).
  const xSut: Sut[] = [
    { k: "no", ad: "Sip No", tip: "sip", en: "" }, { k: "ad", ad: "Bayi", en: "" }, { k: "il", ad: "İl", en: "" }, { k: "kalem", ad: "Kalem", tip: "sayi", en: "" },
    ...bolumler.map((b) => ({ k: `b${b.id}`, ad: baslik(b.ad), tip: "sayi", en: "" }) as Sut),
    { k: "ic", ad: "İç Termin", tip: "tarih", en: "" }, { k: "gecikme", ad: "Gecikme Gün", tip: "sayi", en: "" }, { k: "hazir", ad: "Hazır Parça", tip: "sayi", en: "" }, { k: "toplam", ad: "Toplam Parça", tip: "sayi", en: "" },
  ];
  const xSat: Sat[] = L.map((x) => { const g = kalanGun(termin(x), bugun); return { id: String(x.siparis_id), h: { no: x.no, ad: kisaAd(x.bayi), il: baslik(x.il), kalem: kalemSayisi.get(x.siparis_id) ?? 0, ic: termin(x), gecikme: g !== null && g < 0 ? -g : 0, hazir: x.parca_hazir ?? 0, toplam: x.parca_toplam ?? 0,
    ...Object.fromEntries(bolumler.map((b) => { const y = yeri(x.siparis_id, b.id); return [`b${b.id}`, y === "bitti" ? "bitti" : y === "sirada" ? "sırada" : y]; })) } }; });

  const sutunSayi = 8 + bolumler.length;
  const gecSayi = tum.filter(gec).length, sevkBekleyen = tum.reduce((a, x) => a + Math.max(0, (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0)), 0);
  const KOYU = "flex h-8 shrink-0 items-center gap-1.5 rounded-2xl px-2.5 text-sm font-medium whitespace-nowrap text-foreground outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy";
  const HUCRE = "h-8 border-t border-[#ECE9E3] px-2 whitespace-nowrap";
  return (
    <YalnizMasaustu ad="Üretim" yerine={[{ href: "/uretim/bolum", ad: "Usta Ekranı" }, { href: "/oku", ad: "QR Oku" }]}>
      <header className="mb-3"><h1 className="t-sayfa">Üretim</h1><p className="t-yan">Her sipariş tek satır, her bölüm tek sütun: iş nerede, ne bekliyor bir bakışta</p></header>
      <div className="rounded-xl bg-card shadow-kabarik-kucuk">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-t-xl bg-tile px-2.5 py-2 print:hidden">
          <form action="/uretim" role="search" className="relative w-48">
            {p.kat ? <input type="hidden" name="kat" value={p.kat} /> : null}{p.gec ? <input type="hidden" name="gec" value="1" /> : null}{p.grup ? <input type="hidden" name="grup" value={p.grup} /> : null}
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Sipariş ara" placeholder="Bayi, No ya da İl" className="h-8 w-full rounded-2xl bg-card shadow-gomuk pr-3 pl-9 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
          </form>
          <nav aria-label="Görünüm" className="flex rounded-2xl bg-card p-0.5 shadow-gomuk">
            {([["Siparişe Göre", "/uretim"], ["Bölüme Göre", "/uretim?g=bolum"], ["Usta Ekranı", "/uretim/bolum"]] as const).map(([ad, href], i) => <Link key={href} href={href} aria-current={i === 0 ? "page" : undefined} className={cn("flex h-7 items-center rounded-[14px] px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", i === 0 ? "bg-navy text-white" : "text-muted-foreground hover:text-foreground")}>{ad}</Link>)}
          </nav>
          <details name="arac" className="group relative">
            <summary className={cn(KOYU, "cursor-pointer list-none [&::-webkit-details-marker]:hidden", p.kat && "bg-navy-soft")}><Fuel className="size-4 text-navy" aria-hidden />{p.kat ?? "Tüm Müşteriler"}<ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden /></summary>
            <div className="absolute top-10 left-0 z-30 grid w-60 gap-0.5 rounded-2xl bg-card p-1.5 shadow-kabarik">
              <AcilirSecenek href={git({ kat: undefined, ac: undefined })} secili={!p.kat}>Tümü · {tum.length}</AcilirSecenek>
              {kategoriler.map((k) => <AcilirSecenek key={k} href={git({ kat: k, ac: undefined })} secili={p.kat === k}>{k} · {tum.filter((x) => (x.kategori ?? "Diğer") === k).length}</AcilirSecenek>)}
            </div>
          </details>
          <Link href={git({ gec: p.gec ? undefined : "1", ac: undefined })} role="button" aria-pressed={!!p.gec} className={cn(KOYU, p.gec && "bg-navy-soft")}><TriangleAlert className="size-4 text-navy" aria-hidden />Yalnız Geciken</Link>
          <Link href={git({ grup: gruplu ? "yok" : undefined, ac: undefined })} role="button" aria-pressed={gruplu} className={cn(KOYU, gruplu && "bg-navy-soft")}><List className="size-4 text-navy" aria-hidden />Müşteriye Göre</Link>
          <span className="ml-auto flex items-center gap-1">
            <ExcelDugme koyu ad="Üretim Siparişe Göre" sutunlar={xSut} satirlar={xSat} />
            <YazdirDugme koyu />
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-border px-3.5 py-2 t-kucuk">
          <span><b className="sayi mr-1 text-sm font-medium text-foreground">{tum.length}</b>sipariş üretimde</span>
          <span><b className={cn("sayi mr-1 text-sm font-medium", gecSayi ? "text-late" : "text-foreground")}>{gecSayi}</b>iç termini geçti</span>
          <span><b className="sayi mr-1 text-sm font-medium text-done">{sevkBekleyen}</b>parça hazır, sevk bekliyor</span>
          {L.length !== tum.length ? <span><b className="sayi mr-1 text-sm font-medium text-foreground">{L.length}</b>gösteriliyor</span> : null}
          <span aria-hidden className="ml-auto flex flex-wrap items-center gap-x-4 gap-y-1 print:hidden">
            <span className="inline-flex items-center gap-1.5"><Nokta y="bitti" />bölüm bitti</span><span className="inline-flex items-center gap-2"><Nokta y={4} />iş burada, sayı bekleyen adım</span>
            <span className="inline-flex items-center gap-2"><Nokta y={4} gec />burada ve gecikmiş</span><span className="inline-flex items-center gap-1.5"><Nokta y="sirada" />sırada</span>
          </span>
        </div>
        <div className="overflow-x-auto rounded-b-xl">
          <table aria-label="Üretimdeki siparişler" className="w-full min-w-[1100px] table-fixed border-collapse text-xs">
            <colgroup><col className="w-[30px]" /><col className="w-[92px]" /><col /><col className="w-[58px]" />{bolumler.map((b) => <col key={b.id} className="w-[31px]" />)}<col className="w-[76px]" /><col className="w-[108px]" /><col className="w-[122px]" /><col className="w-[40px]" /></colgroup>
            <thead>
              <tr className="bg-tile text-left align-bottom text-muted-foreground [&>th]:pt-3 [&>th]:pb-2 [&>th]:font-medium">
                <th scope="col" className="h-[132px]"><span className="sr-only">Kalemleri Aç</span></th><th scope="col" className="px-2">Sip No</th><th scope="col" className="px-2">Bayi</th><th scope="col" className="px-2 text-right">Kalem</th>
                {bolumler.map((b, i) => (
                  <th key={b.id} scope="col" className={cn("px-0 text-center", i === 0 && "border-l border-[#E5E2DB]")} title={`${baslik(b.ad)}: ${yuk.get(b.id) ?? 0} açık adım`}>
                    <Link href={`/uretim/bolum/${b.id}`} className="inline-flex flex-col items-center gap-1 outline-none focus-visible:ring-2 focus-visible:ring-navy">
                      <span className="rotate-180 font-medium whitespace-nowrap text-muted-foreground [writing-mode:vertical-rl]">{kisaBolum(b.ad)}</span>
                      <b className={cn("sayi grid h-5 w-[26px] place-items-center rounded-md font-medium", yogun.has(b.id) ? "bg-navy text-white" : "bg-navy-soft text-foreground")}>{b.kod}</b>
                      <span className={cn("sayi font-normal", yogun.has(b.id) ? "font-medium text-foreground" : "text-muted-foreground")}>{yuk.get(b.id) ?? 0}</span>
                    </Link>
                  </th>
                ))}
                <th scope="col" className="border-l border-[#E5E2DB] px-2">İç Termin</th><th scope="col" className="px-2">Durum</th><th scope="col" className="px-2">Hazır Parça</th><th scope="col"><span className="sr-only">İş Kartı</span></th>
              </tr>
            </thead>
            <tbody>
              {gorunen.map((x, n) => {
                const ac = x.siparis_id === acikId, t = termin(x), g = kalanGun(t, bugun), gecik = g !== null && g < 0;
                const hazir = x.parca_hazir ?? 0, top = x.parca_toplam ?? 0, oran = top ? hazir / top : 0;
                const kat = x.kategori ?? "Diğer", grupBasi = gruplu && (n === 0 || (gorunen[n - 1].kategori ?? "Diğer") !== kat);
                const ayni = L.filter((y) => (y.kategori ?? "Diğer") === kat), href = git({ ac: ac ? undefined : String(x.siparis_id) });
                const zemin = ac ? "bg-[#F3F0EA]" : n % 2 ? "bg-[#FAF9F6]" : "";
                return (
                  <Fragment key={x.siparis_id}>
                    {grupBasi ? <tr><th scope="rowgroup" colSpan={sutunSayi} className="h-[30px] border-t border-border px-3 text-left font-semibold text-foreground">{kat}<span className="ml-2 font-normal tracking-normal text-muted-foreground"><span className="sayi">{ayni.length}</span> sipariş{ayni.some(gec) ? <> · <span className="sayi">{ayni.filter(gec).length}</span> gecikti</> : null}</span></th></tr> : null}
                    <tr id={`s${x.siparis_id}`} className={cn("scroll-mt-28", zemin)}>
                      <td className={cn(HUCRE, "px-0 text-center")}><Link href={href} scroll={false} aria-expanded={ac} aria-label={`${kisaAd(x.bayi)} ${x.no}, kalemleri ${ac ? "kapat" : "aç"}`} className="inline-grid size-7 place-items-center rounded-lg text-navy outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy">{ac ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}</Link></td>
                      <td className={cn(HUCRE, "sayi font-medium text-primary")}><Link href={href} scroll={false} tabIndex={-1} aria-hidden><SipNo no={x.no} /></Link></td>
                      <td className={cn(HUCRE, "truncate")} title={baslik(x.bayi)}><span className="flex min-w-0 items-center gap-2"><KatIkon kat={x.kategori} kucuk /><b className="truncate font-semibold">{kisaAd(x.bayi)}</b>{x.il ? <span className="shrink-0 text-muted-foreground">{baslik(x.il)}</span> : null}{dosyaSayi.get(x.siparis_id) ? <span className="ml-auto flex shrink-0 items-center gap-0.5 text-navy" title={`${dosyaSayi.get(x.siparis_id)} dosya`}><Paperclip className="size-3.5" aria-hidden /><span className="sayi">{dosyaSayi.get(x.siparis_id)}</span><span className="sr-only"> dosya</span></span> : null}</span></td>
                      <td className={cn(HUCRE, "sayi text-right")}>{kalemSayisi.get(x.siparis_id) ?? 0}</td>
                      {bolumler.map((b, i) => <td key={b.id} className={cn(HUCRE, "px-0 text-center", i === 0 && "border-l border-l-[#E5E2DB]", yogun.has(b.id) && "bg-navy/[0.07]")}><Nokta y={yeri(x.siparis_id, b.id)} gec={gecik} ad={baslik(b.ad)} /></td>)}
                      <td className={cn(HUCRE, "sayi border-l border-l-[#E5E2DB]", gecik && "text-late")}>{tarih(t) ?? "—"}</td>
                      <td className={HUCRE}><span className={cn("inline-flex h-5 items-center rounded-[5px] px-1.5 font-medium", g === null ? "bg-tile text-muted-foreground" : gecik ? "bg-late-soft text-late" : g <= 3 ? "bg-[#FFE9E0] text-[#B93A0C]" : "bg-done-soft text-[#14633A]")}>{g === null ? "termin yok" : gecik ? `${-g} gün gecikti` : g === 0 ? "bugün" : g <= 3 ? `${g} gün kaldı` : "zamanında"}</span></td>
                      <td className={HUCRE}><span className="relative block h-5 overflow-hidden rounded-[3px] bg-[#ECEAE4]"><i aria-hidden className={cn("absolute inset-y-0 left-0 block", oran >= 0.66 ? "bg-[#BFDCCB]" : "bg-[#C9CFD6]")} style={{ width: `${oran * 100}%` }} /><b className="sayi relative block px-1.5 leading-5 font-medium">{hazir} / {top}</b></span></td>
                      <td className={cn(HUCRE, "px-0 text-center")}><Link href={`/uretim/is/${x.siparis_id}`} aria-label={`${x.no} iş kartı`} title="İş Kartı" className="inline-grid size-[22px] place-items-center rounded-md bg-navy-soft text-navy outline-none hover:bg-navy hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy"><FileText className="size-3.5" aria-hidden /></Link></td>
                    </tr>
                    {ac ? (
                      <>
                        <tr className="bg-[#FAF9F6]"><td colSpan={sutunSayi} className="border-t border-[#ECE9E3] px-3 py-2">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <span className="t-kucuk">{S?.data?.onay_at ? <>Onay <span className="sayi">{tarih(String(S.data.onay_at).slice(0, 10))}</span> · </> : null}İç termin <span className="sayi">{tarih(t) ?? "yok"}</span> · Müşteri termini <span className="sayi">{tarih(x.termin) ?? "yok"}</span> · <span className="sayi">{kalemler.length}</span> kalem · <span className="sayi">{kalemler.filter((k) => k.su < 0).length}</span> hazır</span>
                            <span className="flex items-center gap-1 t-kucuk font-medium"><Paperclip className="size-3.5 text-navy" aria-hidden />Dosyalar</span>
                            {dosyalar.map((d) => (
                              <a key={d.id} href={imza.get(d.yol) ?? undefined} target="_blank" rel="noopener noreferrer" aria-disabled={!imza.get(d.yol)} title={`${DOSYA_TIP[d.tip] ?? d.tip}${d.surum ? ` · sürüm ${d.surum}` : ""}`}
                                className="flex h-7 max-w-64 items-center gap-1.5 rounded-lg bg-card px-2 font-medium text-[#2A2A26] shadow-[inset_0_0_0_1px_#D8D4CC] outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy aria-disabled:pointer-events-none aria-disabled:opacity-60">
                                <FileText className="size-3.5 shrink-0 text-navy" aria-hidden /><span className="truncate">{dosyaAdi(d.yol)}</span><span className="shrink-0 font-normal text-muted-foreground">{DOSYA_TIP[d.tip] ?? d.tip}</span>
                              </a>
                            ))}
                            {!dosyalar.length ? <span className="t-kucuk">Bu siparişe dosya eklenmemiş. Çizim ve iş kağıdını Satış, sipariş sayfasından ekler.</span> : null}
                          </div>
                        </td></tr>
                        {kalemler.map((k) => {
                          const su = k.su >= 0 ? k.rota[k.su] : null;
                          return (
                            <tr key={k.id} className="bg-[#FAF9F6]">
                              <td className="border-t border-[#ECE9E3]" />
                              <td className="sayi truncate border-t border-[#ECE9E3] px-2 text-primary" title={k.kod}>{k.kod}</td>
                              <td className="truncate border-t border-[#ECE9E3] px-2" title={k.ad}>{k.ad}</td>
                              <td className="sayi border-t border-[#ECE9E3] px-2 text-right whitespace-nowrap" title={`${yaz(k.miktar, MIKTAR)} ${k.birim}`}>{yaz(k.miktar, MIKTAR)}</td>
                              {bolumler.map((b, i) => { const ri = k.rota.findIndex((r) => r.bolum === b.id && r.biten < r.hedef), r = ri >= 0 ? k.rota[ri] : k.rota.find((z) => z.bolum === b.id); return <td key={b.id} className={cn("border-t border-[#ECE9E3] px-0 text-center", i === 0 && "border-l border-l-[#E5E2DB]", yogun.has(b.id) && "bg-navy/[0.07]")}><Nokta y={!r ? null : r.biten >= r.hedef ? "bitti" : ri === k.su ? 0 : "sirada"} ad={baslik(b.ad)} /></td>; })}
                              <td className="sayi border-t border-l border-[#ECE9E3] border-l-[#E5E2DB] px-2 whitespace-nowrap">{su ? <>{yaz(su.biten, MIKTAR)} / {yaz(su.hedef, MIKTAR)}</> : <span className="font-sans font-medium text-done">hazır</span>}</td>
                              <td colSpan={3} className="border-t border-[#ECE9E3] px-2 py-1"><span className="flex items-center justify-end gap-1.5 [&_button]:h-7 [&_button]:text-xs"><KalemIslem k={k} bolum={bolumAd} no={x.no} yonetir={yonetir} /></span></td>
                            </tr>
                          );
                        })}
                        {!kalemler.length ? <tr className="bg-[#FAF9F6]"><td colSpan={sutunSayi} className="border-t border-[#ECE9E3] px-3 py-3 t-kucuk">Bu siparişte üretim kalemi yok. Hizmet ve hazır ürünler üretime girmez.</td></tr> : null}
                      </>
                    ) : null}
                  </Fragment>
                );
              })}
              {!gorunen.length ? <tr><td colSpan={sutunSayi} className="px-5 py-12 text-center t-yan">{q || p.kat || p.gec ? "Bu süzgece uyan sipariş yok." : "Üretimde iş yok. Satış bir siparişi onayladığında burada görünür."}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
      <div className="print:hidden"><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n), ac: undefined })} /></div>
    </YalnizMasaustu>
  );
}

/** Bölüm adının dik başlığa sığan kısa hali: "Metal Kesim Merkezi" → "Metal Kesim". */
const kisaBolum = (ad: string) => baslik(ad).replace(/ (Merkezi|Tezgahları|Hattı)$/, "").replace(/ ve Paketleme$/, "");
/** Bölüm hücresindeki işaret: yeşil tik bitti, sayı iş burada (gecikmişse kırmızı), boş halka sırada. Sayı 0 ise yalnız nokta. */
function Nokta({ y, gec, ad }: { y: "bitti" | "sirada" | number | null; gec?: boolean; ad?: string }) {
  const on = ad ? `${ad}: ` : "";
  if (y === null) return null;
  if (y === "bitti") return <span className="inline-grid size-[18px] place-items-center rounded-full bg-done align-middle text-white"><Check className="size-[11px]" strokeWidth={3.2} aria-hidden /><span className="sr-only">{on}bitti</span></span>;
  if (y === "sirada") return <span className="inline-block size-[18px] rounded-full align-middle shadow-[inset_0_0_0_1.5px_#B4C0CE]"><span className="sr-only">{on}sırada</span></span>;
  return <span className={cn("sayi hale inline-grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 align-middle text-xs leading-none font-medium text-white", gec ? "bg-late" : "bg-navy")} style={{ "--hale-renk": gec ? "#B42318" : "#3B4856" } as React.CSSProperties}>{y || ""}<span className="sr-only">{on}{y ? `${y} adım burada` : "burada"}{gec ? ", gecikmiş" : ""}</span></span>;
}

export default function Uretim({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

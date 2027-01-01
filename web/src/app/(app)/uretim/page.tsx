// Üretim ana ekranı. Siparişe Göre: sipariş kartları, kart yerinde açılır ve kalemler oradan ilerletilir.
// Atölye (varsayılan): her sipariş tek satır, rota noktaları ve tek ok. Bölüme Göre: her bölümün altında o an iş yapılabilen siparişler.
import { ModulIzi } from "@/components/modul-izi";
import { Fragment, Suspense } from "react";
import Link from "next/link";
import { Check, FileText, QrCode, Search, TriangleAlert } from "lucide-react";
import { BolumBitir, KalemMini, TvDugme, TvModu } from "@/components/atolye";
import { YalnizMasaustu } from "@/components/masaustu";
import { UretimTelefon, UretimTelefonBolum, type TSatir } from "./telefon";
import { Sayfalama } from "@/components/parca";
import { UretimBasi } from "@/components/uretim-basi";
import type { BolumAd } from "@/components/uretim-kalem";
import { adres } from "@/lib/liste";
import { MIKTAR, kutu, yaz } from "@/lib/para";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, type Is } from "@/lib/satis";
import { KOVA } from "@/lib/supabase/config";
import { dosyaAdi } from "@/lib/uretim";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { uretimKalemleri } from "@/lib/uretim";
import { SipNo } from "@/components/tablo";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; q?: string; gec?: string; sira?: string; ac?: string; sayfa?: string; tv?: string }>;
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
      <YalnizMasaustu ad="Üretim" yerine={[]} telefon={<UretimTelefonBolum dolu={dolu} bos={bos} tumSayi={tum.length} gecSayi={tum.filter(gec).length} termin={termin} gec={gec} />}>
        <UretimBasi secili="bolum" alt={<>{alt}{enYogun ? <> · en yoğun <b className="font-medium text-foreground">{baslik(enYogun.b.ad)}</b>, <span className="sayi">{enYogun.L.length}</span> sipariş bekliyor</> : null}</>} />
        <div className="grid grid-cols-1 gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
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
                          {g !== null ? <span className={cn("block t-kucuk", g < 0 ? "text-late" : g <= 3 ? "text-warn" : "")}>{g < 0 ? `${-g} gün gecikti` : g === 0 ? "termin bugün" : `${g} gün kaldı`}</span> : null}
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

  // ── Atölye: her sipariş tek satır; rota noktaları, şu anki bölüm, iç termin ve tek ok.
  const tv = p.tv === "1";
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  // Ekran kategoriye göre açılır; kategori içinde iç termini yakın olan üstte.
  const sira: "kategori" | "termin" | "gelis" = p.sira === "gelis" ? "gelis" : p.sira === "termin" ? "termin" : "kategori";
  const gelis = sira === "gelis", katAd = (x: Is) => x.kategori ?? "Diğer";
  const terminSira = (a: Is, b: Is) => (termin(a) ?? "9999").localeCompare(termin(b) ?? "9999") || a.siparis_id - b.siparis_id;
  const L = tum.filter((x) => (!p.gec || gec(x)) && (!q || `${x.no} ${x.bayi} ${x.il ?? ""}`.toLocaleLowerCase("tr").includes(q)))
    .sort((a, b) => gelis ? a.siparis_id - b.siparis_id : sira === "kategori" ? katAd(a).localeCompare(katAd(b), "tr") || terminSira(a, b) : terminSira(a, b));
  const katSayi = new Map<string, number>();
  for (const x of L) katSayi.set(katAd(x), (katSayi.get(katAd(x)) ?? 0) + 1);
  const git = (d: Record<string, string | undefined>) => adres("/uretim", { q: p.q, gec: p.gec, sira: p.sira, ac: p.ac, tv: p.tv, ...d, sayfa: d.sayfa });
  const acikId = +(p.ac ?? 0);
  const boy = tv ? 14 : SAYFA;
  const yer = L.findIndex((x) => x.siparis_id === acikId);
  const sayfa = p.sayfa ? Math.max(1, +p.sayfa || 1) : yer >= 0 ? Math.floor(yer / boy) + 1 : 1;
  const gorunen = L.slice((sayfa - 1) * boy, sayfa * boy);
  const acikSiparis = tv ? undefined : gorunen.find((x) => x.siparis_id === acikId);

  // Her siparişin rotası: hangi bölümlerden geçiyor, hangisi bitti, şu an nerede.
  const ids = gorunen.map((x) => x.siparis_id);
  const KL = ids.length ? await hepsi<{ id: number; siparis_id: number }>((s) => s.from("kalem").select("id,siparis_id").in("siparis_id", ids).order("id"), sb) : [];
  const kalemSip = new Map(KL.map((k) => [k.id, k.siparis_id]));
  const PR = KL.length ? await hepsi<{ kalem_id: number; durum: string; adim: { bolum_id: number; sira: number; durum: string }[] | null }>((s) => s.from("parca").select("kalem_id,durum,adim(bolum_id,sira,durum)").is("iptal_at", null).in("kalem_id", KL.map((k) => k.id)).order("id"), sb) : [];
  const rota = new Map<number, Map<number, { top: number; biten: number; sira: number }>>();
  for (const pr of PR) {
    const sid = kalemSip.get(pr.kalem_id);
    if (!sid || pr.durum === "iptal") continue;
    const hazirParca = pr.durum !== "bekliyor" && pr.durum !== "uretimde";
    const R = rota.get(sid) ?? new Map();
    for (const a of pr.adim ?? []) { const v = R.get(a.bolum_id) ?? { top: 0, biten: 0, sira: a.sira }; v.top++; v.sira = Math.min(v.sira, a.sira); if (hazirParca || a.durum === "bitti") v.biten++; R.set(a.bolum_id, v); }
    rota.set(sid, R);
  }
  const kalemSayisi = new Map<number, number>();
  for (const k of KL) kalemSayisi.set(k.siparis_id, (kalemSayisi.get(k.siparis_id) ?? 0) + 1);
  const satirRota = (sid: number) => {
    const R = [...(rota.get(sid) ?? new Map()).entries()].sort((a, b) => a[1].sira - b[1].sira || a[0] - b[0]);
    const burada = acik.filter((a) => a.siparis_id === sid).sort((a, b) => b.adim - a.adim);
    const su = burada[0]?.bolum_id ?? null;
    return { R: R.map(([bid, v]) => ({ bid, durum: v.biten >= v.top ? "bitti" as const : burada.some((a) => a.bolum_id === bid) ? "burada" as const : "sirada" as const })), su, suAdim: burada[0]?.adim ?? 0 };
  };
  const yuk = ((Y.data ?? []) as { bolum_id: number; acik_adim: number }[]).map((y) => ({ b: bolumAd.get(y.bolum_id), n: Number(y.acik_adim) })).filter((y) => y.b && y.n > 0).sort((a, b) => b.n - a.n);
  const enCok = Math.max(1, ...yuk.map((y) => y.n));
  const bugunPlus30 = new Date(Date.parse(bugun + "T00:00:00Z") + 30 * 864e5).toISOString().slice(0, 10);
  const MK = ((await sb.from("makine").select("id,ad,model,durum,periyodik_sonraki").or(`durum.neq.calisiyor,periyodik_sonraki.lte.${bugunPlus30}`).order("id")).data ?? []) as { id: number; ad: string; model: string | null; durum: string; periyodik_sonraki: string | null }[];
  const { count: makineSay } = await sb.from("makine").select("id", { count: "exact", head: true }).eq("tur", "uretim").eq("durum", "calisiyor");

  const [kalemler, D, O] = acikSiparis ? await Promise.all([
    uretimKalemleri(sb, acikSiparis.siparis_id),
    sb.from("dosya").select("id,tip,yol,surum").eq("siparis_id", acikSiparis.siparis_id).eq("tip", "cizim").order("at", { ascending: false }),
    sb.from("olay").select("at,tip,kisi(ad)").eq("siparis_id", acikSiparis.siparis_id).order("at", { ascending: false }).limit(1),
  ]) : [[], null, null];
  const cizimler = (D?.data ?? []) as { id: number; tip: string; yol: string; surum: number | null }[];
  const imzaR = cizimler.length ? await sb.storage.from(KOVA).createSignedUrls(cizimler.map((d) => d.yol), 3600) : { data: [] as { path: string | null; signedUrl: string }[] };
  const imza = new Map((imzaR.data ?? []).filter((z) => z.path && z.signedUrl).map((z) => [z.path as string, z.signedUrl]));
  const sonOlay = ((O?.data ?? []) as unknown as { at: string; tip: string; kisi: { ad: string } | null }[])[0];

  const gecSayi = tum.filter(gec).length;
  // Telefon görünümü: plana göre hazır olacağı gün ve son iş bildirimi (yalnız bilinen; bilinmeyen gösterilmez).
  const [HG, SH] = ids.length ? await Promise.all([
    sb.from("siparis").select("id,hazir_gun").in("id", ids).not("hazir_gun", "is", null),
    sb.from("olay").select("siparis_id,at,kisi(ad)").eq("tip", "miktar").in("siparis_id", ids).order("at", { ascending: false }).limit(400),
  ]) : [null, null];
  const hazirGun = new Map(((HG?.data ?? []) as { id: number; hazir_gun: string }[]).map((h) => [h.id, h.hazir_gun]));
  const sonIs = new Map<number, { at: string; kim: string | null }>();
  for (const o of (SH?.data ?? []) as unknown as { siparis_id: number; at: string; kisi: { ad: string } | null }[]) if (!sonIs.has(o.siparis_id)) sonIs.set(o.siparis_id, { at: o.at, kim: o.kisi?.ad ?? null });
  const telSatir: TSatir[] = gorunen.map((x) => ({ x, termin: termin(x), kalan: kalanGun(termin(x), bugun), ...satirRota(x.siparis_id), hazirGun: hazirGun.get(x.siparis_id) ?? null, son: sonIs.get(x.siparis_id) ?? null }));
  const haftaSayi = tum.filter((x) => { const g = kalanGun(termin(x), bugun); return g !== null && g >= 0 && g < 7; }).length;
  const SEKME = "anahtar-oge";
  return (
    <YalnizMasaustu ad="Üretim" yerine={[]} telefon={<UretimTelefon satirlar={telSatir} tumSayi={tum.length} gecSayi={gecSayi} haftaSayi={haftaSayi} bolumAd={bolumAd} acikId={acikSiparis ? acikId : 0} kalemler={kalemler} q={p.q ?? ""} gecSecili={!!p.gec} sira={sira} git={git} sayfa={sayfa} toplam={L.length} boy={boy} bugun={bugun} ilerletir={yonetir} />}>
      <TvModu acik={tv} />
      <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><ModulIzi /><h1 className="t-sayfa">Atölyede Şu An</h1>
          <p className="t-yan"><span className="sayi">{tum.length}</span> iş üretimde · <span className={cn("sayi", gecSayi && "text-late")}>{gecSayi}</span> iç termini geçti{MK.some((m) => m.durum !== "calisiyor") ? <> · <span className="sayi">{MK.filter((m) => m.durum !== "calisiyor").length}</span> makine çalışmıyor</> : null}</p></div>
        <div className="flex items-center gap-2 print:hidden" data-tv-gizle>
          <form action="/uretim" role="search" className="relative w-full sm:w-64">
            {p.sira ? <input type="hidden" name="sira" value={p.sira} /> : null}{p.gec ? <input type="hidden" name="gec" value="1" /> : null}
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Sipariş ara" placeholder="SIP, bayi ya da il" className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
          </form>
          <Link href="/oku" title="QR Oku" aria-label="QR Oku" className="grid size-9 place-items-center rounded-md border border-input bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy"><QrCode className="size-4" aria-hidden /></Link>
        </div>
        <TvDugme acik={tv} href={git({ tv: tv ? undefined : "1", ac: undefined })} />
      </header>
      <div className={cn("grid gap-4", !tv && "xl:grid-cols-[1fr_280px]")}>
        <section aria-label="Üretimdeki siparişler" className="min-w-0 overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          <nav aria-label="Sıralama" data-tv-gizle className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5"><div className="anahtar">
            <Link href={git({ sira: undefined, sayfa: undefined })} aria-current={sira === "kategori" ? "page" : undefined} className={SEKME}>Kategoriye Göre</Link>
            <Link href={git({ sira: "termin", sayfa: undefined })} aria-current={sira === "termin" ? "page" : undefined} className={SEKME}>Termine Göre</Link>
            <Link href={git({ sira: "gelis", sayfa: undefined })} aria-current={gelis ? "page" : undefined} className={SEKME}>Geliş Sırasına Göre</Link>
            <Link href="/uretim?g=bolum" className={SEKME}>Bölüme Göre</Link></div>
            <Link href={git({ gec: p.gec ? undefined : "1", sayfa: undefined })} aria-pressed={!!p.gec} className={cn("dugme ml-auto inline-flex items-center gap-1.5 px-3 outline-none focus-visible:ring-2 focus-visible:ring-navy", p.gec ? "bg-late-soft text-late" : "text-muted-foreground hover:bg-tile")}><TriangleAlert className="size-3.5" aria-hidden />Yalnız Geciken</Link>
          </nav>
          <ul>
            {gorunen.map((x, sn) => {
              const katBasi = sira === "kategori" && (sn === 0 || katAd(gorunen[sn - 1]) !== katAd(x));
              const ac = x.siparis_id === acikId && !tv, t = termin(x), g = kalanGun(t, bugun), gecik = g !== null && g < 0;
              const { R, su, suAdim } = satirRota(x.siparis_id);
              const suB = su !== null ? bolumAd.get(su) : null;
              const suI = R.findIndex((r) => r.bid === su), sonraki = suI >= 0 && R[suI + 1] ? bolumAd.get(R[suI + 1].bid) : null;
              const href = git({ ac: ac ? undefined : String(x.siparis_id) });
              return (
                <li key={x.siparis_id} id={`s${x.siparis_id}`} className={cn("scroll-mt-28 border-b border-border last:border-b-0", ac && "bg-tile")}>
                  {katBasi ? <p className="flex items-center gap-2 border-b border-border bg-navy-soft px-4 py-1.5 text-xs font-semibold text-navy"><i aria-hidden className="size-2.5 rounded-full" style={{ background: katHex(x.kategori) }} />{katAd(x)}<span className="sayi font-medium opacity-70">{katSayi.get(katAd(x))} iş</span></p> : null}
                  <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 py-3 pr-4 pl-5 md:flex-nowrap">
                    <i aria-hidden className="absolute inset-y-2.5 left-0 w-[3px] rounded-r" style={{ background: katHex(x.kategori) }} />
                    <Link href={href} scroll={false} aria-expanded={ac} className="w-full min-w-0 outline-none md:w-[300px] md:shrink-0 focus-visible:ring-2 focus-visible:ring-navy">
                      <span className="flex items-baseline gap-2"><span className="sayi font-semibold text-primary"><SipNo no={x.no} /></span><b className="truncate font-semibold">{kisaAd(x.bayi)}</b></span>
                      <span className="block truncate t-kucuk">{baslik(x.il)}{x.kategori ? ` · ${x.kategori}` : ""} · <span className="sayi">{kalemSayisi.get(x.siparis_id) ?? 0}</span> kalem</span>
                    </Link>
                    <ol aria-label="Rota" className="hidden min-w-0 flex-1 items-center md:flex">
                      {R.map((r, i) => { const b = bolumAd.get(r.bid); return (
                        <li key={r.bid} className="flex min-w-0 items-center">
                          {i ? <i aria-hidden className={cn("h-0.5 w-3 lg:w-7", R[i - 1].durum === "bitti" ? "bg-done" : "bg-border")} /> : null}
                          <span title={baslik(b?.ad ?? "")} className={cn("sayi grid size-[30px] shrink-0 place-items-center rounded-full text-xs font-medium",
                            r.durum === "bitti" ? "bg-done text-white" : r.bid === su ? "bg-navy text-white shadow-[0_0_0_4px_var(--navy-soft)]" : r.durum === "burada" ? "bg-navy-soft text-navy" : "border border-dashed border-input text-muted-foreground")}>
                            {r.durum === "bitti" ? <Check className="size-3.5" strokeWidth={2.6} aria-hidden /> : b?.kod}
                            <span className="sr-only"> {baslik(b?.ad ?? "")}: {r.durum === "bitti" ? "bitti" : r.durum === "burada" ? "iş burada" : "sırada"}</span>
                          </span>
                        </li>); })}
                    </ol>
                    <span className="min-w-0 flex-1 leading-tight md:w-[190px] md:flex-none md:shrink-0">
                      {suB ? <><b className="block truncate font-medium">{baslik(suB.ad)}</b><span className="t-kucuk"><span className="sayi">{suAdim}</span> adım bekliyor</span></> : <span className="font-medium text-done">Hazır, sevk bekliyor</span>}
                    </span>
                    <span className="w-[86px] shrink-0">
                      <span className={cn("sayi rozet", g === null ? "text-muted-foreground" : gecik ? "bg-late-soft text-late" : g <= 2 ? "bg-warn-soft text-warn" : "bg-done-soft text-done")}>{g === null ? "termin yok" : gecik ? `${-g} gün geçti` : g === 0 ? "bugün" : `${g} gün`}</span>
                    </span>
                    {su !== null && suB ? <BolumBitir sid={x.siparis_id} no={x.no} bolum={su} bolumAd={baslik(suB.ad)} kalem={suAdim} sonraki={sonraki ? baslik(sonraki.ad) : null} acil={gecik || (g !== null && g <= 1)} /> : <span className="size-[34px] shrink-0" />}
                  </div>
                  {ac ? (
                    <div className="grid grid-cols-1 gap-5 overflow-x-auto border-t border-border px-5 pt-2 pb-4 lg:grid-cols-[1.6fr_1fr]">
                      <table className="liste w-full text-sm">
                        <thead><tr className="text-left t-kucuk [&>th]:py-2 [&>th]:font-medium"><th>Kalem</th><th className="text-right">Adet</th><th className="pl-4">Şu An Nerede</th><th className="pl-4">Bu Bölümde Biten</th><th className="text-right">İlerlet</th></tr></thead>
                        <tbody>
                          {kalemler.map((k) => {
                            const s2 = k.su >= 0 ? k.rota[k.su] : null, yap = k.rota.find((r) => r.yap > 0n), sb2 = s2 ? bolumAd.get(s2.bolum) : null;
                            return (
                              <tr key={k.id} className="border-t border-border">
                                <td className="py-2 pr-2"><b className="font-medium">{k.ad}</b> <span className="sayi t-kucuk">{k.kod}</span></td>
                                <td className="sayi text-right">{yaz(k.miktar, MIKTAR)}</td>
                                <td className="pl-4">{sb2 ? <span className="rozet bg-navy-soft text-foreground">{baslik(sb2.ad)}</span> : <span className="rozet bg-done-soft text-done">Hazır</span>}</td>
                                <td className="sayi pl-4 whitespace-nowrap">{s2 ? <span className="flex items-center gap-2"><span aria-hidden className="block h-[7px] w-16 shrink-0 overflow-hidden rounded-full bg-(--cubuk)"><span className="block h-full bg-done" style={{ width: `${s2.hedef > 0n ? Number((s2.biten * 100n) / s2.hedef) : 0}%` }} /></span>{yaz(s2.biten, MIKTAR)} / {yaz(s2.hedef, MIKTAR)}</span> : <span className="text-muted-foreground">Tamamı bitti</span>}</td>
                                <td className="py-1.5 pl-3 text-right">{yap ? <KalemMini ad={k.ad} adimlar={yap.adimlar} kalan={kutu(yap.yap, MIKTAR)} bolumAd={baslik(bolumAd.get(yap.bolum)?.ad ?? "")} /> : null}</td>
                              </tr>
                            );
                          })}
                          {!kalemler.length ? <tr><td colSpan={5} className="py-3 t-kucuk">Bu siparişte üretim kalemi yok.</td></tr> : null}
                        </tbody>
                        {kalemler.length ? <caption className="caption-bottom pt-2 text-left t-kucuk">Her satır bir kalem: şu an hangi bölümde olduğunu ve o bölümde kaçının bittiğini gösterir. Yanlış bastıysan İş Kartı&apos;ndan geri alınır.</caption> : null}
                      </table>
                      <div className="grid grid-cols-1 content-start gap-2 text-sm">
                        <span className="t-kucuk">Üretim Çizimi</span>
                        <div className="flex flex-wrap gap-2">
                          {cizimler.slice(0, 2).map((d, i) => (
                            <a key={d.id} href={imza.get(d.yol) ?? undefined} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 max-w-full items-center gap-1.5 border border-input bg-card px-2.5 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy">
                              <FileText className="size-4 shrink-0 text-navy" aria-hidden /><span className="truncate">{dosyaAdi(d.yol)}</span>{d.surum ? <span className="sayi t-kucuk">rev {d.surum}</span> : null}{i ? <span className="t-kucuk">eski</span> : null}
                            </a>
                          ))}
                          {!cizimler.length ? <span className="t-kucuk">Çizim eklenmemiş; Satış sipariş sayfasından ekler.</span> : null}
                        </div>
                        {sonOlay ? <><span className="mt-2 t-kucuk">Son Hareket</span><span>{OLAY_AD[sonOlay.tip] ?? "İşlem"}{sonOlay.kisi?.ad ? <> · {baslik(sonOlay.kisi.ad)}</> : null} · <span className="sayi">{saatYaz(sonOlay.at)}</span></span></> : null}
                        <span className="mt-2 flex gap-3 t-kucuk"><Link href={`/uretim/is/${x.siparis_id}`} className="underline-offset-4 hover:underline">İş Kartı</Link>{yonetir ? <span>Geri alma ve elle ilerletme İş Kartı&apos;nda</span> : null}</span>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
            {!gorunen.length ? <li className="px-5 py-12 text-center t-yan">{q || p.gec ? "Bu süzgece uyan sipariş yok." : "Üretimde iş yok. Satış bir siparişi onayladığında burada görünür."}</li> : null}
          </ul>
        </section>
        {!tv ? (
          <aside className="grid grid-cols-1 content-start gap-4">
            <section aria-label="Bölümlerde yük" className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
              <h2 className="mb-2 font-semibold">Bölümlerde Yük</h2>
              {yuk.map(({ b, n }) => (
                <Link key={b!.kod} href={`/uretim/bolum/${[...bolumAd].find(([, v]) => v === b)?.[0]}`} className="grid grid-cols-[30px_1fr_44px] items-center gap-2 py-1.5 outline-none hover:text-navy focus-visible:ring-2 focus-visible:ring-navy">
                  <span className="sayi t-kucuk">{b!.kod}</span>
                  <span className="min-w-0"><span className="block truncate text-sm">{baslik(b!.ad)}</span><span className="block h-1.5 overflow-hidden rounded bg-cubuk"><i className={cn("block h-full", n / enCok > 0.85 ? "bg-late" : n / enCok > 0.6 ? "bg-warn" : "bg-navy")} style={{ width: `${(n / enCok) * 100}%` }} /></span></span>
                  <span className="sayi text-right t-kucuk">{n} adım</span>
                </Link>
              ))}
              {!yuk.length ? <p className="t-kucuk">Bölümlerde bekleyen adım yok.</p> : null}
            </section>
            <section aria-label="Makine durumu" className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
              <h2 className="mb-2 font-semibold"><Link href="/makine" className="hover:text-navy">Makine Durumu</Link></h2>
              {MK.map((m) => { const per = m.periyodik_sonraki ? kalanGun(m.periyodik_sonraki, bugun) : null; return (
                <div key={m.id} className="flex items-center justify-between gap-2 py-1 text-sm"><span className="truncate">{baslik(m.ad)}{m.model ? <span className="t-kucuk"> · {m.model}</span> : null}</span>
                  {m.durum !== "calisiyor" ? <span className={cn("shrink-0 rozet", m.durum === "arizali" ? "bg-late-soft text-late" : "bg-warn-soft text-warn")}>{MAKINE_DURUM[m.durum]}</span>
                    : per === null ? null : <span className={cn("shrink-0 rozet", per < 0 ? "bg-late-soft text-late" : "bg-warn-soft text-warn")}>Periyodik {per < 0 ? "geçti" : `${per} gün`}</span>}</div>); })}
              <p className="mt-1 t-kucuk"><span className="sayi">{makineSay ?? 0}</span> üretim makinesi çalışıyor</p>
            </section>
          </aside>
        ) : null}
      </div>
      <div className="print:hidden" data-tv-gizle><Sayfalama sayfa={sayfa} toplam={L.length} boy={boy} git={(n) => git({ sayfa: String(n), ac: undefined })} /></div>
    </YalnizMasaustu>
  );
}

const OLAY_AD: Record<string, string> = { adim_bildir: "Bölümde miktar bildirildi", adim_miktar: "Bölümde miktar bildirildi", adim_geri_al: "Miktar geri alındı", adim_elle: "Elle ilerletildi", plan_tasi: "Plan değişti", sevk: "Sevk edildi", dosya: "Dosya eklendi" };
const MAKINE_DURUM: Record<string, string> = { arizali: "Arızalı", bakimda: "Bakımda", kullanim_disi: "Kullanım dışı", calisiyor: "Çalışıyor" };
const saatYaz = (at: string) => new Date(at).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Uretim({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

// Takvim: terminler, iç terminler, surveyler, sevk günleri, montaj randevuları ve görevler tek yerde.
// Açılış Haftam: haftanın yedi günü yan yana, geciken işler üstte tek şeritte. Ay ve Ajanda ikinci görünümlerdir.
// Gün seçilince sağda o günün işleri açılır; taşınabilir işin tarihi sürükleyerek ya da Tarihi Değiştir ile değişir.
import { ModulIzi } from "@/components/modul-izi";
import { Suspense } from "react";
import Link from "next/link";
import { CalendarClock, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, Fuel, Lock, Phone, Plus, TriangleAlert, User } from "lucide-react";
import { TakvimTus } from "@/components/takvim-tus";
import { Islem, type Alan } from "@/components/islem";
import { Acilir, AcilirSecenek, Sayfalama } from "@/components/parca";
import { YazdirDugme } from "@/components/rapor-arac";
import { TakvimIzgara, TarihsizOge, type Hucre } from "@/components/takvim";
import { TIP_IKON, TIP_KISA, TIP_RENK } from "@/components/takvim-ikon";
import { Tik } from "@/components/tik";
import { gorevBitir, gorevEkle, takvimTasi, type TakvimTip } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { gunFark } from "@/lib/rapor";
import { baslik, katHex } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { AY_AD, GUN_AD, TIPLER, aralik, gunler, takvimVeri, type Gorunum, type Olay, type Tarihsiz, type Tip } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "Takvim · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; t?: string; gun?: string; gizle?: string; kat?: string; sor?: string; sayfa?: string }>;
const GORUNUM: [Gorunum, string][] = [["hafta", "Haftam"], ["ay", "Ay"], ["ajanda", "Ajanda"]];
const HERKES = "*";
const AJANDA = 20, TARIHSIZ = 5;
const uzun = (g: string) => `${+g.slice(8)} ${AY_AD[+g.slice(5, 7) - 1]} ${GUN_AD[(new Date(g + "T00:00:00Z").getUTCDay() + 6) % 7]}`;
const tasiAlan = (tip: Tip, gun: string, saat: string | null): Alan[] => [
  { k: "gun", etiket: "Yeni Tarih", tip: "date", zorunlu: true, ilk: gun },
  ...(tip === "survey" ? [{ k: "saat", etiket: "Saat", tip: "time", ilk: saat ?? "09:00" } as Alan] : []),
  ...(tip === "ic" ? [{ k: "neden", etiket: "Neden Değişiyor", tip: "textarea", zorunlu: true } as Alan] : []),
];
const DAIRE = "grid size-8 shrink-0 place-items-center rounded-full bg-card text-navy shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy";

/** Günün bir işi: ne olduğu, hangi sipariş ve yapılabilecekler. */
function OlaySatiri({ o, islemli }: { o: Olay; islemli: boolean }) {
  const Ikon = TIP_IKON[o.tip];
  return (
    <li className="flex items-start gap-2.5 border-t border-(--satir-cizgi) py-2 first:border-t-0">
      <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-md bg-navy-soft text-navy", o.gec && "bg-late-soft text-late")} style={{ boxShadow: `inset 3px 0 0 ${katHex(o.kat)}` }}><Ikon className="size-[15px]" /></span>
      <div className="min-w-0 flex-1 leading-tight">
        <b className={cn("block truncate text-sm font-medium", o.bitti && "text-muted-foreground line-through")} title={o.ad}>{o.ad}</b>
        <span className="block truncate t-kucuk">{o.no ? <><span className="sayi font-semibold text-primary">{o.no}</span> · </> : null}{o.alt}{o.gec ? <span className="text-late"> · tarihi geçti</span> : null}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1 print:hidden">
        {o.tel ? <a href={`tel:${o.tel.replace(/[^\d+]/g, "")}`} aria-label={`${o.ad} yetkilisini ara: ${o.tel}`} title={o.tel} className={DAIRE}><Phone className="size-3.5" aria-hidden /></a> : null}
        {islemli && o.tip === "gorev" && !o.bitti && o.tasinir ? <span className="[&>button]:size-8 [&_svg]:size-4"><Tik ad={`${o.ad} görevi tamamlandı`} islem={gorevBitir.bind(null, o.ref)} /></span> : null}
        {islemli && o.tasinir ? <Islem gorunum="ikincil" className="size-8 h-8 rounded-full px-0" baslik="Tarihi Değiştir" aciklama={`${o.no ? o.no + " " : ""}${o.ad} · ${o.alt}`} alanlar={tasiAlan(o.tip, o.gun, o.saat)} islem={takvimTasi.bind(null, o.tip as TakvimTip, o.ref)}><CalendarClock aria-hidden /><span className="sr-only">{o.ad}: tarihi değiştir</span></Islem>
          : o.tip === "termin" ? <span role="img" aria-label="Müşteri termini değişmez" title="Müşteri termini buradan değişmez" className="grid size-8 place-items-center text-muted-foreground"><Lock className="size-3.5" aria-hidden /></span> : null}
        {o.href ? <Link href={o.href} aria-label={`${o.no || o.ad} sayfasını aç`} className={DAIRE}><ChevronRight className="size-4" aria-hidden /></Link> : null}
      </div>
    </li>
  );
}

function TarihsizListe({ ad, L, hepsi }: { ad: string; L: Tarihsiz[]; hepsi: string }) {
  if (!L.length) return null;
  return (
    <div className="mt-2 first:mt-0">
      <p className="mb-1 t-kucuk">{ad} · <span className="sayi">{L.length}</span></p>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
        {L.slice(0, TARIHSIZ).map((t) => (
          <TarihsizOge key={t.k} t={t}>
            {t.tasinir ? <Islem gorunum="ikincil" className="size-7 h-7 rounded-full px-0 shadow-none" baslik="Tarih Ver" aciklama={`${t.no} ${t.ad}: ${t.tip === "survey" ? "survey planlanır" : "montaj randevusu yazılır"}.`} alanlar={tasiAlan(t.tip, "", null)} islem={takvimTasi.bind(null, t.tip, t.ref)}><CalendarClock aria-hidden /><span className="sr-only">{t.no} {t.ad}: tarih ver</span></Islem> : null}
          </TarihsizOge>
        ))}
      </ul>
      {L.length > TARIHSIZ ? <Link href={hepsi} className="mt-1.5 inline-block px-1 t-kucuk hover:text-foreground">+{L.length - TARIHSIZ} daha</Link> : null}
    </div>
  );
}

async function Icerik({ sp }: { sp: Sorgu }) {
  const f = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  // Satışçı takvimi kendi işleriyle açar; diğer rollerde işler kişiye bağlı olmadığı için herkesinki görünür.
  const sor = f.sor === HERKES ? undefined : f.sor ?? (ben?.rol === "satis" ? ben.ad : undefined);
  const V = await takvimVeri(sb, ben?.rol, { kat: f.kat, sor });
  const g: Gorunum = GORUNUM.some(([k]) => k === f.g) ? (f.g as Gorunum) : "hafta";
  const benim = !!ben && sor === ben.ad;
  const A = aralik(g, f.t, V.bugun);
  const gizli = new Set((f.gizle ?? "").split(",").filter((k) => TIPLER.some(([t]) => t === k)));
  const git = (d: Partial<Awaited<Sorgu>>) => adres("/takvim", { g: f.g, t: f.t, gun: f.gun, gizle: f.gizle, kat: f.kat, sor: f.sor, ...d, sayfa: d.sayfa });
  const icinde = V.olaylar.filter((o) => o.gun >= A.bas && o.gun <= A.bit);
  const gorunen = icinde.filter((o) => !gizli.has(o.tip));
  const secili = f.gun && f.gun >= A.bas && f.gun <= A.bit ? f.gun : V.bugun >= A.bas && V.bugun <= A.bit ? V.bugun : A.ilk;
  const hucreler: Hucre[] = g === "ajanda" ? [] : gunler(A.bas, A.bit).map((d) => ({ gun: d, disAy: g === "ay" && (d < A.ilk || d > A.son), bugun: d === V.bugun, secili: d === secili, href: git({ gun: d }), olaylar: gorunen.filter((o) => o.gun === d) }));
  const gunun = gorunen.filter((o) => o.gun === secili);
  const gun7 = new Date(Date.parse(V.bugun + "T00:00:00Z") + 7 * 864e5).toISOString().slice(0, 10);
  const acik = V.olaylar.filter((o) => !gizli.has(o.tip) && !o.bitti);
  const geciken = acik.filter((o) => o.gec).sort((a, b) => a.gun.localeCompare(b.gun));
  const bugunku = acik.filter((o) => o.gun === V.bugun);
  const yaklasan = acik.filter((o) => o.gun > V.bugun && o.gun <= gun7);
  const haftaBitti = gorunen.filter((o) => o.bitti).length;
  const turSay = TIPLER.map(([k]) => [k, gorunen.filter((o) => o.tip === k).length] as const), turEnCok = Math.max(1, ...turSay.map(([, n]) => n));
  const bugunOzet = TIPLER.map(([k]) => [bugunku.filter((o) => o.tip === k).length, TIP_KISA[k].toLocaleLowerCase("tr")] as const).filter(([n]) => n).map(([n, ad]) => `${n} ${ad}`).join(", ");
  const kisaAralik = `${+A.bas.slice(8)}${A.bas.slice(5, 7) === A.bit.slice(5, 7) ? "" : " " + AY_AD[+A.bas.slice(5, 7) - 1]}–${+A.bit.slice(8)} ${AY_AD[+A.bit.slice(5, 7) - 1]}`;
  const sayfa = Math.max(1, +(f.sayfa ?? 1) || 1), ajanda = gorunen.slice((sayfa - 1) * AJANDA, sayfa * AJANDA);
  const gorevAlan: Alan[] = [
    { k: "baslik", etiket: "Görev", zorunlu: true, ipucu: "Ege Market'i ara, randevuyu teyit et" }, { k: "gun", etiket: "Tarih", tip: "date", zorunlu: true, ilk: secili },
    { k: "tip", etiket: "Tür", tip: "select", ilk: "arama", secenek: [["arama", "Arama"], ["survey", "Survey"], ["montaj", "Montaj"], ["termin", "Termin"], ["diger", "Diğer"]] },
    { k: "kisi", etiket: "Kime", tip: "select", ilk: ben ? String(ben.id) : "", secenek: [["", "Kimseye Atama"], ...V.kisi.map((k) => [String(k.id), baslik(k.ad)] as [string, string])] },
    { k: "no", etiket: "Sipariş No", ipucu: "SIP-15826" },
  ];

  return (
    <>
      <header className="cetvel mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0"><ModulIzi /><h1 className="t-sayfa">{g === "hafta" ? <>Haftam · <span className="whitespace-nowrap">{kisaAralik}</span></> : "Takvim"}</h1>
          <p className="t-yan">{g === "hafta"
            ? <>{V.bugun >= A.bas && V.bugun <= A.bit ? (bugunku.length ? <>Bugün {bugunku.length} iş var: {bugunOzet}</> : "Bugün takvimde iş yok") : A.ad} · {V.bugun >= A.bas && V.bugun <= A.bit ? "bu hafta" : "bu haftada"} {gorunen.length} iş{haftaBitti ? `, ${haftaBitti} tanesi bitti` : ""}</>
            : <>Terminler, iç terminler, surveyler, sevk günleri, montaj randevuları ve görevler tek yerde<span className="max-lg:hidden"> · sürükleyerek tarih değiştir · klavyede ← → ileri geri, T bugün</span></>}</p></div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {V.yazar.gorev ? <Islem gorunum="ikincil" className="h-9 rounded-md px-3.5" baslik="Görev Ekle" aciklama="Görev takvimde seçtiğin güne yazılır; atanan kişi kendi takviminde görür." alanlar={gorevAlan} onay="Ekle" islem={gorevEkle}><Plus aria-hidden />Görev Ekle</Islem> : null}
          <YazdirDugme />
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <nav aria-label="Görünüm" className="anahtar">
          {GORUNUM.map(([k, ad]) => <Link key={k} href={git({ g: k === "hafta" ? undefined : k, sayfa: undefined })} aria-current={g === k ? "true" : undefined} className="anahtar-oge">{ad}</Link>)}
        </nav>
        <div role="group" aria-label="Türler" className="flex flex-wrap gap-1.5">
          {TIPLER.map(([k, ad]) => {
            const Ikon = TIP_IKON[k], kapali = gizli.has(k), yeni = kapali ? [...gizli].filter((x) => x !== k) : [...gizli, k];
            return <Link key={k} href={git({ gizle: yeni.join(",") || undefined, sayfa: undefined })} aria-pressed={!kapali} role="button" title={kapali ? `${ad} gizli; göstermek için tıkla` : `${ad} görünüyor; gizlemek için tıkla`}
              className={cn("flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", kapali ? "text-muted-foreground shadow-gomuk" : "bg-navy-soft text-foreground")}>
              <Ikon className={cn("size-3.5", kapali ? "text-muted-foreground" : "text-navy")} aria-hidden />{ad}<span className="sayi">{icinde.filter((o) => o.tip === k).length}</span>
            </Link>;
          })}
        </div>
        <Acilir ikon={Fuel} etiket="Müşteri" deger={f.kat ?? "Tümü"}><AcilirSecenek href={git({ kat: undefined })} secili={!f.kat}>Tüm Müşteriler</AcilirSecenek>{V.kategoriler.map((k) => <AcilirSecenek key={k} href={git({ kat: k })} secili={f.kat === k}>{k}</AcilirSecenek>)}</Acilir>
        {ben ? <nav aria-label="Kimin işleri" className="anahtar">
          <Link href={git({ sor: ben.ad })} aria-current={benim ? "true" : undefined} className="anahtar-oge">Benim İşlerim</Link>
          <Link href={git({ sor: HERKES })} aria-current={!sor ? "true" : undefined} className="anahtar-oge">Herkes</Link>
        </nav> : null}
        {V.kisiler.length ? <Acilir ikon={User} etiket="Kimin" deger={sor ? (sor === "-" ? "Atanmamış" : baslik(sor)) : "Herkes"}><AcilirSecenek href={git({ sor: HERKES })} secili={!sor}>Herkes</AcilirSecenek>{[...V.kisiler, "-"].map((k) => <AcilirSecenek key={k} href={git({ sor: k })} secili={sor === k}>{k === "-" ? "Atanmamış" : baslik(k)}</AcilirSecenek>)}</Acilir> : null}
      </div>

      <TakvimTus onceki={git({ t: A.onceki, gun: undefined, sayfa: undefined })} sonraki={git({ t: A.sonraki, gun: undefined, sayfa: undefined })} bugun={git({ t: undefined, gun: undefined, sayfa: undefined })} />
      {geciken.length ? (
        <section id="geciken" aria-label="Tarihi geçenler" className="mb-3 flex scroll-mt-24 flex-wrap items-stretch gap-x-4 gap-y-2 rounded-lg border border-l-[3px] border-l-late bg-card px-3.5 py-2 print:hidden">
          <h2 className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">Geciken <span className="sayi font-normal text-late">{geciken.length}</span></h2>
          <ul className="grid grid-cols-1 min-w-0 flex-1 gap-x-4 max-md:order-3 max-md:basis-full md:grid-cols-2 xl:grid-cols-3">
            {geciken.slice(0, 3).map((o, i) => (
              <li key={o.k} className={cn("flex min-w-0 items-center gap-2.5 py-1 md:border-l md:border-(--satir-cizgi) md:pl-4", i === 1 && "max-md:hidden", i === 2 && "max-xl:hidden")}>
                <i aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: TIP_RENK[o.tip] }} />
                <span className="min-w-0 flex-1 leading-tight">
                  {o.href ? <Link href={o.href} className="block truncate text-sm font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy" title={o.ad}>{o.no ? <span className="sayi text-primary">{o.no} </span> : null}{o.ad}</Link> : <b className="block truncate text-sm font-medium" title={o.ad}>{o.ad}</b>}
                  <span className="block truncate t-kucuk"><span className="text-late">{gunFark(o.gun, V.bugun)} gün geçti</span> · {TIP_KISA[o.tip]}</span>
                </span>
                {o.tip === "gorev" && o.tasinir ? <span className="[&>button]:size-[34px] [&_svg]:size-4"><Tik ad={`${o.ad} görevi tamamlandı`} islem={gorevBitir.bind(null, o.ref)} /></span>
                  : o.tasinir ? <Islem gorunum="ikincil" className="shrink-0 px-2.5" baslik="Tarihi Değiştir" aciklama={`${o.no ? o.no + " " : ""}${o.ad} · ${o.alt}`} alanlar={tasiAlan(o.tip, o.gun, o.saat)} islem={takvimTasi.bind(null, o.tip as TakvimTip, o.ref)}><CalendarClock aria-hidden /><span className="max-2xl:sr-only">Yeni Tarih</span><span className="sr-only">: {o.ad} gecikmiş</span></Islem> : null}
              </li>
            ))}
          </ul>
          {geciken.length > 3 ? <Link href={git({ g: "ajanda", t: geciken[0].gun, gun: undefined, sayfa: undefined })} className="self-center t-kucuk whitespace-nowrap hover:text-foreground max-md:ml-auto">+{geciken.length - 3} daha</Link> : null}
        </section>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_312px]">
        <section aria-label={A.ad} className="min-w-0 overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
            <h2 className="mr-1 text-lg font-semibold">{A.ad}</h2>
            <Link href={git({ t: A.onceki, gun: undefined, sayfa: undefined })} aria-label={g === "hafta" ? "Önceki hafta" : "Önceki ay"} className={cn(DAIRE, "bg-yuz print:hidden")}><ChevronLeft className="size-4" aria-hidden /></Link>
            <Link href={git({ t: A.sonraki, gun: undefined, sayfa: undefined })} aria-label={g === "hafta" ? "Sonraki hafta" : "Sonraki ay"} className={cn(DAIRE, "bg-yuz print:hidden")}><ChevronRight className="size-4" aria-hidden /></Link>
            <Link href={git({ t: undefined, gun: undefined, sayfa: undefined })} className="dugme flex items-center bg-yuz px-3 shadow-gomuk print:hidden">Bugün</Link>
            <span className="ml-auto flex flex-wrap gap-x-3 t-kucuk max-md:hidden">{V.kategoriler.filter((k) => katHex(k) !== katHex(null)).map((k) => <span key={k} className="inline-flex items-center gap-1"><i aria-hidden className="size-2.5 rounded-[3px]" style={{ background: katHex(k) }} />{k.replace(/^OPET /, "")}</span>)}<span className="inline-flex items-center gap-1"><i aria-hidden className="size-2.5 rounded-[3px] bg-late-soft outline outline-1 outline-late" />Tarihi Geçti</span></span>
          </div>
          {g === "ajanda" ? (
            gorunen.length ? (
              <ol className="border-t border-(--satir-cizgi) px-4 pb-2">
                {[...Map.groupBy(ajanda, (o) => o.gun)].map(([d, L]) => (
                  <li key={d} className="break-inside-avoid border-b border-(--satir-cizgi) py-2 last:border-b-0">
                    <h3 className={cn("mb-0.5 flex items-baseline gap-2 text-sm font-semibold", d === V.bugun && "text-navy")}>{uzun(d)}{d === V.bugun ? <span className="t-kucuk">bugün</span> : null}<span className="sayi ml-auto t-kucuk font-normal">{L.length} iş</span></h3>
                    <ul>{L.map((o) => <OlaySatiri key={o.k} o={o} islemli />)}</ul>
                  </li>
                ))}
              </ol>
            ) : <p className="border-t border-(--satir-cizgi) px-5 py-10 text-center t-yan">Bu ayda takvime düşen iş yok.</p>
          ) : (
            <>
              {g === "hafta" ? null : <div aria-hidden className="grid grid-cols-7 bg-yuz t-kucuk font-medium">{GUN_AD.map((a, i) => <span key={a} className="truncate px-2 py-1"><span className="max-md:hidden">{a}</span><span className="md:hidden">{["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"][i]}</span></span>)}</div>}
              <TakvimIzgara hucreler={hucreler} hafta={g === "hafta"} />
            </>
          )}
        </section>

        <div className="grid grid-cols-1 min-w-0 items-start gap-3 print:hidden md:max-lg:grid-cols-2 [&>*]:min-w-0">
          {g !== "ajanda" ? (
            <section aria-label="Seçili gün" className={cn("rounded-2xl bg-yuz px-3.5 py-3 shadow-kabarik-kucuk", g === "hafta" && "lg:hidden")}>
              <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold"><CalendarDays className="size-4 text-navy" aria-hidden />{uzun(secili)}<span className="ml-auto t-kucuk font-normal"><span className="sayi">{gunun.length}</span> iş</span>
                {V.yazar.gorev ? <Islem gorunum="ikincil" className="size-8 h-8 rounded-full px-0 shadow-none" baslik="Bu Güne Görev Ekle" aciklama={`${uzun(secili)} gününe görev yazılır.`} alanlar={gorevAlan} onay="Ekle" islem={gorevEkle}><Plus aria-hidden /><span className="sr-only">Bu güne görev ekle</span></Islem> : null}</h2>
              {gunun.length ? <ul>{gunun.map((o) => <OlaySatiri key={o.k} o={o} islemli />)}</ul> : <p className="py-3 t-yan">Bu güne düşen iş yok.{V.yazar.gorev ? " Görev Ekle ile yazabilirsin." : ""}</p>}
            </section>
          ) : null}
          {g === "hafta" ? (
            <section aria-label="Bu hafta" className="rounded-2xl bg-yuz px-3.5 py-3 shadow-kabarik-kucuk max-lg:hidden">
              <h2 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">Bu Hafta<span className="ml-auto t-kucuk font-normal"><span className="sayi">{gorunen.length}</span> iş</span></h2>
              <ul>{turSay.map(([k, n]) => (
                <li key={k} className="flex h-7 items-center gap-2 text-sm">
                  <i aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ background: TIP_RENK[k] }} /><span className="w-20 shrink-0">{TIP_KISA[k]}</span>
                  <span aria-hidden className="h-1.5 flex-1 rounded-full bg-tile"><span className="block h-1.5 rounded-full" style={{ width: `${(n / turEnCok) * 100}%`, background: TIP_RENK[k] }} /></span>
                  <span className="sayi w-5 text-right">{n}</span>
                </li>
              ))}</ul>
            </section>
          ) : null}
          <section id="yaklasan" aria-label="Önümüzdeki 7 gün" className="scroll-mt-24 rounded-2xl bg-yuz px-3.5 py-3 shadow-kabarik-kucuk">
            <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold"><CalendarRange className="size-4 text-navy" aria-hidden />Önümüzdeki 7 Gün<span className="ml-auto t-kucuk font-normal"><span className="sayi">{yaklasan.length}</span> iş</span></h2>
            {yaklasan.length ? [...Map.groupBy(yaklasan.sort((a, b) => a.gun.localeCompare(b.gun)), (o) => o.gun)].map(([d, L]) => (
              <div key={d} className="mt-1.5 first-of-type:mt-0">
                <Link href={git({ t: d, gun: d, sayfa: undefined })} className="t-kucuk font-medium hover:text-foreground">{uzun(d)}</Link>
                <ul>{L.map((o) => <OlaySatiri key={o.k} o={o} islemli />)}</ul>
              </div>
            )) : <p className="py-2 t-yan">Önümüzdeki 7 günde iş görünmüyor.</p>}
          </section>
          {V.tarihsiz.length ? (
            <section aria-label="Tarihi olmayanlar" title="Tarihi olmayan işi takvimdeki bir güne sürükleyebilirsin" className="rounded-2xl bg-yuz px-3.5 py-3 shadow-kabarik-kucuk">
              <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><TriangleAlert className="size-4 text-navy" aria-hidden />Tarihi Olmayanlar</h2>
              <TarihsizListe ad="Survey planlanacak" L={V.tarihsiz.filter((t) => t.tip === "survey")} hepsi="/survey" />
              <TarihsizListe ad="Montaj randevusu yok" L={V.tarihsiz.filter((t) => t.tip === "montaj")} hepsi="/montaj" />
            </section>
          ) : null}
        </div>
      </div>
      {g === "ajanda" ? <div className="print:hidden"><Sayfalama sayfa={sayfa} toplam={gorunen.length} boy={AJANDA} git={(n) => git({ sayfa: String(n) })} /></div> : null}
    </>
  );
}

export default function Takvim({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

"use client";
// Montaj panosu (B taslağı): üstte özet, solda (üçte iki) ekip bekleyen işler ile göre gruplu, sağda (üçte bir) ekipler.
// Aynı ildeki işleri tek seferde bir ekibe vermek ekibi bir kez yola çıkarmak demek: il başlığında "Hepsini ekibe ata",
// başlık da tutulup bir ekibin üstüne sürüklenebilir. O ile zaten gidecek bir ekip varsa başlıkta yeşil ipucu çıkar.
// Ekip satırı: renkli rozet, gideceği iller sırayla, iş sayısı kutucukları; tıklayınca işleri ve işlemleri açılır.
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Camera, CheckCheck, ChevronDown, Coffee, Factory, GripVertical, HardHat, List, ListChecks, ListFilter, MapPin, PackageCheck, PencilLine, Receipt, Route, Search, Truck, UserPlus, UserRoundX, Users, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Islem, type Alan } from "@/components/islem";
import { MontajBitti } from "@/components/montaj-bitti";
import { montajEkipAta, montajKapat, montajMasraf, montajSahaya, montajTopluAta, montajTopluBitti } from "@/lib/islem";
import { cn } from "@/lib/utils";

const gunYaz = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
export type PIs = { sid: number; mid: number | null; no: string; ad: string; il: string; kat: string; asama: string; ekipId: number | null; randevu: string | null; bitis: string | null; sahada: string | null; sevk: string | null; hazir: string; termin: string | null; parca: number; saha?: string | null; hazirGun?: string | null; detay: string };
export type PEkip = { id: number; ad: string; il: string | null };
const MASRAF: [string, string][] = ["Yakıt", "Konaklama", "Yemek", "Malzeme", "Diğer"].map((x) => [x, x]);
const DURUM: Record<string, { ad: string; ikon: LucideIcon; renk: string }> = {
  montaj: { ad: "Malzeme gitti", ikon: PackageCheck, renk: "var(--done)" },
  sevk: { ad: "Sevk bekliyor", ikon: Truck, renk: "var(--navy)" },
  uretim: { ad: "Üretimde", ikon: Factory, renk: "var(--muted-foreground)" },
};
const EKIP_RENK = ["#3D6FB4", "#2AA198", "#E07A3F", "#8E6BBF", "#C2477A", "#4E8A3E", "#B8862B", "#3A8FB7", "#7A6A58", "#D05A4E", "#5B6B7A", "#6C7FD1"];
const SUZ = [["hepsi", "Tüm durumlar"], ["montaj", "Malzeme gitti"], ["sevk", "Sevk bekliyor"], ["uretim", "Üretimde"]] as const;
const ACIK_GRUP = 5;
const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const gunFark = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
/** "İzmir - Kemalpaşa", "Balıkesir/Ayvalık", "Diyarbakır,Lice" → ana il. */
const anaIl = (il: string) => il.split(/\s*[-/,·]\s*/)[0].trim() || "İl yok";
const basHarf = (ad: string) => ad.replace(/^Taşeron\s*/i, "T").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toLocaleUpperCase("tr");

function Kutu({ ikon: I, renk, zemin, ad, sayi, alt }: { ikon: LucideIcon; renk: string; zemin: string; ad: string; sayi: number; alt: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-kabarik-kucuk">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: zemin, color: renk }}><I className="size-5" aria-hidden /></span>
      <span className="min-w-0"><span className="t-etiket block">{ad}</span><b className="sayi block text-2xl leading-tight font-semibold">{sayi}</b><span className="block truncate t-kucuk">{alt}</span></span>
    </div>
  );
}

function Gecikme({ termin, bugun }: { termin: string | null; bugun: string }) {
  if (!termin) return <span className="t-kucuk">termin yok</span>;
  const g = gunFark(bugun, termin);
  if (g <= 0) return <span className="sayi t-kucuk whitespace-nowrap" title="Termin">{gunAd(termin)}</span>;
  return <span className={cn("sayi text-xs whitespace-nowrap", g > 14 ? "font-medium text-late" : "text-foreground")} title={`Termin ${gunAd(termin)}`}>{g} gün</span>;
}

export function MontajPano({ isler, ekipler, bugun, planlar, kapatir }: { isler: PIs[]; ekipler: PEkip[]; bugun: string; planlar: boolean; kapatir: boolean }) {
  const router = useRouter();
  const [surukle, setSurukle] = useState<number[] | null>(null);
  const [hedef, setHedef] = useState<number | null>(null);
  const [gorunum, setGorunum] = useState<"il" | "liste">("il");
  const [suz, setSuz] = useState<(typeof SUZ)[number][0]>("hepsi");
  const [q, setQ] = useState("");
  const [grupAcik, setGrupAcik] = useState<Record<string, boolean>>({});
  const [ekipAcik, setEkipAcik] = useState<Set<number>>(new Set());
  const [, baslat] = useTransition();
  // Toplu kapatma: "Seç" açıkken sevk bekleyen ve malzemesi gitmiş işler işaretlenir. null: seçim kapalı.
  const [secim, setSecim] = useState<Set<number> | null>(null);
  const secilir = (x: PIs) => x.asama === "montaj" || x.asama === "sevk";
  const isaretle = (L: PIs[], var_: boolean) => setSecim((s) => { const n = new Set(s); for (const x of L) if (secilir(x)) { if (var_) n.add(x.sid); else n.delete(x.sid); } return n; });
  const topluBitir = async (f: Record<string, string>) => {
    const L = isler.filter((x) => secim?.has(x.sid) && secilir(x)).map((x) => ({ sid: x.sid, no: x.no })), kalan: { no: string; neden: string }[] = [];
    let n = 0;
    for (let i = 0; i < L.length; i += 15) { const r = await montajTopluBitti(L.slice(i, i + 15), f.islem); n += r.biten; kalan.push(...r.kalan); }
    setSecim(kalan.length ? new Set(L.filter((x) => kalan.some((k) => k.no === x.no)).map((x) => x.sid)) : null);
    const neden = kalan.length ? `${kalan.length} iş kapanmadı: ${kalan.slice(0, 3).map((k) => `${k.no} (${k.neden})`).join(", ")}${kalan.length > 3 ? " ve diğerleri" : ""}` : "";
    return n ? { mesaj: `${n} montaj kapandı, hakedişe düştü.${neden ? ` ${neden}` : ""}` } : { hata: neden || "Seçili iş yok." };
  };

  const renk = useMemo(() => new Map(ekipler.map((e, i) => [e.id, EKIP_RENK[i % EKIP_RENK.length]])), [ekipler]);
  const bekleyenHepsi = useMemo(() => isler.filter((x) => !x.ekipId), [isler]);
  const aranan = q.trim().toLocaleLowerCase("tr");
  const bekleyen = useMemo(() => bekleyenHepsi
    .filter((x) => (suz === "hepsi" || x.asama === suz) && (!aranan || `${x.no} ${x.ad} ${x.il} ${x.detay}`.toLocaleLowerCase("tr").includes(aranan)))
    .sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.no.localeCompare(b.no)), [bekleyenHepsi, suz, aranan]);
  const sayi = (a: string) => bekleyenHepsi.filter((x) => a === "hepsi" || x.asama === a).length;

  // İl grupları: en çok geciken il önce.
  const gruplar = useMemo(() => {
    const m = new Map<string, PIs[]>();
    for (const x of bekleyen) { const k = anaIl(x.il); m.set(k, [...(m.get(k) ?? []), x]); }
    return [...m].map(([il, L]) => ({ il, L, enEski: L.reduce((a, x) => (x.termin && (!a || x.termin < a) ? x.termin : a), null as string | null) }))
      .sort((a, b) => (a.enEski ?? "9999").localeCompare(b.enEski ?? "9999") || b.L.length - a.L.length);
  }, [bekleyen]);
  // İpucu: o ile işi olan ekipler.
  const ileGiden = useMemo(() => {
    const m = new Map<string, { ekip: PEkip; n: number; gun: string | null }[]>();
    for (const e of ekipler) {
      const I = isler.filter((x) => x.ekipId === e.id && !x.sahada);
      for (const il of new Set(I.map((x) => anaIl(x.il)))) {
        const J = I.filter((x) => anaIl(x.il) === il);
        m.set(il, [...(m.get(il) ?? []), { ekip: e, n: J.length, gun: J.map((x) => x.randevu).filter((d): d is string => !!d).sort()[0] ?? null }]);
      }
    }
    return m;
  }, [isler, ekipler]);

  const ekipIsleri = (eid: number) => isler.filter((x) => x.ekipId === eid).sort((a, b) => (a.sahada ? 0 : 1) - (b.sahada ? 0 : 1) || (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999"));
  const sahadaEkip = ekipler.filter((e) => isler.some((x) => x.ekipId === e.id && x.sahada && x.asama === "montaj"));
  const hafta = new Date(Date.parse(bugun) + 6 * 86400000).toISOString().slice(0, 10);
  const buHafta = isler.filter((x) => x.ekipId && !x.sahada && x.randevu && x.randevu >= bugun && x.randevu <= hafta);
  const bostaki = ekipler.filter((e) => !isler.some((x) => x.ekipId === e.id));
  const ekipAd = new Map(ekipler.map((e) => [e.id, e.ad]));

  const ekipSecenek = ekipler.map((e) => [String(e.id), e.ad + (e.il ? ` · ${e.il}` : "")] as [string, string]);
  const ekipAlan = (x: PIs): Alan[] => [
    { k: "ekip", etiket: "Ekip", tip: "select", zorunlu: true, ilk: x.ekipId ? String(x.ekipId) : "", secenek: ekipSecenek },
    { k: "randevu", etiket: "Sahaya Çıkış Günü (İsteğe Bağlı)", tip: "date", ilk: x.randevu ?? "", enAz: x.hazirGun ?? undefined,
      not: x.hazirGun ? `Üretim planına göre ${gunYaz(x.hazirGun)} günü hazır olacak; daha erken bir gün seçilemez.` : undefined },
  ];
  const topluAlan: Alan[] = [
    { k: "ekip", etiket: "Ekip", tip: "select", zorunlu: true, secenek: ekipSecenek },
    { k: "randevu", etiket: "Sahaya Çıkış Günü (İsteğe Bağlı)", tip: "date" },
  ];

  function birak(e: PEkip) {
    const sids = (surukle ?? []).filter((sid) => isler.find((x) => x.sid === sid)?.ekipId !== e.id);
    setSurukle(null); setHedef(null);
    if (!sids.length) return;
    baslat(async () => {
      const r = sids.length === 1
        ? await montajEkipAta(sids[0], { ekip: String(e.id), randevu: isler.find((x) => x.sid === sids[0])?.randevu ?? "", arac: "" })
        : await montajTopluAta(sids, { ekip: String(e.id), randevu: "" });
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(sids.length === 1 ? `${isler.find((x) => x.sid === sids[0])?.no} · ${e.ad} ekibine atandı` : `${sids.length} iş · ${e.ad} ekibine atandı`);
      router.refresh();
    });
  }
  const tut = (sids: number[]) => (ev: React.DragEvent) => { ev.stopPropagation(); setSurukle(sids); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", sids.join(",")); };
  const birakti = () => { setSurukle(null); setHedef(null); };

  const satir = (x: PIs, ilGoster?: boolean) => {
    const d = DURUM[x.asama] ?? DURUM.uretim;
    const D = d.ikon;
    return (
      <li key={x.sid} draggable={planlar && !secim} onDragStart={tut([x.sid])} onDragEnd={birakti}
        className={cn("relative grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3 border-b border-border/70 py-1.5 pr-3 pl-3.5 text-sm last:border-0 hover:bg-tile md:grid-cols-[14px_minmax(0,1fr)_112px_56px_auto]", planlar && !secim && "cursor-grab active:cursor-grabbing", secim?.has(x.sid) && "bg-navy-soft/50", surukle?.includes(x.sid) && "opacity-40")}>
        <i aria-hidden className="absolute inset-y-0 left-0 w-[3px]" style={{ background: x.kat }} />
        {secim ? <input type="checkbox" aria-label={`${x.no} seç`} disabled={!secilir(x)} checked={secim.has(x.sid)} onChange={(e) => isaretle([x], e.target.checked)} className="size-4 accent-foreground disabled:opacity-30" /> : <GripVertical className="size-3.5 text-muted-foreground/40" aria-hidden />}
        <span className="min-w-0">
          <Link href={`/siparis/${x.sid}`} className="flex items-baseline gap-1.5 font-medium hover:underline" draggable={false}>
            <span className="sayi shrink-0 text-primary">{x.no}</span><span className="truncate">{x.ad}</span>{x.parca ? <span className="shrink-0 t-kucuk max-sm:hidden">{x.parca} parça</span> : null}
          </Link>
          {x.detay ? <span className="block truncate t-kucuk" title={x.detay}>{x.detay}</span> : null}
          {ilGoster || x.il !== anaIl(x.il) ? <span className="flex items-center gap-1 t-kucuk"><MapPin className="size-3.5" aria-hidden />{x.il}</span> : null}
          <span className="mt-0.5 flex items-center gap-2 md:hidden"><span className="inline-flex items-center gap-1 text-xs font-medium" style={{ color: d.renk }}><D className="size-3.5" aria-hidden />{d.ad}</span><Gecikme termin={x.termin} bugun={bugun} /></span>
        </span>
        <span className="flex items-center gap-1.5 whitespace-nowrap t-kucuk max-md:hidden"><i aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: d.renk }} />{d.ad}</span>
        <span className="text-right max-md:hidden"><Gecikme termin={x.termin} bugun={bugun} /></span>
        {planlar && x.mid && !secim ? <Islem gorunum="ikincil" className="kucuk" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad} için ekip ve sahaya çıkış günü.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden /><span className="max-sm:sr-only">Ekip Ata</span></Islem> : <span />}
      </li>
    );
  };

  return (
    <>
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kutu ikon={UserRoundX} renk="var(--late)" zemin="var(--late-soft)" ad="Ekip Bekleyen Sipariş" sayi={bekleyenHepsi.length} alt={`${sayi("montaj")} siparişin malzemesi sahada`} />
        <Kutu ikon={HardHat} renk="var(--done)" zemin="var(--done-soft)" ad="Sahada" sayi={sahadaEkip.length} alt={sahadaEkip.length ? sahadaEkip.map((e) => e.ad.split(" ")[0]).join(", ") : "şu an montajda ekip yok"} />
        <Kutu ikon={CalendarClock} renk="var(--warn)" zemin="var(--warn-soft)" ad="7 Günde Çıkacak" sayi={buHafta.length} alt={buHafta.length ? [...new Set(buHafta.map((x) => `${ekipAd.get(x.ekipId!)?.split(" ")[0]} · ${anaIl(x.il)}`))].slice(0, 2).join(", ") : "planlı çıkış yok"} />
        <Kutu ikon={Coffee} renk="var(--muted-foreground)" zemin="var(--cubuk)" ad="Boşta Ekip" sayi={bostaki.length} alt={bostaki.length ? bostaki.map((e) => e.ad.split(" ")[0]).join(", ") : "bütün ekiplerin işi var"} />
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
        <section aria-label="Ekip bekleyen işler" className="min-w-0">
          <header className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="mr-1 flex items-center gap-2 text-base font-semibold">Ekip Bekleyen İşler<span className="sayi inline-flex h-6 items-center rounded-lg bg-late-soft px-2 text-sm font-medium text-late">{bekleyenHepsi.length}</span></h2>
            {planlar ? <button type="button" aria-pressed={!!secim} onClick={() => setSecim((s) => (s ? null : new Set()))} className="dugme kucuk ml-auto inline-flex items-center border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy"><ListChecks aria-hidden />{secim ? "Seçimi Kapat" : "Seç ve Kapat"}</button> : null}
            <div className={cn("anahtar", !planlar && "ml-auto")} role="group" aria-label="Görünüm">
              <button type="button" aria-pressed={gorunum === "liste"} aria-current={gorunum === "liste" ? "true" : undefined} onClick={() => setGorunum("liste")} className="anahtar-oge"><List className="size-4" aria-hidden />Tek liste</button>
              <button type="button" aria-pressed={gorunum === "il"} aria-current={gorunum === "il" ? "true" : undefined} onClick={() => setGorunum("il")} className="anahtar-oge"><MapPin className="size-4" aria-hidden />İle göre</button>
            </div>
          </header>
          <div className="mb-3 flex flex-wrap gap-2">
            <label className="relative min-w-[200px] flex-1">
              <span className="sr-only">İş ara</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="SIP, istasyon ya da il ara" className="h-10 w-full rounded-xl bg-card pr-9 pl-9 text-base ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
              {q ? <button type="button" onClick={() => setQ("")} aria-label="Aramayı temizle" className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-tile"><X className="size-4" aria-hidden /></button> : null}
            </label>
            <label className="relative">
              <span className="sr-only">Durum</span>
              <ListFilter className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <select value={suz} onChange={(e) => setSuz(e.target.value as typeof suz)} className="h-10 rounded-xl bg-card pr-3 pl-9 text-base ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                {SUZ.map(([k, ad]) => <option key={k} value={k}>{ad} ({sayi(k)})</option>)}
              </select>
            </label>
          </div>

          {gorunum === "liste" ? (
            <div className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
              <ul className="max-h-[70dvh] overflow-y-auto">{bekleyen.map((x) => satir(x, true))}</ul>
              {!bekleyen.length ? <p className="px-4 py-8 text-center t-yan">{bekleyenHepsi.length ? "Bu süzgeçte iş yok." : "Ekip bekleyen iş yok."}</p> : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {gruplar.map((g, i) => {
                const acik = grupAcik[g.il] ?? (!!aranan || i < ACIK_GRUP);
                const giden = ileGiden.get(g.il) ?? [];
                const sids = g.L.map((x) => x.sid);
                const gec = g.enEski ? gunFark(bugun, g.enEski) : 0;
                return (
                  <section key={g.il} aria-label={`${g.il}, ${g.L.length} iş`} className={cn("rounded-2xl bg-card shadow-kabarik-kucuk", surukle && sids.every((s) => surukle.includes(s)) && "opacity-50")}>
                    <header draggable={planlar && !secim} onDragStart={tut(sids)} onDragEnd={birakti}
                      className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-t-2xl bg-tile px-3.5 py-2", acik ? "border-b border-border" : "rounded-b-2xl", planlar && "cursor-grab active:cursor-grabbing")}>
                      <button type="button" onClick={() => setGrupAcik((s) => ({ ...s, [g.il]: !acik }))} aria-expanded={acik} className="flex min-w-0 items-baseline gap-1.5 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-navy">
                        <b className="text-base font-semibold">{g.il}</b>
                        <span className="t-yan">· <span className="sayi">{g.L.length}</span> iş{gec > 0 ? <> · en eskisi <span className="sayi text-late">{gec}</span> gün</> : null}</span>
                      </button>
                      {giden.slice(0, 1).map((y) => (
                        <span key={y.ekip.id} className="flex items-center gap-1.5 t-kucuk text-done">
                          <Route className="size-3.5" aria-hidden />{y.ekip.ad} {y.gun ? `${gunAd(y.gun)} bu ilde` : `bu ilde ${y.n} işte`}
                        </span>
                      ))}
                      <span className="ml-auto flex items-center gap-1">
                        {secim && g.L.some(secilir) ? (() => { const S = g.L.filter(secilir), hepsi = S.every((x) => secim.has(x.sid)); return <button type="button" onClick={() => isaretle(S, !hepsi)} aria-label={`${g.il}: ${hepsi ? "seçimi kaldır" : "hepsini seç"}`} className="dugme kucuk inline-flex items-center border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy">{hepsi ? "Seçimi Kaldır" : "Hepsini Seç"}</button>; })() : null}
                        {planlar && !secim && g.L.length > 1 ? <Islem gorunum="ikincil" className="kucuk" baslik={`${g.il} · ${g.L.length} iş`} aciklama={`${g.il} ilindeki ${g.L.length} işin hepsi seçilen ekibe eklenir. Gün girersen hepsine yazılır.`} alanlar={topluAlan} onay="Hepsini Ata" islem={montajTopluAta.bind(null, sids)}><Users aria-hidden /><span className="max-sm:sr-only">Hepsini ekibe ata</span></Islem> : null}
                        <button type="button" onClick={() => setGrupAcik((s) => ({ ...s, [g.il]: !acik }))} aria-label={acik ? `${g.il} grubunu kapat` : `${g.il} grubunu aç`} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-tile">
                          <ChevronDown className={cn("size-4 transition-transform", acik && "rotate-180")} aria-hidden />
                        </button>
                      </span>
                    </header>
                    {acik ? <ul>{g.L.map((x) => satir(x))}</ul> : null}
                  </section>
                );
              })}
              {!gruplar.length ? <p className="rounded-2xl bg-card px-4 py-8 text-center t-yan shadow-kabarik-kucuk">{bekleyenHepsi.length ? "Bu süzgeçte iş yok." : "Ekip bekleyen iş yok."}</p> : null}
            </div>
          )}
          {secim ? (
            <div role="region" aria-label="Seçilen işler" className="sticky bottom-3 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-foreground bg-card px-3.5 py-2 max-md:bottom-20">
              <span className="text-sm"><b className="sayi">{secim.size}</b> iş seçildi<span className="t-kucuk max-sm:hidden"> · montajı gerçekten bitenleri işaretle</span></span>
              <span className="ml-auto flex items-center gap-2">
                <button type="button" onClick={() => setSecim(null)} className="dugme kucuk inline-flex items-center border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy">Vazgeç</button>
                {secim.size ? <Islem gorunum="yesil" className="kucuk" baslik={`${secim.size} Montaj Bitti mi?`} onay="Evet, Hepsi Bitti" islem={topluBitir}
                  aciklama={`Seçtiğin ${secim.size} iş kapanır ve hakedişe düşer. Ziyaret ve tutanak istenmez, sevki işaretlenmemiş parçalar gönderilmiş sayılır. Bu işlem geri alınamaz.`}><CheckCheck aria-hidden />Hepsi Bitti</Islem> : null}
              </span>
            </div>
          ) : null}
          {planlar && !secim && bekleyenHepsi.length ? <p className="mt-2 t-kucuk"><span className="max-lg:hidden">İşi ya da il başlığını tutup sağdaki ekibin üstüne bırak. </span><span className="lg:hidden">Ekibe vermek için işin yanındaki düğmeye dokun. </span>Aynı ildeki işleri tek ekibe vermek ekibi bir kez yola çıkarmak demek.</p> : null}
        </section>

        <section aria-label="Ekipler" className="min-w-0 lg:sticky lg:top-24">
          <h2 className="mb-3 flex items-baseline gap-2 text-base font-semibold">Ekipler<span className="sayi text-sm font-normal text-muted-foreground">{ekipler.length}</span><span className="ml-auto t-kucuk font-normal">gideceği iller · iş sayısı</span></h2>
          <div className="rounded-2xl bg-card shadow-kabarik-kucuk lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
            {ekipler.map((e) => {
              const I = ekipIsleri(e.id), r = renk.get(e.id)!;
              const saha = I.find((x) => x.sahada && x.asama === "montaj"), ilk = I.find((x) => !x.sahada);
              const rota = [...new Set(I.map((x) => anaIl(x.il)))];
              const kalan = ilk?.randevu ? gunFark(ilk.randevu, bugun) : null;
              const durum = saha ? { ad: `Sahada · ${gunFark(bugun, saha.sahada!) + 1}. gün`, c: "var(--done)" }
                : kalan === 0 ? { ad: "Bugün yola çıkıyor", c: "var(--warn)" }
                : kalan === 1 ? { ad: "Yarın yola çıkıyor", c: "var(--warn)" }
                : ilk?.randevu ? { ad: `${gunAd(ilk.randevu)} çıkış`, c: "var(--muted-foreground)" } : null;
              const acik = ekipAcik.has(e.id);
              return (
                <article key={e.id} aria-label={e.ad} onDragOver={(ev) => { if (surukle) { ev.preventDefault(); setHedef(e.id); } }} onDragLeave={() => setHedef(null)} onDrop={(ev) => { ev.preventDefault(); birak(e); }}
                  className={cn("border-b border-border/70 first:rounded-t-2xl last:rounded-b-2xl last:border-0", hedef === e.id && "bg-tile ring-2 ring-navy ring-inset")}>
                  <button type="button" onClick={() => setEkipAcik((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; })} aria-expanded={acik}
                    className="grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-[inherit] px-3.5 py-2 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
                    <span aria-hidden className="grid size-7 place-items-center rounded-full text-xs font-semibold text-white" style={{ background: r }}>{basHarf(e.ad)}</span>
                    <span className="min-w-0">
                      <b className="block truncate text-sm font-medium">{e.ad}</b>
                      <span className="flex min-w-0 items-center gap-1 t-kucuk">
                        {I.length ? <Route className="size-3.5 shrink-0" aria-hidden /> : <Coffee className="size-3.5 shrink-0" aria-hidden />}
                        <span className="truncate">{I.length ? rota.join(" → ") : "boşta"}</span>{durum ? <span className="shrink-0 whitespace-nowrap" style={{ color: durum.c }}>· {durum.ad}</span> : null}
                      </span>
                    </span>
                    <span className="flex items-center gap-[3px]" role="img" aria-label={`${I.length} iş`}>
                      {Array.from({ length: 5 }, (_, k) => <i key={k} className="h-5 w-[9px] rounded-[3px]" style={{ background: k < I.length ? r : "var(--cubuk)" }} />)}
                      {I.length > 5 ? <span className="sayi ml-1 text-xs text-muted-foreground">+{I.length - 5}</span> : null}
                    </span>
                  </button>
                  {acik ? (
                    I.length ? (
                      <ol className="border-t border-border/70 bg-tile/60">
                        {I.map((x) => (
                          <li key={x.sid} draggable={planlar && !x.sahada} onDragStart={tut([x.sid])} onDragEnd={birakti}
                            className="grid grid-cols-[3px_minmax(0,1fr)_auto] items-center gap-x-2.5 border-b border-border/60 py-1.5 pr-2 last:border-0">
                            <i aria-hidden className="h-full min-h-9" style={{ background: r }} />
                            <span className="min-w-0">
                              <Link href={`/siparis/${x.sid}`} className="block truncate text-sm font-medium hover:underline"><span className="sayi text-primary">{x.no}</span> · {x.ad}</Link>
                              <span className="block truncate t-kucuk">{x.il} · {x.sahada ? `sahada ${gunAd(x.sahada)}'den beri` : x.randevu ? `${gunAd(x.randevu)}${x.bitis && x.bitis !== x.randevu ? ` – ${gunAd(x.bitis)}` : ""}` : "gün yok"}{x.asama !== "montaj" ? ` · ${DURUM[x.asama]?.ad ?? x.asama}` : ""}</span>
                              {x.detay ? <span className="block truncate t-kucuk" title={x.detay}>{x.detay}</span> : null}
                            </span>
                            <span className="flex items-center gap-0.5">
                              {kapatir && !planlar && x.asama === "montaj" && x.sahada ? <Islem gorunum="yesil" className="kucuk" baslik="Montajı Bitir" aciklama={`${x.no} teslim edildi olarak kapanır ve hakedişe düşer. Teslim tutanağı kapanışı engellemez; fotoğraf düğmesinden yüklenir.`} alanlar={[{ k: "ta", etiket: "Teslim Alan Kişi", zorunlu: true }]} onay="Montajı Kapat" islem={montajKapat.bind(null, x.sid)}><CheckCheck aria-hidden />Bitir</Islem> : null}
                              {planlar && (x.asama === "montaj" || x.asama === "sevk") ? <MontajBitti sade className="kucuk" sid={x.sid} no={x.no} ad={x.ad} sevk={x.asama === "sevk"} /> : null}
                              <details className="relative">
                                <summary aria-label={`${x.no} diğer işlemler`} className="grid size-8 cursor-pointer list-none place-items-center rounded-lg text-muted-foreground hover:bg-tile [&::-webkit-details-marker]:hidden"><ChevronDown className="size-4" aria-hidden /></summary>
                                <div className="absolute right-0 z-20 mt-1 grid grid-cols-1 w-60 gap-0.5 rounded-xl bg-card p-1.5 shadow-kabarik">
                                  {kapatir && x.asama === "montaj" ? <Link href={`/montaj/ziyaret/${x.sid}`} className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-tile"><PencilLine className="size-4" aria-hidden />Ziyaret yaz</Link> : null}
                                  {kapatir && !x.sahada && x.asama === "montaj" && x === ilk && ["onayli", "sahada", "muaf"].includes(x.saha ?? "") ? <Islem gorunum="hayalet" className="w-full justify-start px-2 ring-0 !font-normal" baslik="Sahaya Çıkar" aciklama={`${x.no} · ${e.ad} montaja başlıyor olarak işaretlenir.`} alanlar={[{ k: "gun", etiket: "Sahaya Çıkış Günü", tip: "date", ilk: bugun }]} onay="Sahaya Çıkar" islem={montajSahaya.bind(null, x.sid)}><Truck aria-hidden />Sahaya çıkar</Islem> : null}
                                  <Link href={`/siparis/${x.sid}#foto`} className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-tile"><Camera className="size-4" aria-hidden />Fotoğraf ve tutanak</Link>
                                  <Link href={`/saha?s=${x.sid}`} className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-tile"><HardHat className="size-4" aria-hidden />Saha dosyası{["onayli", "sahada", "muaf"].includes(x.saha ?? "") ? null : <span className="ml-auto t-kucuk text-late">onay yok</span>}</Link>
                                  {planlar && x.mid ? <Islem gorunum="hayalet" className="w-full justify-start px-2 ring-0 !font-normal" baslik="Montaj Masrafı" aciklama={`${x.no} · işe bağlı masraf. Yalnız yönetici ve montaj sorumlusu görür.`}
                                    alanlar={[{ k: "tur", etiket: "Masraf Türü", tip: "select", zorunlu: true, secenek: MASRAF }, { k: "tutar", etiket: "Tutar (TL)", zorunlu: true }, { k: "tarih", etiket: "Tarih", tip: "date", ilk: bugun }, { k: "aciklama", etiket: "Açıklama" }]} islem={montajMasraf.bind(null, x.mid)}><Receipt aria-hidden />Masraf ekle</Islem> : null}
                                  {planlar && !x.sahada && x.mid ? <Islem gorunum="hayalet" className="w-full justify-start px-2 ring-0 !font-normal" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad}: ekibi ya da sahaya çıkış gününü değiştir.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden />Ekibi ya da günü değiştir</Islem> : null}
                                </div>
                              </details>
                            </span>
                          </li>
                        ))}
                      </ol>
                    ) : <p className="border-t border-border/70 px-3.5 py-2 t-kucuk">{planlar ? "İşi ya da ili buraya sürükle" : "Atanmış iş yok"}</p>
                  ) : null}
                </article>
              );
            })}
          </div>
          <p className="mt-2 t-kucuk">Kutucuklar ekibin sırasındaki iş sayısı. Ekibe tıklayınca işleri ve işlemleri açılır.</p>
        </section>
      </div>
    </>
  );
}

"use client";
// Sevkiyat ekranı: bugün ne yüklenecek, hangi işe gün verilecek, üretimde ne kaldı. Arama üç listeye birden bakar.
// Gün verilecek işler topluca seçilir; ekip, sevk günü ve montaj hedefi tek seferde yazılır.
import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Search, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { EkipAd } from "@/components/ekip-ad";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { planaAl } from "@/lib/islem";
import { gunAdi, gunAy, gunEkle, gunSecenek, type Ekip } from "@/lib/plan-ortak";
import { cn } from "@/lib/utils";

export type SevkIs = {
  sid: number; no: string; bayi: string; il: string; ne: string; teslim: string; montajli: boolean;
  /** Yüklenmeyi bekleyen ve henüz hazır olmayan parça. */
  yuk: number; eksik: number; toplam: number; hazir: number; ekip: number | null; ekipAd: string; sevk: string | null; randevu: string | null; termin: string | null;
  onay: string | null; hazirGun: string | null;
};
export type PlanYuku = { sid: number; ekip: number; gun: string; yer: string };
export type Sekme = "yukle" | "gun" | "uretim";
const KUTU = "overflow-hidden rounded-lg border border-border bg-card", CIZGI = "border-t border-(--satir-cizgi)";
const IKINCIL = "dugme inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11";
const sade = (t: string) => t.toLocaleLowerCase("tr");

function Secim<T extends string>({ L, sec, ver, ad }: { L: { k: T; ad: React.ReactNode; etiket?: string }[]; sec: T | null; ver: (k: T) => void; ad: string }) {
  return <div role="group" aria-label={ad} className="flex flex-wrap gap-2">{L.map((x) => <button key={x.k} type="button" aria-pressed={sec === x.k} aria-label={x.etiket} onClick={() => ver(x.k)} className="dugme inline-flex max-w-full items-center rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy aria-pressed:border-foreground aria-pressed:shadow-[inset_0_0_0_1px_var(--foreground)]">{x.ad}</button>)}</div>;
}

/** Ekip, sevk günü ve montaj hedefi. Bilgisayarda sağ kutuda, telefonda alttan açılan pencerede aynısı durur. */
function PlanFormu({ isler, ekipler, yukler, bugun, onayGider, bitti }: { isler: SevkIs[]; ekipler: Ekip[]; yukler: PlanYuku[]; bugun: string; onayGider: boolean; bitti: () => void }) {
  const router = useRouter();
  const gunler = gunSecenek(bugun);
  const tekEkip = isler[0]?.ekip && isler.every((x) => x.ekip === isler[0].ekip) ? String(isler[0].ekip) : null;
  const [ekipS, setEkip] = useState<string | null>(null), [sevk, setSevk] = useState<string>(gunler.slice(1).find((g) => new Date(g.gun + "T00:00:00Z").getUTCDay())!.gun), [baska, setBaska] = useState(false);
  const [fark, setFark] = useState<"0" | "1" | "2" | "x">("1"), [hedefS, setHedef] = useState("");
  const [hata, setHata] = useState<string | null>(null), [bekliyor, baslat] = useTransition(), islem = useRef<string | null>(null);
  const ekip = ekipS ?? tekEkip, hedef = fark === "x" ? hedefS : /^\d{4}-/.test(sevk) ? gunEkle(sevk, +fark) : "";
  const secili = new Set(isler.map((x) => x.sid)), ayni = yukler.filter((y) => ekip && y.ekip === +ekip && y.gun === sevk && !secili.has(y.sid));
  const TARIH = "sayi h-10 rounded-md border border-input bg-card px-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm";
  const kaydet = () => baslat(async () => {
    setHata(null); islem.current ??= crypto.randomUUID();
    const r = await planaAl(isler.map((x) => x.sid), { ekip: ekip ?? "", sevk, randevu: hedef, islem: islem.current });
    islem.current = null;
    if (r.hata) { setHata(r.hata); router.refresh(); return; }
    toast.success(`${r.mesaj}: ${gunAy(sevk)} ${gunAdi(sevk)}`);
    bitti(); router.refresh();
  });
  return (
    <div className="grid grid-cols-1 gap-3.5">
      <div><p className="mb-1.5 text-muted-foreground">Sevk günü</p><Secim ad="Sevk günü" L={[...gunler.map((g) => ({ k: g.gun, ad: g.ad })), { k: "x", ad: "Başka gün" }]} sec={baska ? "x" : sevk} ver={(k) => { if (k === "x") setBaska(true); else { setBaska(false); setSevk(k); } }} />
        {baska ? <input type="date" aria-label="Sevk günü seç" min={bugun} value={sevk} onChange={(e) => setSevk(e.target.value)} className={cn(TARIH, "mt-2")} /> : null}</div>
      <div><p className="mb-1.5 text-muted-foreground">Ekip</p><Secim ad="Ekip" L={ekipler.map((e) => ({ k: String(e.id), ad: <EkipAd id={e.id} ad={e.ad} />, etiket: e.ad }))} sec={ekip} ver={setEkip} /></div>
      <div><p className="mb-1.5 text-muted-foreground">Montaj hedefi</p><Secim ad="Montaj hedefi" L={[{ k: "0", ad: "Aynı gün" }, { k: "1", ad: "Ertesi gün" }, { k: "2", ad: "2 gün sonra" }, { k: "x", ad: "Başka gün" }]} sec={fark} ver={setFark} />
        {fark === "x" ? <input type="date" aria-label="Montaj hedefi seç" min={sevk || bugun} value={hedefS} onChange={(e) => setHedef(e.target.value)} className={cn(TARIH, "mt-2")} /> : hedef ? <p className="mt-1.5 t-kucuk">{gunAy(hedef)} {gunAdi(hedef)}</p> : null}</div>
      {ayni.length ? <p className="rounded-md bg-tile px-3 py-2 text-muted-foreground">Bu ekibin o gün {ayni.length} işi daha var: {ayni.slice(0, 3).map((y) => y.yer).join(", ")}{ayni.length > 3 ? " ve diğerleri" : ""}.</p> : null}
      {hata ? <p role="alert" className="font-medium text-late">{hata}</p> : null}
      <button type="button" disabled={bekliyor || !isler.length || !ekip || !sevk || !hedef} onClick={kaydet} className="dugme min-h-11 rounded-md bg-foreground px-3 text-background outline-none hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40">{bekliyor ? "Kaydediliyor…" : !isler.length ? "Önce iş seç" : !ekip ? "Ekip seç" : `${isler.length} işi plana al${onayGider ? ", onaya gönder" : ""}`}</button>
    </div>
  );
}

const Eksik = ({ x }: { x: SevkIs }) => (x.eksik && x.yuk ? <span className="block font-medium text-late">{x.eksik} parça eksik, kısmi gider</span> : null);
const Ad = ({ x }: { x: SevkIs }) => <span className="min-w-0"><Link href={`/uretim/is/${x.sid}`} className="font-medium outline-none after:absolute after:inset-0 hover:underline focus-visible:ring-2 focus-visible:ring-navy">{x.bayi}</Link><span className="block t-kucuk"><span className="sayi text-primary">{x.no}</span>{x.il ? ` · ${x.il}` : ""}{x.ne ? ` · ${x.ne}` : ""}</span></span>;
const YukleDugme = ({ x, sade: s }: { x: SevkIs; sade?: boolean }) => <Link href={`/sevk/yukle/${x.sid}`} aria-label={`Yükle: ${x.no} ${x.bayi}`} className={cn("relative z-10 max-md:min-h-11", s ? IKINCIL : "dugme inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-foreground px-3 text-background outline-none hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2")}><Truck className="size-4" aria-hidden />Yükle</Link>;

export function SevkPano({ yukle, gunsuz, uretim, ekipler, yukler, bugun, ilkSekme, planlar, sevkEder, onayGider, baglar }: {
  yukle: SevkIs[]; gunsuz: SevkIs[]; uretim: SevkIs[]; ekipler: Ekip[]; yukler: PlanYuku[]; bugun: string; ilkSekme: Sekme; planlar: boolean; sevkEder: boolean; onayGider: boolean; baglar: { href: string; ad: string; n: number | null }[];
}) {
  const [sekme, setSekme] = useState<Sekme>(ilkSekme), [q, setQ] = useState(""), [duzen, setDuzen] = useState<"il" | "termin">("il");
  const [sec, setSec] = useState<Set<number>>(new Set()), [pencere, setPencere] = useState<"toplu" | number | null>(null);
  const ara = sade(q.trim());
  const suz = (L: SevkIs[]) => (ara ? L.filter((x) => sade(`${x.no} ${x.bayi} ${x.il} ${x.ne} ${x.ekipAd}`).includes(ara)) : L);
  const Y = suz(yukle), G = suz(gunsuz), U = suz(uretim);
  const gor = (s: Sekme) => (ara ? true : sekme === s);
  const secili = gunsuz.filter((x) => sec.has(x.sid));
  const degis = (L: SevkIs[]) => { const y = new Set(sec), hepsi = L.every((x) => y.has(x.sid)); for (const x of L) if (hepsi) y.delete(x.sid); else y.add(x.sid); setSec(y); };
  const temizle = () => { setSec(new Set()); setPencere(null); };
  const tek = typeof pencere === "number" ? [...yukle, ...gunsuz].filter((x) => x.sid === pencere) : secili;

  const yarin = gunEkle(bugun, 1);
  const gunGrup = useMemo(() => {
    const ad = (x: SevkIs): [string, string, string] => !x.sevk ? ["9", x.teslim, "gün gerekmez"] : x.sevk < bugun ? ["0", "Günü geçti", "gitmedi"] : [x.sevk, x.sevk === bugun ? "Bugün" : x.sevk === yarin ? "Yarın" : gunAdi(x.sevk), x.sevk <= yarin ? `${gunAy(x.sevk)} ${gunAdi(x.sevk)}` : gunAy(x.sevk)];
    return (L: SevkIs[]) => [...Map.groupBy(L, (x) => ad(x).join("|"))].map(([k, K]) => { const [sira, a, alt] = k.split("|"); return { k, sira, ad: a, alt, L: K }; }).sort((a, b) => a.sira.localeCompare(b.sira));
  }, [bugun, yarin]);
  const planGrup = duzen === "il" && !ara ? [...Map.groupBy(G, (x) => x.il || "İl yazılmamış")].map(([k, L]) => ({ k, L })).sort((a, b) => b.L.length - a.L.length || a.k.localeCompare(b.k, "tr")) : G.length ? [{ k: ara ? "Gün verilecek" : "Termine göre", L: G }] : [];
  const parca = (L: SevkIs[]) => L.reduce((a, x) => a + x.yuk, 0);
  const bosKutu = (t: string) => <p className={cn(KUTU, "px-4 py-10 text-center text-muted-foreground")}>{t}</p>;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full md:order-last md:ml-auto md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Sevkiyatta ara" placeholder="İstasyon, sipariş no, il" className="h-11 w-full rounded-md border border-border bg-card pr-10 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:h-10 md:text-sm [&::-webkit-search-cancel-button]:hidden" />
          {q ? <button type="button" aria-label="Aramayı temizle" onClick={() => setQ("")} className="absolute inset-y-0 right-0 grid w-10 place-items-center"><X className="size-4" aria-hidden /></button> : null}
        </div>
        <div role="group" aria-label="Görünüm" className="anahtar max-md:w-full">
          {([["yukle", "Yüklenecek", Y.length], ["gun", "Gün verilecek", G.length], ["uretim", "Üretimde", U.length]] as const).map(([k, ad, n]) => <button key={k} type="button" aria-pressed={!ara && sekme === k} onClick={() => { setSekme(k); setQ(""); }} className="anahtar-oge justify-center max-md:flex-1 max-md:gap-1 max-md:px-1.5">{ad}<span className="sayi text-xs opacity-60">{n}</span></button>)}
        </div>
        <nav aria-label="Diğer listeler" className="flex items-center gap-1">{baglar.map((b) => <Link key={b.href} href={b.href} className="dugme flex items-center gap-1.5 rounded-md px-2.5 text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11">{b.ad}{b.n !== null ? <span className="sayi text-xs">{b.n}</span> : null}</Link>)}</nav>
      </div>
      {ara && !Y.length && !G.length && !U.length ? bosKutu(`“${q.trim()}” için sevkiyatta iş yok.`) : null}

      {gor("yukle") && (Y.length || !ara) ? (
        <section aria-label="Yüklenecekler" className="mb-3 grid grid-cols-1 gap-3">
          {!Y.length ? bosKutu(gunsuz.length ? "Günü verilmiş yükleme yok. Gün verilecek işlerden seçip plana al." : "Yüklenecek iş yok.") : null}
          {gunGrup(Y).map((g) => (
            <div key={g.k} className={KUTU}>
              <p className="flex items-baseline gap-2 border-b border-border bg-tile px-3.5 py-2"><b className={cn("text-lg", g.sira === "0" && "text-late")}>{g.ad}</b><span className="text-muted-foreground">{g.alt}</span><span className="ml-auto t-kucuk">{g.L.length} iş, {parca(g.L)} parça</span></p>
              <ul>{g.L.map((x, i) => (
                <li key={x.sid} className={cn("relative flex items-center gap-3 px-3.5 py-2.5 hover:bg-tile md:grid md:grid-cols-[minmax(0,1fr)_200px_124px_210px] md:gap-4", i && CIZGI)}>
                  <span className="min-w-0 flex-1"><Ad x={x} />
                    <Eksik x={x} />{x.sevk && x.sevk < bugun ? <span className="block font-medium text-late">sevk {gunAy(x.sevk)}</span> : null}
                    <span className="mt-1 block md:hidden">{x.montajli ? <EkipAd id={x.ekip} ad={x.ekipAd} /> : null}</span></span>
                  <span className="max-md:hidden">{x.montajli ? <EkipAd id={x.ekip} ad={x.ekipAd} /> : <span className="text-muted-foreground">{x.teslim}</span>}{x.onay ? <span className="rozet ml-1 bg-warn-soft text-warn">{x.onay}</span> : null}</span>
                  <span className="t-kucuk max-md:hidden">{x.yuk ? `${x.yuk} parça` : "hazır parça yok"}{x.randevu ? <span className="block">montaj {gunAy(x.randevu)}</span> : null}</span>
                  <span className="relative z-10 flex shrink-0 gap-2 max-md:flex-col md:justify-end">
                    {sevkEder && x.yuk && !(x.montajli && !x.ekip) ? <YukleDugme x={x} /> : null}
                    {planlar && x.montajli && ((x.sevk && x.sevk < bugun) || !x.ekip) ? <button type="button" onClick={() => setPencere(x.sid)} className={IKINCIL}>{x.ekip ? "Gün değiştir" : "Ekip seç"}<span className="sr-only">: {x.no}</span></button> : null}
                  </span>
                </li>))}</ul>
            </div>))}
        </section>
      ) : null}

      {gor("gun") && (G.length || !ara) ? (
        <section aria-label="Gün verilecekler" className={cn("mb-3 grid grid-cols-1 items-start gap-3", planlar && "lg:grid-cols-[minmax(0,1fr)_330px]", planlar && secili.length && "max-lg:pb-24")}>
          <div className="grid min-w-0 grid-cols-1 gap-3">
            {!ara && G.length ? <div role="group" aria-label="Sıralama" className="flex items-center gap-2">{([["il", "İle göre"], ["termin", "Termine göre"]] as const).map(([k, ad]) => <button key={k} type="button" aria-pressed={duzen === k} onClick={() => setDuzen(k)} className="dugme rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy aria-pressed:border-foreground">{ad}</button>)}</div> : null}
            {!G.length ? bosKutu("Gün bekleyen hazır iş yok.") : null}
            {planGrup.map((g) => { const hepsi = g.L.every((x) => sec.has(x.sid)); return (
              <div key={g.k} className={KUTU}>
                <p className="flex items-center gap-3 border-b border-border bg-tile px-3.5 py-1.5">
                  {planlar ? <Kutucuk sec={hepsi} ad={`${g.k}: hepsini seç`} degis={() => degis(g.L)} /> : null}
                  <b className="text-lg">{g.k}</b><span className="ml-auto t-kucuk">{g.L.length} iş, {parca(g.L)} parça</span></p>
                <ul>{g.L.map((x, i) => { const s = sec.has(x.sid); return (
                  <li key={x.sid} className={cn("relative flex items-center gap-3 px-3.5 py-2 md:grid md:gap-4", planlar ? "md:grid-cols-[24px_minmax(0,1fr)_84px_124px_auto]" : "md:grid-cols-[minmax(0,1fr)_84px_124px_auto]", i && CIZGI, s ? "bg-navy-soft" : "hover:bg-tile")}>
                    {planlar ? <Kutucuk sec={s} ad={`${x.no} ${x.bayi} seç`} degis={() => degis([x])} genis /> : null}
                    <span className="min-w-0 flex-1"><span className="block font-medium">{x.bayi}</span><span className="block t-kucuk"><span className="sayi text-primary">{x.no}</span>{duzen === "il" && !ara ? "" : x.il ? ` · ${x.il}` : ""}{x.ne ? ` · ${x.ne}` : ""}</span><Eksik x={x} />{x.ekip ? <span className="mt-0.5 block"><EkipAd id={x.ekip} ad={x.ekipAd} /></span> : null}</span>
                    <span className="shrink-0 text-right t-kucuk md:text-left"><b className="sayi text-sm font-medium text-foreground">{x.yuk}</b> parça</span>
                    <span className="t-kucuk max-md:hidden">{x.termin ? `termin ${gunAy(x.termin)}` : "termin yok"}</span>
                    <span className="relative z-10 flex gap-2 md:justify-end">{sevkEder && x.ekip && x.yuk ? <YukleDugme x={x} sade /> : null}<Link href={`/uretim/is/${x.sid}`} className={cn(IKINCIL, "max-md:hidden")}>Aç<span className="sr-only">: {x.no}</span></Link></span>
                  </li>); })}</ul>
              </div>); })}
          </div>
          {planlar ? (
            <aside aria-label="Plana al" className={cn(KUTU, "overflow-visible p-4 max-lg:hidden lg:sticky lg:top-4")}>
              <p className="t-kucuk">{secili.length ? `${secili.length} iş seçildi, ${parca(secili)} parça` : "Soldan iş işaretle"}</p><h2 className="mb-3">Plana al</h2>
              <PlanFormu isler={secili} ekipler={ekipler} yukler={yukler} bugun={bugun} onayGider={onayGider} bitti={temizle} />
            </aside>) : null}
        </section>
      ) : null}

      {gor("uretim") && (U.length || !ara) ? (
        <section aria-label="Üretimde" className="mb-3">
          {!U.length ? bosKutu("Üretimi süren iş yok.") : (
            <div className={KUTU}>{ara ? <p className="border-b border-border bg-tile px-3.5 py-2"><b className="text-lg">Üretimde</b></p> : null}
              <ul>{U.map((x, i) => (
                <li key={x.sid} className={cn("relative flex items-center gap-3 px-3.5 py-2.5 hover:bg-tile md:grid md:grid-cols-[minmax(0,1fr)_150px_170px] md:gap-4", i && CIZGI)}><span className="min-w-0 flex-1"><Ad x={x} /></span>
                  <span className="t-kucuk max-md:hidden">{x.termin ? `termin ${gunAy(x.termin)}` : "termin yok"}</span>
                  <span className="shrink-0 text-right t-kucuk"><b className="sayi text-sm font-medium text-foreground">{x.hazir} / {x.toplam}</b> hazır{x.hazirGun ? <span className="block text-done">{gunAy(x.hazirGun)} hazır olur</span> : null}</span></li>))}</ul></div>)}
        </section>
      ) : null}

      {planlar && secili.length && gor("gun") ? (
        <div className="fixed inset-x-3 bottom-[calc(68px+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 rounded-lg bg-foreground py-2 pr-2 pl-4 text-background md:bottom-4 md:left-[calc(var(--menu-en)+1.5rem)] lg:hidden">
          <span className="min-w-0 flex-1"><b className="block">{secili.length} iş seçildi</b><span className="block truncate text-xs opacity-80">{[...new Set(secili.map((x) => x.il))].join(", ")} · {parca(secili)} parça</span></span>
          <button type="button" onClick={() => setSec(new Set())} className="dugme min-h-11 rounded-md px-3">Bırak</button>
          <button type="button" onClick={() => setPencere("toplu")} className="dugme min-h-11 rounded-md bg-background px-4 text-foreground">Plana al</button>
        </div>) : null}
      <Dialog open={pencere !== null && tek.length > 0} onOpenChange={(a) => { if (!a) setPencere(null); }}>
        <DialogContent initialFocus={false} className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-3 overflow-y-auto p-4 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-md">
          <div className="pr-9"><DialogTitle className="text-lg leading-snug font-semibold">{tek.length === 1 ? tek[0].bayi : `${tek.length} işi plana al`}</DialogTitle><DialogDescription className="t-kucuk">{tek.length === 1 ? `${tek[0].no} · ${tek[0].il}` : [...new Set(tek.map((x) => x.il))].join(", ")} · {parca(tek)} parça</DialogDescription></div>
          <PlanFormu key={String(pencere)} isler={tek} ekipler={ekipler} yukler={yukler} bugun={bugun} onayGider={onayGider} bitti={temizle} />
        </DialogContent>
      </Dialog>
    </>
  );
}

/** İşaret kutusu. `genis`: satırın her yerine dokununca işaretlenir. */
function Kutucuk({ sec, ad, degis, genis }: { sec: boolean; ad: string; degis: () => void; genis?: boolean }) {
  return <button type="button" role="checkbox" aria-checked={sec} aria-label={ad} onClick={degis} className={cn("grid size-6 min-h-0! shrink-0 place-items-center rounded border-[1.5px] outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-1", genis && "after:absolute after:inset-0", sec ? "border-foreground bg-foreground text-background" : "border-foreground/45 bg-card")}>{sec ? <Check className="size-4" strokeWidth={3} aria-hidden /> : null}</button>;
}

"use client";
// Üretim Planı ızgarası: satırlar bölüm, sütunlar Pazartesi–Cumartesi. Kart = bir kalemin bir bölümde aynı güne planlı parçaları.
// Kart sürüklenip kendi bölüm satırında bir güne bırakılınca kaç parça taşınacağı sorulur; havuza bırakılırsa plandan çıkar.
// Sürükleyemeyen (telefon, klavye) için kartta "Taşı" düğmesi aynı pencereyi açar.
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Boxes, CalendarArrowUp, PackagePlus, ChevronLeft, ChevronRight, ClockAlert, Gauge, Inbox, Search, TriangleAlert, Undo2, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { planTasi, stokIsiAc, stokIsiIptal, stoktanKarsila } from "@/lib/islem";
import { UrunSec, type Urun } from "@/components/urun-sec";
import { katHex } from "@/lib/satis";
import { cn } from "@/lib/utils";

export type PKart = { kalem_id: number; bolum_id: number; sira: number; plan_gun: string | null; siparis_id: number; no: string; katalog: string | null; termin: string | null; urun_kod: string | null; urun: string | null; adet: number; calisiyor: boolean; tur?: string; stok_bos?: number };
export type StokUrun = Urun & { eldeki: number };
export type PBolum = { id: number; ad: string; gunluk: number };
/** Bakım ya da arıza: saat, bölümün o günkü kapasitesinden düşer. */
export type PBakim = { bolum_id: number; gun: string; ad: string; saat: number; ariza: boolean };
type Risk = "gecikti" | "riskli" | "yolunda" | "yok";
type Tasima = { kart: PKart; hedef: string | null | undefined };

const anahtar = (k: PKart) => `${k.kalem_id}-${k.bolum_id}-${k.sira}-${k.plan_gun ?? "h"}`;
const GUN_AD = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const GUN_UZUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const GUN_YONE = ["Pazartesi'ye", "Salı'ya", "Çarşamba'ya", "Perşembe'ye", "Cuma'ya", "Cumartesi'ye"];
const gunYaz = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const ekle = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const urunAd = (s: string | null) => (s ?? "Ürün").toLocaleLowerCase("tr").replace(/(^|[\s(\/-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));
const RISK_RENK: Record<Risk, string> = { gecikti: "var(--late)", riskli: "var(--warn)", yolunda: "var(--done)", yok: "#9AA3AD" };
const RISK_AD: Record<Risk, string> = { gecikti: "termini geçti", riskli: "termin riski", yolunda: "yolunda", yok: "termin yok" };

export function PlanIzgara({ kartlar, bolumler, gunler, bugun, kayma, duzenler, stokUrun = [], bakim = [], makineSay = {} }: { bakim?: PBakim[]; makineSay?: Record<string, number>; kartlar: PKart[]; bolumler: PBolum[]; gunler: string[]; bugun: string; kayma: number; duzenler: boolean; stokUrun?: StokUrun[] }) {
  const router = useRouter();
  const [surukle, setSurukle] = useState<PKart | null>(null);
  const [hedef, setHedef] = useState<string | null>(null);
  const [tasi, setTasi] = useState<Tasima | null>(null);
  const [son, setSon] = useState<{ kalem: number; bolum: number; sira: number; kaynak: string | null; hedef: string | null; adet: number; ad: string } | null>(null);
  const [sekme, setSekme] = useState<"plansiz" | "devreden">("plansiz");
  const [bolumSec, setBolumSec] = useState(-1);
  const [ara, setAra] = useState("");
  const [bekliyor, baslat] = useTransition();
  const [stokAc, setStokAc] = useState(false);
  const ilk = gunler[0], sonGun = gunler[gunler.length - 1];
  const bolumAd = useMemo(() => new Map(bolumler.map((b) => [b.id, b.ad])), [bolumler]);

  // Siparişin tahmini bitişi: bütün açık adımları planlıysa en geç plan günü. Risk: termin geçti / tahmini terminden sonra / yakında ve planı eksik.
  const { risk, hata } = useMemo(() => {
    const sip = new Map<number, { termin: string | null; enGec: string | null; eksik: boolean }>();
    const kalem = new Map<number, PKart[]>();
    for (const k of kartlar) {
      if (k.tur === "stok") { kalem.set(k.kalem_id, [...(kalem.get(k.kalem_id) ?? []), k]); continue; }
      const s = sip.get(k.siparis_id) ?? { termin: k.termin, enGec: null, eksik: false };
      if (k.plan_gun) s.enGec = !s.enGec || k.plan_gun > s.enGec ? k.plan_gun : s.enGec; else s.eksik = true;
      sip.set(k.siparis_id, s);
      kalem.set(k.kalem_id, [...(kalem.get(k.kalem_id) ?? []), k]);
    }
    const yakin = ekle(bugun, 3);
    const risk = new Map<number, Risk>();
    for (const [id, s] of sip) risk.set(id, !s.termin ? "yok" : s.termin < bugun ? "gecikti" : (!s.eksik && s.enGec && s.enGec > s.termin) || (s.eksik && s.termin <= yakin) ? "riskli" : "yolunda");
    // Rota sırası hatası: aynı kalemin önceki bir adımı daha geç bir güne planlı.
    const hata = new Set<string>();
    for (const L of kalem.values()) for (const k of L) if (k.plan_gun && L.some((o) => o.sira < k.sira && o.plan_gun && o.plan_gun > k.plan_gun!)) hata.add(anahtar(k));
    return { risk, hata };
  }, [kartlar, bugun]);

  // Cumartesi yarım gündür. Bakımdaki makinenin payı düşer: 3 makineden biri 9 saatlik günde 3 saat bakımdaysa kapasite dokuzda bir azalır.
  const kap = (b: PBolum, gun: string) => {
    const tam = gunler.indexOf(gun) === 5 ? Math.max(1, Math.ceil(b.gunluk / 2)) : b.gunluk, sa = bakim.filter((x) => x.bolum_id === b.id && x.gun === gun).reduce((t, x) => t + x.saat, 0);
    return sa ? Math.max(1, Math.round(tam * (1 - Math.min(1, sa / 9 / (makineSay[b.id] ?? 1))))) : tam;
  };
  const hucre = useMemo(() => {
    const m = new Map<string, PKart[]>();
    for (const k of kartlar) if (k.plan_gun && k.plan_gun >= ilk && k.plan_gun <= sonGun) m.set(`${k.bolum_id}|${k.plan_gun}`, [...(m.get(`${k.bolum_id}|${k.plan_gun}`) ?? []), k]);
    for (const L of m.values()) L.sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id);
    return m;
  }, [kartlar, ilk, sonGun]);
  const dolu = (bid: number, gun: string) => (hucre.get(`${bid}|${gun}`) ?? []).reduce((a, k) => a + k.adet, 0);

  const plansiz = kartlar.filter((k) => !k.plan_gun), devreden = kartlar.filter((k) => k.plan_gun && k.plan_gun < ilk);
  const ileri = kartlar.filter((k) => k.plan_gun && k.plan_gun > sonGun).reduce((a, k) => a + k.adet, 0);
  const q = ara.trim().toLocaleLowerCase("tr");
  const havuz = (sekme === "plansiz" ? plansiz : devreden)
    .filter((k) => (bolumSec < 0 || k.bolum_id === bolumSec) && (!q || `${k.no} ${k.urun ?? ""} ${k.urun_kod ?? ""}`.toLocaleLowerCase("tr").includes(q)))
    .sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id || a.sira - b.sira);

  const haftaParca = [...hucre.values()].flat().reduce((a, k) => a + k.adet, 0);
  const haftaKap = bolumler.reduce((a, b) => a + gunler.reduce((x, g) => x + kap(b, g), 0), 0);
  const asan = bolumler.reduce((a, b) => a + gunler.filter((g) => dolu(b.id, g) > kap(b, g)).length, 0);
  const riskliSip = new Set(kartlar.filter((k) => risk.get(k.siparis_id) === "riskli" || risk.get(k.siparis_id) === "gecikti").map((k) => k.siparis_id)).size;

  function birak(bid: number | null, gun: string | null) {
    const k = surukle;
    setSurukle(null); setHedef(null);
    if (!k) return;
    if (gun === null) { if (k.plan_gun) setTasi({ kart: k, hedef: null }); return; }
    if (bid !== k.bolum_id) { toast.error(`Bu kart ${bolumAd.get(k.bolum_id) ?? "başka bölüm"} işi; yalnız kendi satırına bırakılır.`); return; }
    if (gun === k.plan_gun) return;
    setTasi({ kart: k, hedef: gun });
  }

  function gonder(k: PKart, hedefGun: string | null, adet: number) {
    baslat(async () => {
      const r = await planTasi({ kalem: k.kalem_id, bolum: k.bolum_id, sira: k.sira, kaynak: k.plan_gun, hedef: hedefGun, adet }, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      setSon({ kalem: k.kalem_id, bolum: k.bolum_id, sira: k.sira, kaynak: hedefGun, hedef: k.plan_gun, adet, ad: `${k.no} · ${urunAd(k.urun)}` });
      setTasi(null);
      toast.success(r.mesaj ?? "Planlandı");
      router.refresh();
    });
  }
  function geriAl() {
    if (!son) return;
    const s = son;
    baslat(async () => {
      const r = await planTasi({ kalem: s.kalem, bolum: s.bolum, sira: s.sira, kaynak: s.kaynak, hedef: s.hedef, adet: s.adet }, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      setSon(null);
      toast.success(`Geri alındı: ${s.ad}`);
      router.refresh();
    });
  }

  function stoktan(k: PKart, adet: number) {
    baslat(async () => {
      const r = await stoktanKarsila(k.kalem_id, adet, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      setTasi(null); setSon(null);
      toast.success(`${k.no}: ${r.mesaj}`);
      router.refresh();
    });
  }
  function iptalEt(k: PKart) {
    baslat(async () => {
      const r = await stokIsiIptal(k.siparis_id, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      setTasi(null); setSon(null);
      toast.success(`${k.no} iptal edildi`);
      router.refresh();
    });
  }

  const Kart = ({ k, havuzda }: { k: PKart; havuzda?: boolean }) => {
    const r = risk.get(k.siparis_id) ?? "yok", h = hata.has(anahtar(k)), stk = k.tur === "stok";
    return (
      <li draggable={duzenler} onDragStart={(e) => { setSurukle(k); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", anahtar(k)); }} onDragEnd={() => { setSurukle(null); setHedef(null); }}
        className={cn("group relative rounded-[10px] border border-border border-l-[3px] bg-card px-2.5 py-1.5 text-[13px] shadow-[0_1px_2px_rgb(0_0_0/0.05)]", duzenler && "cursor-grab active:cursor-grabbing", h && "bg-late-soft/40", surukle && anahtar(surukle) === anahtar(k) && "opacity-40")}
        style={{ borderLeftColor: h ? "var(--late)" : stk ? "#8A8F96" : katHex(k.katalog), ...(stk && !h ? { backgroundImage: "repeating-linear-gradient(135deg, #F4F3EF 0 6px, #FFFFFF 6px 12px)" } : {}) }}>
        <span className="flex items-center justify-between gap-2">
          {stk ? <span className="sayi inline-flex items-center gap-1 text-[12.5px] font-semibold whitespace-nowrap text-muted-foreground" title="Stok işi: bitince depoya girer"><Boxes className="size-3.5" aria-hidden />{k.no}</span>
            : <Link href={`/siparis/${k.siparis_id}`} className="sayi text-[12.5px] font-semibold whitespace-nowrap text-primary hover:underline" draggable={false}>{k.no}</Link>}
          <span className="flex items-center gap-1">
            {stk ? null : <span className="size-2 rounded-full" style={{ background: RISK_RENK[r] }} title={RISK_AD[r]} />}
            {duzenler ? (
              <button type="button" onClick={() => setTasi({ kart: k, hedef: undefined })} aria-label={`Taşı: ${k.no} ${urunAd(k.urun)}, ${bolumAd.get(k.bolum_id)}`}
                className="grid size-6 place-items-center rounded-md text-muted-foreground opacity-70 outline-none hover:bg-tile hover:opacity-100 focus-visible:ring-2 focus-visible:ring-navy">
                <CalendarArrowUp className="size-3.5" aria-hidden />
              </button>
            ) : null}
          </span>
        </span>
        <span className="block truncate font-medium" title={k.urun ?? undefined}>{urunAd(k.urun)}</span>
        <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 whitespace-nowrap"><Boxes className="size-3.5" aria-hidden /><b className="sayi font-medium text-foreground">{k.adet}</b> parça</span>
          {h ? <span className="inline-flex items-center gap-1 whitespace-nowrap text-late"><TriangleAlert className="size-3.5" aria-hidden />sıra hatası</span>
            : k.calisiyor ? <span className="whitespace-nowrap text-done">tezgâhta</span>
            : !stk && (k.stok_bos ?? 0) > 0 ? <span className="whitespace-nowrap rounded bg-done-soft px-1 text-[11px] font-medium text-done" title="Bu ürün depoda var; takvim düğmesinden stoktan karşılanabilir">depoda {k.stok_bos}</span> : null}
        </span>
        {havuzda ? <span className={cn("mt-0.5 block truncate text-xs text-muted-foreground", r === "gecikti" && "text-late", r === "riskli" && "text-warn")}>{bolumSec >= 0 ? "" : `${bolumAd.get(k.bolum_id) ?? ""} · `}{stk ? "stok için" : k.termin ? `termin ${gunYaz(k.termin)}` : "terminsiz"}{k.plan_gun ? ` · ${gunYaz(k.plan_gun)}'den` : ""}</span> : null}
      </li>
    );
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Hafta" className="flex h-10 items-center gap-1 rounded-[10px] bg-card px-1 ring-1 ring-border">
          <Link href={`/uretim/plan?h=${kayma - 1}`} aria-label="Önceki hafta" className="grid size-8 place-items-center rounded-lg hover:bg-tile"><ChevronLeft className="size-4" aria-hidden /></Link>
          <span className="px-2 text-sm font-medium">{gunYaz(ilk)} – {gunYaz(sonGun)}{kayma === 0 ? " · Bu Hafta" : ""}</span>
          <Link href={`/uretim/plan?h=${kayma + 1}`} aria-label="Sonraki hafta" className="grid size-8 place-items-center rounded-lg hover:bg-tile"><ChevronRight className="size-4" aria-hidden /></Link>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          {kayma !== 0 ? <Link href="/uretim/plan" className="inline-flex h-10 items-center rounded-[10px] bg-card px-3 text-sm ring-1 ring-border hover:bg-tile">Bu Haftaya Dön</Link> : null}
          {duzenler ? <Button variant="outline" className="h-10 px-3" onClick={() => setStokAc(true)}><PackagePlus aria-hidden />Stok İşi Ekle</Button> : null}
          {duzenler ? <Button variant="outline" className="h-10 px-3" disabled={!son || bekliyor} onClick={geriAl} title={son ? `Geri al: ${son.ad}` : "Geri alınacak hareket yok"}><Undo2 aria-hidden />Geri Al</Button> : null}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl bg-card px-4 py-2.5 text-sm shadow-kabarik-kucuk">
        <span>Bu hafta planlanan <b className="sayi font-medium">{haftaParca}</b> parça</span>
        <span>Kapasite <b className="sayi font-medium">%{haftaKap ? Math.round((100 * haftaParca) / haftaKap) : 0}</b> dolu</span>
        <span className="t-yan">Havuzda <b className="sayi font-medium text-foreground">{plansiz.reduce((a, k) => a + k.adet, 0)}</b> parça{ileri ? <> · sonraki haftalara <b className="sayi font-medium text-foreground">{ileri}</b></> : null}</span>
        <span className="ml-auto flex flex-wrap gap-2">
          {hata.size ? <span className="inline-flex items-center gap-1.5 rounded-lg bg-late-soft px-2.5 py-1 text-[13px] font-medium text-late"><TriangleAlert className="size-4" aria-hidden />{hata.size} rota sırası hatası</span> : null}
          {asan ? <span className="inline-flex items-center gap-1.5 rounded-lg bg-late-soft px-2.5 py-1 text-[13px] font-medium text-late"><Gauge className="size-4" aria-hidden />{asan} gün kapasiteyi aşıyor</span> : null}
          {riskliSip ? <span className="inline-flex items-center gap-1.5 rounded-lg bg-warn-soft px-2.5 py-1 text-[13px] font-medium text-warn"><ClockAlert className="size-4" aria-hidden />{riskliSip} işte termin riski</span> : null}
        </span>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-[236px_minmax(0,1fr)]">
        <aside aria-label="İş havuzu" onDragOver={(e) => { if (surukle?.plan_gun) { e.preventDefault(); setHedef("havuz"); } }} onDragLeave={() => setHedef(null)} onDrop={(e) => { e.preventDefault(); birak(null, null); }}
          className={cn("rounded-2xl bg-card p-3 shadow-kabarik-kucuk lg:sticky lg:top-3", hedef === "havuz" && "outline-2 outline-dashed outline-navy -outline-offset-4")}>
          <nav aria-label="Havuz" className="anahtar mb-2 flex">
            {([["plansiz", "Plansız", plansiz.length], ["devreden", "Devreden", devreden.length]] as const).map(([k, ad, n]) => (
              <button key={k} type="button" onClick={() => setSekme(k)} aria-current={sekme === k ? "true" : undefined} className="anahtar-oge flex-1 justify-center">{ad}<span className="sayi text-xs opacity-60">{n}</span></button>
            ))}
          </nav>
          <label className="mb-2 flex h-9 items-center gap-2 rounded-[10px] bg-yuz px-2.5 shadow-gomuk focus-within:ring-2 focus-within:ring-navy">
            <Search className="size-4 text-muted-foreground" aria-hidden /><span className="sr-only">Havuzda ara</span>
            <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="SIP, STK ya da ürün ara" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
          </label>
          <select value={bolumSec} onChange={(e) => setBolumSec(+e.target.value)} aria-label="Bölüm" className="mb-2 h-9 w-full rounded-[10px] bg-yuz px-2.5 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy">
            <option value={-1}>Bütün bölümler</option>
            {bolumler.map((b) => <option key={b.id} value={b.id}>{b.ad}</option>)}
          </select>
          {hedef === "havuz" ? <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-yuz px-2 py-1.5 text-xs"><Inbox className="size-3.5" aria-hidden />Bırak: plandan çıkar, havuza döner</p> : null}
          <ul className="grid max-h-[70vh] gap-1.5 overflow-y-auto pr-0.5">
            {havuz.length ? havuz.slice(0, 120).map((k) => <Kart key={anahtar(k)} k={k} havuzda />) : <li className="py-6 text-center t-yan">{sekme === "plansiz" ? "Planlanmamış iş yok." : "Geçen haftadan devreden iş yok."}</li>}
          </ul>
          {havuz.length > 120 ? <p className="mt-1.5 t-yan">İlk 120 kart · aramayla daralt</p> : null}
        </aside>

        <div className="overflow-x-auto rounded-2xl bg-card shadow-kabarik-kucuk">
          <div role="table" aria-label="Bölüm ve güne göre plan" className="grid min-w-[860px] grid-cols-[124px_repeat(6,minmax(0,1fr))]">
            <div role="columnheader" className="border-b border-r border-border/70 px-2.5 py-2 text-[13px] font-semibold">Bölüm</div>
            {gunler.map((g, i) => (
              <div key={g} role="columnheader" className={cn("flex items-center justify-between border-b border-r border-border/70 bg-yuz px-2.5 py-2 text-[13px] font-semibold", g === bugun && "bg-tile shadow-[inset_0_-2px_0_var(--navy)]")}>
                <span title={GUN_UZUN[i]}>{GUN_AD[i]}</span><span className="sayi font-medium text-muted-foreground">{gunYaz(g)}</span>
              </div>
            ))}
            {bolumler.map((b) => (
              <div key={b.id} role="row" className="contents">
                <div role="rowheader" className="border-b border-r border-border/70 px-2.5 py-2 text-[13px] font-medium">{b.ad}<span className="block text-xs font-normal text-muted-foreground">günde ~<span className="sayi">{b.gunluk}</span> adım</span></div>
                {gunler.map((g) => {
                  const L = hucre.get(`${b.id}|${g}`) ?? [], d = dolu(b.id, g), c = kap(b, g), oran = d / c, id = `${b.id}|${g}`;
                  const uygun = surukle && surukle.bolum_id === b.id;
                  return (
                    <div key={g} role="cell" aria-label={`${b.ad}, ${gunYaz(g)}: ${d} / ${c} adım`}
                      onDragOver={(e) => { if (surukle) { e.preventDefault(); e.dataTransfer.dropEffect = uygun ? "move" : "none"; setHedef(id); } }}
                      onDragLeave={() => setHedef((h) => (h === id ? null : h))} onDrop={(e) => { e.preventDefault(); birak(b.id, g); }}
                      className={cn("min-h-28 border-b border-r border-border/70 p-1.5", hedef === id && (uygun ? "bg-tile outline-2 outline-dashed outline-navy -outline-offset-4" : "bg-late-soft/40"), surukle && !uygun && "opacity-60")}>
                      <span className={cn("mb-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground", oran > 1 && "text-late")}>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-cubuk"><i className="block h-full rounded-full" style={{ width: `${Math.min(oran, 1) * 100}%`, background: oran > 1 ? "var(--late)" : oran > 0.8 ? "var(--warn)" : "var(--done)" }} /></span>
                        <span className="sayi">{d}/{c}</span>
                      </span>
                      {bakim.filter((x) => x.bolum_id === b.id && x.gun === g).map((x) => <Link key={x.ad} href="/makine?t=takvim" title={x.ad} className={cn("mb-1.5 flex items-center gap-1 rounded-md px-1.5 py-1 text-xs leading-tight hover:underline", x.ariza ? "bg-late-soft text-late" : "bg-warn-soft text-warn")}><Wrench className="size-3 shrink-0" aria-hidden /><span className="truncate">{x.ad}</span></Link>)}
                      <ul className="grid gap-1.5">{L.map((k) => <Kart key={anahtar(k)} k={k} />)}</ul>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 px-3 py-2.5 text-xs text-muted-foreground">
            {(["gecikti", "riskli", "yolunda"] as Risk[]).map((r) => <span key={r} className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: RISK_RENK[r] }} />{RISK_AD[r]}</span>)}
            <span>Çubuk: o gün planlanan parça adımı / bölümün son 4 haftadaki günlük hızı (süreler girilince saate döner)</span>
            {duzenler ? <span>Telefonda: kartın takvim düğmesi → gün ve adet seç</span> : <span>Planı yönetici ve üretim müdürü değiştirir</span>}
          </p>
        </div>
      </div>

      {tasi ? (
        <TasiPencere key={anahtar(tasi.kart) + String(tasi.hedef)} t={tasi} gunler={gunler} bolumAd={bolumAd.get(tasi.kart.bolum_id) ?? ""}
          kapasite={(g) => { const b = bolumler.find((x) => x.id === tasi.kart.bolum_id); return b ? { dolu: dolu(b.id, g), kap: kap(b, g) } : null; }}
          bekliyor={bekliyor} kapat={() => setTasi(null)} gonder={(g, n) => gonder(tasi.kart, g, n)} iptal={tasi.kart.tur === "stok" ? iptalEt : undefined}
          stoktan={tasi.kart.tur !== "stok" && (tasi.kart.stok_bos ?? 0) > 0 ? stoktan : undefined} />
      ) : null}
      {stokAc ? <StokPencere urunler={stokUrun} gunler={gunler} bugun={bugun} kapat={() => setStokAc(false)} /> : null}
    </>
  );
}

function TasiPencere({ t, gunler, bolumAd, kapasite, bekliyor, kapat, gonder, iptal, stoktan }: {
  t: Tasima; gunler: string[]; bolumAd: string; kapasite: (g: string) => { dolu: number; kap: number } | null; bekliyor: boolean; kapat: () => void; gonder: (g: string | null, adet: number) => void; iptal?: (k: PKart) => void; stoktan?: (k: PKart, adet: number) => void;
}) {
  const k = t.kart;
  const [adet, setAdet] = useState(k.adet);
  const [gun, setGun] = useState<string>(t.hedef === undefined ? (k.plan_gun ? "" : gunler[0]) : t.hedef ?? "havuz");
  const hedefGun = gun === "havuz" ? null : gun || null;
  const kp = hedefGun ? kapasite(hedefGun) : null;
  const bos = kp ? Math.max(0, kp.kap - kp.dolu) : 0;
  const gecerli = Number.isInteger(adet) && adet >= 1 && adet <= k.adet && gun !== "" && hedefGun !== k.plan_gun;
  const baslik = hedefGun ? `Kaç parça ${GUN_YONE[gunler.indexOf(hedefGun)] ?? gunYaz(hedefGun)}?` : gun === "havuz" ? "Kaç parça havuza dönsün?" : "Parçaları taşı";
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !bekliyor) kapat(); }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); if (gecerli) gonder(hedefGun, adet); }} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{baslik}</DialogTitle>
            <DialogDescription><span className="sayi font-semibold text-primary">{k.no}</span> · {urunAd(k.urun)} · {bolumAd}<br />Bu kartta <span className="sayi">{k.adet}</span> parça{k.plan_gun ? `, ${gunYaz(k.plan_gun)} gününde` : ", havuzda"}.</DialogDescription>
          </DialogHeader>
          {t.hedef === undefined ? (
            <label className="grid gap-1.5 text-sm font-medium">Gün
              <select value={gun} onChange={(e) => setGun(e.target.value)} required className="h-11 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                <option value="" disabled>Gün seç</option>
                {gunler.map((g, i) => <option key={g} value={g} disabled={g === k.plan_gun}>{GUN_UZUN[i]} · {gunYaz(g)}</option>)}
                {k.plan_gun ? <option value="havuz">Havuza geri al (plandan çıkar)</option> : null}
              </select>
            </label>
          ) : null}
          <div className="grid gap-2">
            <span className="text-sm font-medium">Parça adedi</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Azalt" onClick={() => setAdet((a) => Math.max(1, a - 1))}>−</Button>
              <input type="number" inputMode="numeric" min={1} max={k.adet} value={adet} onChange={(e) => setAdet(Math.round(+e.target.value))} aria-label="Parça adedi"
                className="sayi h-11 min-w-0 flex-1 rounded-xl bg-yuz text-center text-xl shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
              <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Artır" onClick={() => setAdet((a) => Math.min(k.adet, a + 1))}>+</Button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([["Yarısı", Math.max(1, Math.ceil(k.adet / 2))], ["Hepsi", k.adet], ...(kp ? [["Boş Kapasite Kadar", Math.max(1, Math.min(k.adet, bos))]] : [])] as [string, number][]).map(([ad, n]) => (
                <button key={ad} type="button" onClick={() => setAdet(n)} className={cn("h-9 rounded-lg text-[13px] ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy", adet === n ? "bg-navy text-white ring-navy" : "hover:bg-tile")}>{ad}</button>
              ))}
            </div>
          </div>
          {kp && hedefGun ? (
            <p className={cn("rounded-xl bg-yuz px-3 py-2 text-sm", kp.dolu + adet > kp.kap ? "text-late" : "text-muted-foreground")}>
              {bolumAd} {gunYaz(hedefGun)}: <span className="sayi">{kp.dolu} → {kp.dolu + (Number.isFinite(adet) ? adet : 0)}</span> / <span className="sayi">{kp.kap}</span> adım{kp.dolu + adet > kp.kap ? " · kapasiteyi aşıyor" : ""}
              {k.termin ? <> · termin <span className="sayi">{gunYaz(k.termin)}</span>{hedefGun > k.termin ? " (sonrasına düşüyor)" : ""}</> : null}
            </p>
          ) : null}
          {stoktan ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-done-soft px-3 py-2 text-sm">
              <span>Bu ürün depoda <b className="sayi">{k.stok_bos}</b> adet var. Üretmeden stoktan ver: parçalar sevke hazır olur.</span>
              <Button type="button" variant="outline" className="h-9 bg-card px-3" disabled={bekliyor || !(adet >= 1)}
                onClick={() => { const n = Math.min(adet, k.stok_bos ?? 0); if (confirm(`${k.no}: ${n} parça üretilmeden stoktan karşılansın mı? Depodan ${n} adet düşülecek.`)) stoktan(k, n); }}>
                Stoktan Karşıla ({Math.min(adet, k.stok_bos ?? 0)})
              </Button>
            </div>
          ) : null}
          <DialogFooter className="sm:justify-between">
            {iptal ? <Button type="button" variant="ghost" className="h-10 px-3 text-late hover:text-late" disabled={bekliyor} onClick={() => { if (confirm(`${k.no} stok işi iptal edilsin mi? Üretimine başlanmışsa iptal edilemez.`)) iptal(k); }}>Stok İşini İptal Et</Button> : <span />}
            <span className="flex gap-2">
              <Button type="button" variant="outline" className="h-10 px-4" onClick={kapat} disabled={bekliyor}>Vazgeç</Button>
              <Button type="submit" className="h-10 px-5" disabled={!gecerli || bekliyor}>{bekliyor ? "Kaydediliyor…" : gun === "havuz" ? "Havuza Al" : "Planla"}</Button>
            </span>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Stok işi ekleme: ürün (ortak ürün seçme penceresinden), adet, nereye (havuz ya da bu haftanın bir günü), not.
function StokPencere({ urunler, gunler, bugun, kapat }: { urunler: StokUrun[]; gunler: string[]; bugun: string; kapat: () => void }) {
  const router = useRouter();
  const [secAcik, setSecAcik] = useState(false);
  const [urun, setUrun] = useState<StokUrun | null>(null);
  const [adet, setAdet] = useState(10);
  const ilkGun = gunler.find((g) => g >= bugun) ?? gunler[0];
  const [gun, setGun] = useState<string>(ilkGun);
  const [not, setNot] = useState("");
  const [bekliyor, baslat] = useTransition();
  const gecerli = !!urun && Number.isInteger(adet) && adet >= 1 && adet <= 500;
  function gonder() {
    if (!urun) return;
    baslat(async () => {
      const r = await stokIsiAc({ urun: urun.id, adet, gun: gun === "havuz" ? null : gun, aciklama: not }, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Stok işi açıldı");
      kapat();
      router.refresh();
    });
  }
  return (
    <>
      <Dialog open={!secAcik} onOpenChange={(a) => { if (!a && !bekliyor && !secAcik) kapat(); }}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => { e.preventDefault(); if (gecerli) gonder(); }} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Stok İşi Ekle</DialogTitle>
              <DialogDescription>Müşterisiz üretim. Parçalar bitince ürün depo stoğuna girer; satışta ve hakedişte görünmez.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-1.5 text-sm font-medium">Ürün
              <button type="button" onClick={() => setSecAcik(true)} className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-yuz px-3 py-2 text-left text-base font-normal shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                {urun ? <span className="min-w-0"><span className="block truncate font-medium">{urunAd(urun.ad)}</span><span className="sayi text-xs text-muted-foreground">{urun.kod} · depoda {urun.eldeki}</span></span> : <span className="text-muted-foreground">Ürün seç</span>}
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </div>
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">Adet</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Azalt" onClick={() => setAdet((a) => Math.max(1, a - 1))}>−</Button>
                <input type="number" inputMode="numeric" min={1} max={500} value={adet} onChange={(e) => setAdet(Math.round(+e.target.value))} aria-label="Adet"
                  className="sayi h-11 min-w-0 flex-1 rounded-xl bg-yuz text-center text-xl shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
                <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Artır" onClick={() => setAdet((a) => Math.min(500, a + 1))}>+</Button>
              </div>
              {adet > 100 ? <span className="t-yan">100 adedin üstü tek parça olarak izlenir; plan günlere bölünemez.</span> : null}
            </div>
            <label className="grid gap-1.5 text-sm font-medium">İlk adım ne zaman
              <select value={gun} onChange={(e) => setGun(e.target.value)} className="h-11 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                {gunler.map((g, i) => <option key={g} value={g}>{GUN_UZUN[i]} · {gunYaz(g)}</option>)}
                <option value="havuz">Havuza at, sonra planlarım</option>
              </select>
            </label>
            <label className="grid gap-1.5 text-sm font-medium">Not (İsteğe Bağlı)
              <input value={not} onChange={(e) => setNot(e.target.value)} maxLength={500} placeholder="ör. boş haftada stok" className="h-11 rounded-xl bg-yuz px-3 text-base font-normal shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10 px-4" onClick={kapat} disabled={bekliyor}>Vazgeç</Button>
              <Button type="submit" className="h-10 px-5" disabled={!gecerli || bekliyor}>{bekliyor ? "Açılıyor…" : "Stok İşini Aç"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <UrunSec acik={secAcik} kapat={() => setSecAcik(false)} urunler={urunler} katalog={urun?.katalog ?? null} katalogDegisir onay="Seç"
        sec={(U) => { const u = U[0]; if (u) setUrun(urunler.find((x) => x.id === u.id) ?? null); setSecAcik(false); }} />
    </>
  );
}

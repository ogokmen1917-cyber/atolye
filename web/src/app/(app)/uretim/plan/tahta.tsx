"use client";
// Plan Tahtası: satırlar sipariş (açılınca kalemler), sütunlar iki haftanın iş günleri.
// Çubuk = siparişin bir bölümdeki planlı parçaları; rengi bölümün rengi, boyu planlı günler.
// Soldaki bekleyen sipariş tahtaya bırakılınca rotası kapasiteye göre yerleşir. Çubuk sürüklenince iş günü kadar kayar,
// sol listeye bırakılınca havuza döner. Sürükleyemeyen (iPad, klavye) çubuğa ya da siparişe dokunup pencereden yapar.
// Altta bölüm yükü ısı haritası; sürükleme sırasında o bölümün satırı öne çıkar.
import { Fragment, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronLeft, ChevronRight, Inbox, PackagePlus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { planToplu, stokIsiIptal, stoktanKarsila } from "@/lib/islem";
import { cubukTasi, isGunuKaydir, seritle, yerlestir, yukHesapla, type Tasi } from "@/lib/plan-tahta";
import { cn } from "@/lib/utils";
import { StokPencere, type StokUrun } from "./stok-pencere";

export type PKart = { kalem_id: number; bolum_id: number; sira: number; plan_gun: string | null; siparis_id: number; no: string; katalog: string | null; termin: string | null; urun_kod: string | null; urun: string | null; adet: number; calisiyor: boolean; tur?: string; stok_bos?: number };
export type PBolum = { id: number; kod: string; ad: string; gunluk: number };
/** Bakım ya da arıza: saat, bölümün o günkü kapasitesinden düşer. */
export type PBakim = { bolum_id: number; gun: string; ad: string; saat: number; ariza: boolean };
export type PSiparis = { id: number; no: string; termin: string | null; ic_termin: string | null; ad: string | null; stok: boolean };

const RENK = ["#7A1F33", "#2F6E8F", "#B5672A", "#4F7A3A", "#6B4FA0", "#A3832B", "#2E8577", "#B04A6B", "#5A6470", "#8A5A2B", "#3E5BA9", "#7C8B2E", "#9A3E3E"];
const renk = (b: number) => RENK[b % RENK.length];
const GUN = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const gunYaz = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const gunNo = (d: string) => new Date(d + "T12:00:00Z").getUTCDate();
const haftaGunu = (d: string) => GUN[new Date(d + "T12:00:00Z").getUTCDay()];
const urunAd = (s: string | null) => (s ?? "Ürün").toLocaleLowerCase("tr").replace(/(^|[\s(\/-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));
const SOL = 196, DW_EN_AZ = 56, SERIT = 20;

type Cubuk = { bolum: number; s: number; e: number; once: boolean; sonra: boolean; adet: number; kartlar: PKart[]; calisiyor: boolean };
type Surukle = { tip: "cubuk"; kartlar: PKart[]; bolum: number; tut: number } | { tip: "siparis"; sid: number };
type Pencere = { tip: "cubuk"; c: Cubuk; baslik: string; s: PSiparis } | { tip: "siparis"; s: PSiparis };

/** Kartları bölüme göre çubuklara toplar, sütun aralığına çevirir ve şeritlere dağıtır. */
function cubuklar(K: PKart[], gunler: string[]): (Cubuk & { serit: number })[] {
  const ilk = gunler[0], son = gunler[gunler.length - 1];
  const B = new Map<number, PKart[]>();
  for (const k of K) if (k.plan_gun) B.set(k.bolum_id, [...(B.get(k.bolum_id) ?? []), k]);
  const C: Cubuk[] = [];
  for (const [bolum, L] of B) {
    const g = L.map((k) => k.plan_gun!).sort();
    const idx = (d: string) => (d < ilk ? 0 : d > son ? gunler.length - 1 : Math.max(0, gunler.findIndex((x) => x >= d)));
    C.push({ bolum, s: idx(g[0]), e: idx(g[g.length - 1]), once: g[0] < ilk, sonra: g[g.length - 1] > son, adet: L.reduce((t, k) => t + k.adet, 0), kartlar: L, calisiyor: L.some((k) => k.calisiyor) });
  }
  C.sort((a, b) => a.s - b.s || Math.min(...a.kartlar.map((k) => k.sira)) - Math.min(...b.kartlar.map((k) => k.sira)));
  const S = seritle(C.map((c) => [c.s, c.e]));
  return C.map((c, i) => ({ ...c, serit: S[i] }));
}

export function PlanTahta({ kartlar, siparisler, bolumler, gunler, bugun, kayma, duzenler, stokUrun, bakim = [], makineSay = {} }: {
  kartlar: PKart[]; siparisler: PSiparis[]; bolumler: PBolum[]; gunler: string[]; bugun: string; kayma: number; duzenler: boolean; stokUrun: StokUrun[]; bakim?: PBakim[]; makineSay?: Record<number, number>;
}) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  const [acik, setAcik] = useState<Set<number>>(new Set());
  const [suruklenen, setSuruklenen] = useState<Surukle | null>(null);
  const [hedefSutun, setHedefSutun] = useState<number | null>(null);
  const [pencere, setPencere] = useState<Pencere | null>(null);
  const [stokAc, setStokAc] = useState(false);
  const tahta = useRef<HTMLDivElement>(null);
  // Gün sütunu genişliği tahtayı doldurur; dar ekranda en az DW_EN_AZ olur ve tahta yana kayar.
  const [DW, setDw] = useState(DW_EN_AZ);
  useEffect(() => {
    const el = tahta.current;
    if (!el) return;
    const o = new ResizeObserver(() => setDw(Math.max(DW_EN_AZ, Math.floor((el.clientWidth - SOL) / gunler.length))));
    o.observe(el);
    return () => o.disconnect();
  }, [gunler.length]);
  const hiz = useMemo(() => new Map(bolumler.map((b) => [b.id, b.gunluk])), [bolumler]);
  const bAd = useMemo(() => new Map(bolumler.map((b) => [b.id, b])), [bolumler]);
  const yuk = useMemo(() => yukHesapla(kartlar), [kartlar]);

  const sipKart = useMemo(() => {
    const M = new Map<number, PKart[]>();
    for (const k of kartlar) M.set(k.siparis_id, [...(M.get(k.siparis_id) ?? []), k]);
    return M;
  }, [kartlar]);
  const bekleyen = siparisler.filter((s) => sipKart.get(s.id)!.some((k) => !k.plan_gun))
    .sort((a, b) => (a.ic_termin ?? a.termin ?? "9").localeCompare(b.ic_termin ?? b.termin ?? "9"));
  const planli = siparisler.filter((s) => sipKart.get(s.id)!.some((k) => k.plan_gun));

  // Termine göre gruplar: hedef iç termin, yoksa müşteri termini.
  const haftaSonu = gunler[5], gelecekSonu = gunler[11];
  const grup = (s: PSiparis) => { const t = s.ic_termin ?? s.termin; return !t ? 4 : t < bugun ? 0 : t <= haftaSonu ? 1 : t <= gelecekSonu ? 2 : 3; };
  const GRUP = ["Gecikmiş", "Bu Hafta Bitecek", "Gelecek Hafta", "Daha Sonra", "Termini Yok"];
  const gruplar = GRUP.map((ad, i) => ({ ad, L: planli.filter((s) => grup(s) === i).sort((a, b) => (a.ic_termin ?? a.termin ?? "").localeCompare(b.ic_termin ?? b.termin ?? "")) })).filter((g) => g.L.length);

  function gonder(L: Tasi[], basari?: string) {
    if (!L.length) { toast.message("Değişecek bir şey yok."); return; }
    baslat(async () => {
      const r = await planToplu(L, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); router.refresh(); return; }
      toast.success(basari ?? r.mesaj ?? "Plan güncellendi");
      setPencere(null);
      router.refresh();
    });
  }
  function islet(f: () => Promise<{ hata?: string; mesaj?: string }>) {
    baslat(async () => {
      const r = await f();
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Tamam");
      setPencere(null);
      router.refresh();
    });
  }
  const stokIptal = (s: PSiparis) => { if (confirm(`${s.no} stok işi iptal edilsin mi? Üretimine başlanmışsa iptal edilemez.`)) islet(() => stokIsiIptal(s.id, crypto.randomUUID())); };
  const stoktan = (kalem: number, n: number, no: string) => { if (confirm(`${no}: ${n} parça üretilmeden stoktan karşılansın mı? Depodan ${n} adet düşülecek.`)) islet(() => stoktanKarsila(kalem, n, crypto.randomUUID())); };
  // Günün kapasitesi: Cumartesi yarım gün; bakımdaki makinenin payı düşer (3 makineden biri 9 saatlik günde 3 saat bakımdaysa dokuzda bir).
  const gunluk = (b: number, gun: string) => {
    const h = hiz.get(b) ?? 1, tam = new Date(gun + "T12:00:00Z").getUTCDay() === 6 ? Math.max(1, Math.ceil(h / 2)) : h;
    const sa = bakim.filter((x) => x.bolum_id === b && x.gun === gun).reduce((t, x) => t + x.saat, 0);
    return sa ? Math.max(1, Math.round(tam * (1 - Math.min(1, sa / 9 / (makineSay[b] ?? 1))))) : tam;
  };
  // Geçmiş güne bırakılan sipariş bugünden başlar.
  const siparisiYerlestir = (s: PSiparis, g: string) => { const gun = g < bugun ? bugun : g; if (g < bugun) toast.message("Geçmiş gün seçildi, bugünden başlatıldı."); gonder(yerlestir(kartlar, s.id, gun, gunluk), `${s.no} ${gunYaz(gun)} gününden başlayarak planlandı`); };
  const cubukKaydir = (K: PKart[], n: number | null) => gonder(cubukTasi(K, n));

  function sutun(x: number) {
    const r = tahta.current?.getBoundingClientRect();
    if (!r) return null;
    const i = Math.floor((x - r.left - SOL + (tahta.current?.scrollLeft ?? 0)) / DW);
    return i >= 0 && i < gunler.length ? i : null;
  }
  function birak(e: React.DragEvent) {
    e.preventDefault();
    const i = sutun(e.clientX), s = suruklenen;
    setSuruklenen(null); setHedefSutun(null);
    if (!s || i === null || !duzenler) return;
    if (s.tip === "siparis") { const sp = siparisler.find((x) => x.id === s.sid); if (sp) siparisiYerlestir(sp, gunler[i]); }
    else cubukKaydir(s.kartlar, i - s.tut);
  }
  const genislik = SOL + gunler.length * DW;
  const bugunI = gunler.indexOf(bugun);

  // Düz fonksiyon olarak çağrılır (bileşen değil): sürükleme sırasında satırlar yeniden kurulmasın, sürüklenen çubuk kopmasın.
  function satir({ s, K, baslik, alt, kalem, anahtar }: { s: PSiparis; K: PKart[]; baslik: React.ReactNode; alt?: React.ReactNode; kalem?: boolean; anahtar: string }) {
    const C = cubuklar(K, gunler);
    const seritSay = Math.max(1, ...C.map((c) => c.serit + 1));
    const t = (d: string | null) => (d && d >= gunler[0] && d <= gunler[gunler.length - 1] ? gunler.findIndex((x) => x >= d) : null);
    const it = t(s.ic_termin), mt = t(s.termin);
    return (
      <div key={anahtar} className={cn("relative flex border-b border-border/60", kalem ? "bg-tile/40" : "bg-card")} style={{ width: genislik, minHeight: seritSay * SERIT + 14 }}>
        <div className="sticky left-0 z-10 flex shrink-0 flex-col justify-center gap-0.5 border-r border-border/60 bg-inherit px-3 py-1.5" style={{ width: SOL }}>{baslik}{alt}</div>
        <div className="relative flex-1">
          {gunler.map((g, i) => <div key={g} aria-hidden className={cn("absolute inset-y-0 border-r border-border/40", i === 5 && "border-r-border", i === bugunI && "bg-navy-soft/50")} style={{ left: i * DW, width: DW }} />)}
          {it !== null ? <div aria-hidden title={`İç termin ${gunYaz(s.ic_termin!)}`} className="absolute inset-y-0 border-r-2 border-dashed border-navy" style={{ left: (it + 1) * DW - 2 }} /> : null}
          {mt !== null && s.termin !== s.ic_termin ? <div aria-hidden title={`Müşteri termini ${gunYaz(s.termin!)}`} className="absolute inset-y-0 border-r-2 border-late/70" style={{ left: (mt + 1) * DW - 2 }} /> : null}
          {C.map((c) => {
            const b = bAd.get(c.bolum);
            const ad = `${s.no} · ${b?.ad ?? "Bölüm"}`;
            return (
              <button key={c.bolum} type="button" draggable={duzenler && !bekliyor}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ad); setSuruklenen({ tip: "cubuk", kartlar: c.kartlar, bolum: c.bolum, tut: sutun(e.clientX) ?? c.s }); }}
                onDragEnd={() => { setSuruklenen(null); setHedefSutun(null); }}
                onClick={() => setPencere({ tip: "cubuk", c, baslik: ad, s })}
                aria-label={`${ad}: ${c.adet} parça, ${gunYaz(c.kartlar.map((k) => k.plan_gun!).sort()[0])} gününden`}
                className={cn("absolute flex items-center gap-1 overflow-hidden rounded-md px-1.5 text-xs font-medium text-white shadow-kabarik-kucuk outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-1",
                  duzenler && "cursor-grab active:cursor-grabbing", c.once && "rounded-l-none", c.sonra && "rounded-r-none")}
                style={{ left: c.s * DW + 3, width: (c.e - c.s + 1) * DW - 6, top: 7 + c.serit * SERIT, height: SERIT - 3, background: renk(c.bolum) }}>
                {c.once ? <ChevronLeft className="size-3 shrink-0" aria-hidden /> : null}
                <span className="truncate">{b?.kod ?? "?"} <span className="sayi opacity-85">{c.adet}</span></span>
                {c.calisiyor ? <span aria-hidden className="ml-auto size-1.5 shrink-0 rounded-full bg-white" /> : null}
                {c.sonra ? <ChevronRight className="ml-auto size-3 shrink-0" aria-hidden /> : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]">
      {/* Bekleyen siparişler: tahtaya sürüklenir; çubuk buraya bırakılırsa havuza döner. */}
      <aside data-tv-gizle aria-label="Bekleyen siparişler"
        onDragOver={(e) => { if (suruklenen?.tip === "cubuk") e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); const s = suruklenen; setSuruklenen(null); if (s?.tip === "cubuk") cubukKaydir(s.kartlar, null); }}
        className={cn("h-fit rounded-2xl bg-card p-3 shadow-kabarik-kucuk lg:sticky lg:top-24", suruklenen?.tip === "cubuk" && "ring-2 ring-dashed ring-navy")}>
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <h2 className="text-sm font-semibold">Bekleyen Siparişler <span className="sayi text-muted-foreground">{bekleyen.length}</span></h2>
          {duzenler ? <Button variant="outline" size="sm" className="h-8 px-2.5 text-sm" onClick={() => setStokAc(true)} aria-label="Stok İşi Ekle"><PackagePlus className="size-4" aria-hidden />Stok İşi</Button> : null}
        </div>
        {suruklenen?.tip === "cubuk" ? <p className="mb-2 rounded-lg bg-navy-soft px-2.5 py-2 text-sm text-navy">Buraya bırak: plandan çıkar, havuza döner.</p> : null}
        {bekleyen.length ? (
          <ul className="grid max-h-[60vh] gap-1.5 overflow-y-auto">
            {bekleyen.map((s) => {
              const K = sipKart.get(s.id)!.filter((k) => !k.plan_gun);
              const rota = [...new Map(K.sort((a, b) => a.sira - b.sira).map((k) => [k.bolum_id, k])).keys()];
              const t = s.ic_termin ?? s.termin;
              return (
                <li key={s.id}>
                  <button type="button" draggable={duzenler && !bekliyor}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.no); setSuruklenen({ tip: "siparis", sid: s.id }); }}
                    onDragEnd={() => { setSuruklenen(null); setHedefSutun(null); }}
                    onClick={() => setPencere({ tip: "siparis", s })}
                    className={cn("grid w-full gap-1 rounded-xl bg-yuz px-2.5 py-2 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy", duzenler && "cursor-grab")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="sayi text-sm font-semibold text-primary">{s.no}</span>
                      {t ? <span className={cn("sayi rounded-full px-1.5 text-xs", t < bugun ? "bg-late-soft text-late" : "text-muted-foreground")}>{gunYaz(t)}</span> : null}
                    </span>
                    <span className="truncate text-sm text-muted-foreground">{s.stok ? "Stok işi" : s.ad ?? urunAd(K[0]?.urun ?? null)}</span>
                    <span className="flex flex-wrap items-center gap-1">
                      {rota.map((b) => <span key={b} className="rounded px-1 text-xs font-medium text-white" style={{ background: renk(b) }}>{bAd.get(b)?.kod ?? "?"}</span>)}
                      <span className="sayi ml-auto text-xs text-muted-foreground">{K.reduce((t, k) => t + k.adet, 0)} adım</span>
                      {K.some((k) => (k.stok_bos ?? 0) > 0) ? <span className="w-full text-xs text-done">depoda {Math.max(...K.map((k) => k.stok_bos ?? 0))} var</span> : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="flex items-center gap-2 px-1 py-4 text-sm text-muted-foreground"><Inbox className="size-4" aria-hidden />Planlanmayı bekleyen sipariş yok.</p>}
      </aside>

      <section aria-label="Plan tahtası" className="min-w-0">
        <div data-tv-gizle className="mb-3 flex flex-wrap items-center gap-2">
          <div className="anahtar">
            <Link className="anahtar-oge" href={`/uretim/plan?h=${kayma - 1}`} aria-label="Önceki hafta"><ChevronLeft className="size-4" aria-hidden /></Link>
            <Link className="anahtar-oge" href="/uretim/plan" aria-current={kayma === 0 ? "true" : undefined}>Bu Hafta</Link>
            <Link className="anahtar-oge" href={`/uretim/plan?h=${kayma + 1}`} aria-label="Sonraki hafta"><ChevronRight className="size-4" aria-hidden /></Link>
          </div>
          <span className="t-yan">{gunYaz(gunler[0])} – {gunYaz(gunler[gunler.length - 1])}</span>
          <span className="ml-auto flex flex-wrap items-center gap-3 t-yan">
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 border-r-2 border-dashed border-navy" />İç termin</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 border-r-2 border-late/70" />Müşteri termini</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-foreground/60" />Üzerinde çalışılıyor</span>
          </span>
        </div>

        <div ref={tahta} className="overflow-x-auto rounded-2xl bg-card shadow-kabarik-kucuk"
          onDragOver={(e) => { if (!suruklenen || !duzenler) return; e.preventDefault(); const i = sutun(e.clientX); if (i !== hedefSutun) setHedefSutun(i); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHedefSutun(null); }}
          onDrop={birak}>
          {/* Gün başlığı */}
          <div className="sticky top-0 z-20 flex border-b border-border bg-card" style={{ width: genislik }}>
            <div className="sticky left-0 z-10 shrink-0 border-r border-border/60 bg-card px-3 py-2 text-sm font-medium text-muted-foreground" style={{ width: SOL }}>Sipariş</div>
            {gunler.map((g, i) => (
              <div key={g} className={cn("shrink-0 border-r border-border/40 py-1.5 text-center", i === 5 && "border-r-border", i === bugunI && "bg-navy text-white", hedefSutun === i && i !== bugunI && "bg-navy-soft")} style={{ width: DW }}>
                <div className={cn("text-xs", i === bugunI ? "text-white/80" : "text-muted-foreground")}>{haftaGunu(g)}</div>
                <div className="sayi text-sm font-semibold">{gunNo(g)}</div>
              </div>
            ))}
          </div>

          {gruplar.length ? gruplar.map((g) => (
            <Fragment key={g.ad}>
              <div className="sticky left-0 bg-tile px-3 py-1.5 text-sm font-semibold" style={{ width: genislik }}>
                <span className={cn(g.ad === "Gecikmiş" && "text-late")}>{g.ad}</span> <span className="sayi font-normal text-muted-foreground">{g.L.length}</span>
              </div>
              {g.L.map((s) => {
                const K = sipKart.get(s.id)!;
                const kalemler = [...new Map(K.map((k) => [k.kalem_id, k])).values()];
                const ac = acik.has(s.id);
                return (
                  <Fragment key={s.id}>
                    {satir({ anahtar: `s${s.id}`, s, K, baslik: (
                      <button type="button" onClick={() => setAcik((a) => { const n = new Set(a); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })} aria-expanded={ac}
                        className="flex min-w-0 items-center gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-navy">
                        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", !ac && "-rotate-90")} aria-hidden />
                        <span className="sayi text-sm font-semibold text-primary">{s.no}</span>
                        {K.some((k) => !k.plan_gun) ? <span className="rounded-full bg-warn-soft px-1.5 text-xs text-warn">kısmi</span> : null}
                      </button>
                    ), alt: <span className="truncate pl-[18px] text-xs text-muted-foreground">{s.stok ? "Stok işi" : s.ad ?? `${kalemler.length} kalem`}</span> })}
                    {ac ? kalemler.map((k) => (
                      satir({ anahtar: `k${k.kalem_id}`, kalem: true, s, K: K.filter((x) => x.kalem_id === k.kalem_id),
                        baslik: <span className="truncate pl-[18px] text-sm">{urunAd(k.urun)}</span>,
                        alt: <span className="sayi truncate pl-[18px] text-xs text-muted-foreground">{k.urun_kod}</span> })
                    )) : null}
                  </Fragment>
                );
              })}
            </Fragment>
          )) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground" style={{ width: genislik }}>Bu iki haftada planlı iş yok. Soldan bir siparişi bir güne bırak.</p>
          )}

          {/* Bölüm yükü: parça / günlük hız */}
          <div className="border-t-2 border-border" style={{ width: genislik }}>
            <div className="sticky left-0 px-3 pt-2 pb-1 text-sm font-semibold" style={{ width: SOL }}>Bölümlerde Yük</div>
            {bolumler.map((b) => {
              const one = suruklenen?.tip === "cubuk" && suruklenen.bolum === b.id;
              return (
                <div key={b.id} className={cn("flex items-center transition-[height]", one ? "h-9" : "h-6", suruklenen?.tip === "cubuk" && !one && "opacity-40")}>
                  <div className="sticky left-0 z-10 flex shrink-0 items-center gap-1.5 bg-card px-3 text-xs" style={{ width: SOL }}>
                    <span aria-hidden className="size-2.5 shrink-0 rounded-sm" style={{ background: renk(b.id) }} />
                    <span className="truncate">{b.ad}</span>
                    <span className="sayi ml-auto text-muted-foreground">{b.gunluk}/gün</span>
                  </div>
                  {gunler.map((g) => {
                    const n = yuk.get(`${b.id}|${g}`) ?? 0, c = gunluk(b.id, g), o = n / c;
                    const bk = bakim.filter((x) => x.bolum_id === b.id && x.gun === g);
                    return (
                      <div key={g} title={[`${b.ad} ${gunYaz(g)}: ${n} / ${c}`, ...bk.map((x) => x.ad)].join("\n")} className="relative flex h-full shrink-0 items-center justify-center p-0.5" style={{ width: DW }}>
                        <span className={cn("sayi flex size-full items-center justify-center rounded text-xs", o > 1 ? "bg-late text-white" : o > 0.8 ? "bg-warn-soft text-warn" : o > 0 ? "bg-done-soft text-done" : "text-muted-foreground/50")}>
                          {n ? (one ? `${n}/${c}` : n) : "·"}
                        </span>
                        {bk.length ? <Link href="/makine?t=takvim" aria-label={bk.map((x) => x.ad).join(", ")} className={cn("absolute top-0 right-0.5 grid size-4 place-items-center rounded-full", bk.some((x) => x.ariza) ? "bg-late text-white" : "bg-warn text-white")}><Wrench className="size-2.5" aria-hidden /></Link> : null}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <div className="h-2" />
          </div>
        </div>
        {!duzenler ? <p className="mt-2 t-yan">Planı yönetici ve üretim müdürü değiştirir.</p> : null}
      </section>

      {pencere?.tip === "cubuk" ? (
        <CubukPencere baslik={pencere.baslik} c={pencere.c} duzenler={duzenler} bekliyor={bekliyor} kapat={() => setPencere(null)} kaydir={(n) => cubukKaydir(pencere.c.kartlar, n)} iptal={pencere.s.stok ? () => stokIptal(pencere.s) : undefined} />
      ) : null}
      {pencere?.tip === "siparis" ? (
        <SiparisPencere s={pencere.s} K={sipKart.get(pencere.s.id) ?? []} gunler={gunler} bugun={bugun} duzenler={duzenler} bekliyor={bekliyor} kapat={() => setPencere(null)} planla={(g) => siparisiYerlestir(pencere.s, g)}
          iptal={pencere.s.stok ? () => stokIptal(pencere.s) : undefined} stoktan={(k, n) => stoktan(k, n, pencere.s.no)} />
      ) : null}
      {stokAc ? <StokPencere urunler={stokUrun} gunler={gunler} bugun={bugun} kapat={() => setStokAc(false)} /> : null}
    </div>
  );
}

function CubukPencere({ baslik, c, duzenler, bekliyor, kapat, kaydir, iptal }: { baslik: string; c: Cubuk; duzenler: boolean; bekliyor: boolean; kapat: () => void; kaydir: (n: number | null) => void; iptal?: () => void }) {
  const gunluk = new Map<string, number>();
  for (const k of c.kartlar) gunluk.set(k.plan_gun!, (gunluk.get(k.plan_gun!) ?? 0) + k.adet);
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !bekliyor) kapat(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{baslik}</DialogTitle>
          <DialogDescription>{c.adet} parça planlı. Kaydırınca hepsi aynı sayıda iş günü kayar (Pazar atlanır).</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1 text-sm">
          {[...gunluk].sort().map(([g, n]) => <li key={g} className="flex justify-between rounded-lg bg-yuz px-3 py-1.5"><span>{haftaGunu(g)} {gunYaz(g)}</span><span className="sayi">{n} parça</span></li>)}
        </ul>
        {duzenler ? (
          <DialogFooter className="grid grid-cols-2 gap-2 sm:grid-cols-2">
            <Button variant="outline" className="h-10" disabled={bekliyor} onClick={() => kaydir(-1)}><ChevronLeft className="size-4" aria-hidden />1 Gün Öne</Button>
            <Button variant="outline" className="h-10" disabled={bekliyor} onClick={() => kaydir(1)}>1 Gün Sonraya<ChevronRight className="size-4" aria-hidden /></Button>
            <Button variant="ghost" className="col-span-2 h-10 text-late hover:text-late" disabled={bekliyor} onClick={() => kaydir(null)}>Plandan Çıkar (Havuza Al)</Button>
            {iptal ? <Button variant="ghost" className="col-span-2 h-10 text-late hover:text-late" disabled={bekliyor} onClick={iptal}>Stok İşini İptal Et</Button> : null}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SiparisPencere({ s, K, gunler, bugun, duzenler, bekliyor, kapat, planla, iptal, stoktan }: {
  s: PSiparis; K: PKart[]; gunler: string[]; bugun: string; duzenler: boolean; bekliyor: boolean; kapat: () => void; planla: (g: string) => void; iptal?: () => void; stoktan: (kalem: number, n: number) => void;
}) {
  const secenek = gunler.filter((g) => g >= bugun);
  // Depoda karşılığı olan kalemler: parça sayısı, rotanın ilk adımındaki planlanmamış parça kadar.
  const depo = [...new Map(K.filter((k) => !k.plan_gun && (k.stok_bos ?? 0) > 0).sort((a, b) => a.sira - b.sira).map((k) => [k.kalem_id, k])).values()]
    .map((k) => ({ k, n: Math.min(k.stok_bos ?? 0, K.filter((x) => x.kalem_id === k.kalem_id && x.sira === k.sira && !x.plan_gun).reduce((t, x) => t + x.adet, 0)) }));
  const [gun, setGun] = useState(secenek[0] ?? isGunuKaydir(bugun, 1));
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !bekliyor) kapat(); }}>
      <DialogContent className="sm:max-w-sm">
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (duzenler) planla(gun); }}>
          <DialogHeader>
            <DialogTitle>{s.no} Planla</DialogTitle>
            <DialogDescription>Planlanmamış adımlar bu günden başlayarak rota sırasıyla, bölümlerin boş kapasitesine yerleşir.{s.ic_termin ?? s.termin ? ` Hedef: ${gunYaz((s.ic_termin ?? s.termin)!)}.` : ""}</DialogDescription>
          </DialogHeader>
          <label className="grid gap-1.5 text-sm font-medium">Başlangıç günü
            <select value={gun} onChange={(e) => setGun(e.target.value)} disabled={!duzenler} className="h-11 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
              {(secenek.length ? secenek : [gun]).map((g) => <option key={g} value={g}>{haftaGunu(g)} · {gunYaz(g)}</option>)}
            </select>
          </label>
          {duzenler ? depo.map(({ k, n }) => (
            <div key={k.kalem_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-done-soft px-3 py-2 text-sm">
              <span>{urunAd(k.urun)}: depoda <b className="sayi">{k.stok_bos}</b> var. Üretmeden ver, parçalar sevke hazır olur.</span>
              <Button type="button" variant="outline" className="h-9 bg-card px-3" disabled={bekliyor || n < 1} onClick={() => stoktan(k.kalem_id, n)}>Stoktan Karşıla ({n})</Button>
            </div>
          )) : null}
          <DialogFooter className="sm:justify-between">
            {duzenler && iptal ? <Button type="button" variant="ghost" className="h-10 px-3 text-late hover:text-late" disabled={bekliyor} onClick={iptal}>Stok İşini İptal Et</Button> : <span />}
            <span className="flex gap-2">
              <Button type="button" variant="outline" className="h-10 px-4" onClick={kapat} disabled={bekliyor}>Vazgeç</Button>
              {duzenler ? <Button type="submit" className="h-10 px-5" disabled={bekliyor}>{bekliyor ? "Planlanıyor…" : "Planla"}</Button> : null}
            </span>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

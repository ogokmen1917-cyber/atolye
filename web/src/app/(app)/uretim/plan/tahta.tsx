"use client";
// Plan Tahtası: satırlar sipariş (açılınca kalemler), sütunlar iki haftanın iş günleri.
// Çubuk = siparişin bir bölümdeki planlı parçaları; rengi bölümün rengi, boyu planlı günler.
// Soldaki bekleyen sipariş tahtaya bırakılınca rotası kapasiteye göre yerleşir. Çubuk sürüklenince iş günü kadar kayar,
// sol listeye bırakılınca havuza döner. Sürükleyemeyen (iPad, klavye) çubuğa ya da siparişe dokunup pencereden yapar.
// Altta bölüm yükü ısı haritası; sürükleme sırasında o bölümün satırı öne çıkar.
import { Fragment, useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCheck, ChevronDown, ChevronLeft, ChevronRight, Inbox, PackagePlus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { planOnayKaydir, planOnayKontrol, planOnayla, planToplu, stokIsiIptal, stoktanKarsila } from "@/lib/islem";
import { cubukTasi, isGunuKaydir, seritle, yerlestir, yukHesapla, type PlanKaydi, type Tasi } from "@/lib/plan-tahta";
import { cn } from "@/lib/utils";
import { StokPencere, type StokUrun } from "./stok-pencere";

export type PKart = { kalem_id: number; bolum_id: number; sira: number; plan_gun: string | null; siparis_id: number; no: string; katalog: string | null; termin: string | null; urun_kod: string | null; urun: string | null; adet: number; calisiyor: boolean; tur?: string; stok_bos?: number };
export type PBolum = { id: number; kod: string; ad: string; gunluk: number };
/** Bakım ya da arıza: saat, bölümün o günkü kapasitesinden düşer. */
export type PBakim = { bolum_id: number; gun: string; ad: string; saat: number; ariza: boolean };
export type PSiparis = { id: number; no: string; termin: string | null; ic_termin: string | null; ad: string | null; stok: boolean; /** Hazır ve toplam parça; satış listesinde yoksa boş. */ hazir?: number | null; toplam?: number | null; /** Onaylanmış planın hazır olacağı günü; onay yoksa boş. */ hazirGun?: string | null };

const RENK = ["#7A1F33", "#2F6E8F", "#B5672A", "#4F7A3A", "#6B4FA0", "#A3832B", "#2E8577", "#B04A6B", "#5A6470", "#8A5A2B", "#3E5BA9", "#7C8B2E", "#9A3E3E"];
const renk = (b: number) => RENK[b % RENK.length];
const GUN = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const gunYaz = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const gunNo = (d: string) => new Date(d + "T12:00:00Z").getUTCDate();
const haftaGunu = (d: string) => GUN[new Date(d + "T12:00:00Z").getUTCDay()];
const urunAd = (s: string | null) => (s ?? "Ürün").toLocaleLowerCase("tr").replace(/(^|[\s(\/-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));
const yol = (h: number, hafta: number) => { const q = [h ? `h=${h}` : "", hafta === 4 ? "g=4" : ""].filter(Boolean).join("&"); return q ? `/uretim/plan?${q}` : "/uretim/plan"; };
const SOL = 264, DW_EN_AZ = 44, SERIT = 24;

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

export function PlanTahta({ kartlar: kartlarS, siparisler, bolumler, gunler, bugun, kayma, duzenler, stokUrun, bakim = [], makineSay = {}, hafta = 2 }: {
  kartlar: PKart[]; siparisler: PSiparis[]; bolumler: PBolum[]; gunler: string[]; bugun: string; kayma: number; duzenler: boolean; /** Tahtanın gösterdiği hafta sayısı: 2 ya da 4. */ hafta?: number; stokUrun: StokUrun[]; bakim?: PBakim[]; makineSay?: Record<number, number>;
}) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  // Bırakılan çubuk sunucu cevabını beklemeden yerine oturur; sunucu reddederse sayfa yenilenir ve eski hali döner.
  const [kartlar, iyimser] = useOptimistic(kartlarS, (K: PKart[], L: Tasi[]) => {
    const Y = K.map((k) => ({ ...k }));
    for (const t of L) {
      const ayni = (k: PKart, gun: string | null) => k.kalem_id === t.kalem && k.bolum_id === t.bolum && k.sira === t.sira && k.plan_gun === gun;
      const kay = Y.find((k) => ayni(k, t.kaynak));
      if (!kay) continue;
      kay.adet -= t.adet;
      const hed = Y.find((k) => ayni(k, t.hedef));
      if (hed) hed.adet += t.adet; else Y.push({ ...kay, plan_gun: t.hedef, adet: t.adet, calisiyor: false });
    }
    return Y.filter((k) => k.adet > 0);
  });
  const [acik, setAcik] = useState<Set<number>>(new Set());
  const [suruklenen, setSuruklenen] = useState<Surukle | null>(null);
  // Sürüklerken hedef günün başlığı doğrudan boyanır; durum tutulmaz ki her gün değişiminde bütün tahta baştan çizilmesin.
  const hedefRef = useRef<number | null>(null);
  const setHedefSutun = (i: number | null) => {
    if (hedefRef.current === i) return;
    const hucre = (n: number | null) => (n === null ? null : tahta.current?.querySelector<HTMLElement>(`[data-gun="${n}"]`));
    hucre(hedefRef.current)?.classList.remove("hedef-gun"); hucre(i)?.classList.add("hedef-gun"); hedefRef.current = i;
  };
  const [pencere, setPencere] = useState<Pencere | null>(null);
  const [stokAc, setStokAc] = useState(false);
  const [hizli, setHizli] = useState<{ sid: number; gun: string } | null>(null); // karttaki "Planla": gün seçici o kartın içinde açılır
  const [yukAcik, setYukAcik] = useState(false);
  const [onayAc, setOnayAc] = useState(false);
  const [kaydi, setKaydi] = useState<PlanKaydi[] | null>(null);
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
      iyimser(L);
      const r = await planToplu(L, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); router.refresh(); return; }
      toast.success(basari ?? r.mesaj ?? "Plan güncellendi");
      setPencere(null);
      // Onaylı bir siparişin günü kaydıysa nedeni sorulur; yazılana kadar Sevkiyat eski günü görür.
      const kalemSip = new Map(kartlar.map((k) => [k.kalem_id, k.siparis_id]));
      const onayli = [...new Set(L.map((t) => kalemSip.get(t.kalem)).filter((id): id is number => id !== undefined && !!siparisler.find((x) => x.id === id)?.hazirGun))];
      if (onayli.length) { const K = await planOnayKontrol(onayli); if (K.length) setKaydi(K); }
      router.refresh();
    });
  }
  // Siparişin planına göre biteceği gün; planlanmamış adımı varsa boş.
  const sonGun = (K: PKart[]) => (K.length && K.every((k) => k.plan_gun) ? K.reduce((m, k) => (k.plan_gun! > m ? k.plan_gun! : m), "") : null);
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
  const baslangic = (() => { const L = gunler.filter((g) => g >= bugun); return L.length ? L : [isGunuKaydir(bugun, 1)]; })();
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
  const tasan = bolumler.flatMap((b) => gunler.filter((g) => (yuk.get(`${b.id}|${g}`) ?? 0) > gunluk(b.id, g)).slice(0, 1).map((g) => `${b.ad} ${new Date(g + "T12:00:00Z").toLocaleDateString("tr-TR", { weekday: "long", timeZone: "UTC" })}`));
  const enDolu = (() => { let e: [number, string] | null = null; for (const b of bolumler) for (const g of gunler) { if (g < bugun) continue; const n = yuk.get(`${b.id}|${g}`) ?? 0; if (!n) continue; const o = n / gunluk(b.id, g); if (!e || o > e[0]) e = [o, `${b.ad} ${gunYaz(g)} (${n}/${gunluk(b.id, g)})`]; } return e?.[1] ?? null; })();
  const gorBakim = bakim.filter((x) => gunler.includes(x.gun)).sort((a, b) => a.gun.localeCompare(b.gun));
  const ozet = `Bu ${hafta === 4 ? "dört" : "iki"} haftada ${planli.length} sipariş planlı, ${bekleyen.length} sipariş sırada bekliyor` + (tasan.length ? ` · ${tasan.slice(0, 2).join(", ")}${tasan.length > 2 ? ` ve ${tasan.length - 2} bölüm daha` : ""} kapasitenin üstünde` : " · kapasiteyi aşan gün yok");
  const genislik = SOL + gunler.length * DW;
  const bugunI = gunler.indexOf(bugun);

  // Düz fonksiyon olarak çağrılır (bileşen değil): sürükleme sırasında satırlar yeniden kurulmasın, sürüklenen çubuk kopmasın.
  function satir({ s, K, baslik, alt, kalem, ince, anahtar }: { s: PSiparis; K: PKart[]; baslik: React.ReactNode; alt?: React.ReactNode; kalem?: boolean; /** Açık siparişin özet satırı: çubuklar ince şerit, ayrıntı kalem satırlarında. */ ince?: boolean; anahtar: string }) {
    const C = cubuklar(K, gunler);
    const seritSay = Math.max(1, ...C.map((c) => c.serit + 1));
    const t = (d: string | null) => (d && d >= gunler[0] && d <= gunler[gunler.length - 1] ? gunler.findIndex((x) => x >= d) : null);
    const it = t(s.ic_termin), mt = t(s.termin);
    return (
      <div key={anahtar} className={cn("relative flex border-b border-(--satir-cizgi)", kalem ? "bg-card" : "bg-tile/50")} style={{ width: genislik, minHeight: kalem ? Math.max(34, seritSay * SERIT + 10) : Math.max(48, (ince ? 1 : seritSay) * SERIT + 14) }}>
        <div className="sticky left-0 z-10 flex shrink-0 flex-col justify-center gap-0.5 border-r border-border bg-inherit px-3 py-1.5" style={{ width: SOL }}>{baslik}{alt}</div>
        <div className="relative flex-1">
          {gunler.map((g, i) => <div key={g} aria-hidden className={cn("absolute inset-y-0 border-r border-(--satir-cizgi)", i % 6 === 5 && "border-r-border", i === bugunI && "bg-primary/5")} style={{ left: i * DW, width: DW }} />)}
          {it !== null ? <div aria-hidden title={`İç termin ${gunYaz(s.ic_termin!)}`} className="absolute inset-y-0 border-r-2 border-foreground" style={{ left: (it + 1) * DW - 2 }} /> : null}
          {mt !== null && s.termin !== s.ic_termin ? <div aria-hidden title={`Müşteri termini ${gunYaz(s.termin!)}`} className="absolute inset-y-0 border-r-2 border-late" style={{ left: (mt + 1) * DW - 2 }} /> : null}
          {C.map((c) => {
            const b = bAd.get(c.bolum);
            const ad = `${s.no} · ${b?.ad ?? "Bölüm"}`;
            return (
              <button key={c.bolum} type="button" draggable={duzenler && !bekliyor}
                onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", ad); setSuruklenen({ tip: "cubuk", kartlar: c.kartlar, bolum: c.bolum, tut: sutun(e.clientX) ?? c.s }); }}
                onDragEnd={() => { setSuruklenen(null); setHedefSutun(null); }}
                onClick={() => setPencere({ tip: "cubuk", c, baslik: ad, s })}
                aria-label={`${ad}: ${c.adet} parça, ${gunYaz(c.kartlar.map((k) => k.plan_gun!).sort()[0])} gününden`}
                title={`${ad}: ${c.adet} parça`}
                className={cn("absolute flex items-center gap-1 overflow-hidden rounded-[4px] px-1.5 text-xs font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-1",
                  duzenler && "cursor-grab active:cursor-grabbing", c.once && "rounded-l-none", c.sonra && "rounded-r-none", ince && "rounded-full px-0")}
                style={ince ? { left: c.s * DW + 3, width: (c.e - c.s + 1) * DW - 6, top: "calc(50% - 4px)", height: 8, background: renk(c.bolum) }
                  : { left: c.s * DW + 3, width: (c.e - c.s + 1) * DW - 6, top: (kalem ? 5 : 7) + c.serit * SERIT, height: SERIT - 4, background: renk(c.bolum) }}>
                {ince ? null : <>
                {c.once ? <ChevronLeft className="size-3 shrink-0" aria-hidden /> : null}
                <span className="sayi truncate">{b?.kod ?? "?"} <span className="opacity-85">{c.adet}</span></span>
                {c.calisiyor ? <span aria-hidden className="ml-auto size-1.5 shrink-0 rounded-full bg-white" /> : null}
                {c.sonra ? <ChevronRight className="ml-auto size-3 shrink-0" aria-hidden /> : null}
                </>}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[292px_minmax(0,1fr)]">
      {/* Bekleyen siparişler: tahtaya sürüklenir; çubuk buraya bırakılırsa havuza döner. */}
      <aside data-tv-gizle aria-label="Bekleyen siparişler"
        onDragOver={(e) => { if (suruklenen?.tip === "cubuk") e.preventDefault(); }}
        onDrop={(e) => { e.preventDefault(); const s = suruklenen; setSuruklenen(null); if (s?.tip === "cubuk") cubukKaydir(s.kartlar, null); }}
        className={cn("h-fit rounded-lg border bg-card p-3 lg:sticky lg:top-24", suruklenen?.tip === "cubuk" && "ring-2 ring-dashed ring-navy")}>
        <div className="flex items-center justify-between gap-2 px-1 pb-2">
          <h2 className="text-sm font-semibold whitespace-nowrap">Bekleyenler <span className="sayi font-normal text-muted-foreground">{bekleyen.length}</span></h2>
          {duzenler ? <Button variant="outline" size="sm" className="h-8 px-2.5 text-sm" onClick={() => setStokAc(true)} aria-label="Stok İşi Ekle"><PackagePlus className="size-4" aria-hidden />Stok İşi</Button> : null}
        </div>
        {suruklenen?.tip === "cubuk" ? <p className="mb-2 rounded-lg bg-navy-soft px-2.5 py-2 text-sm text-navy">Buraya bırak: plandan çıkar, havuza döner.</p> : null}
        {bekleyen.length ? (
          <ul className="grid grid-cols-1 max-h-[60vh] gap-1.5 overflow-y-auto">
            {bekleyen.map((s) => {
              const K = sipKart.get(s.id)!.filter((k) => !k.plan_gun);
              const rota = [...new Map(K.sort((a, b) => a.sira - b.sira).map((k) => [k.bolum_id, k])).keys()];
              const t = s.ic_termin ?? s.termin;
              return (
                <li key={s.id} className="overflow-hidden rounded-md border border-(--satir-cizgi) bg-card">
                  <button type="button" draggable={duzenler && !bekliyor}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", s.no); setSuruklenen({ tip: "siparis", sid: s.id }); }}
                    onDragEnd={() => { setSuruklenen(null); setHedefSutun(null); }}
                    onClick={() => setPencere({ tip: "siparis", s })}
                    className={cn("grid w-full gap-0.5 px-2.5 py-2 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset", duzenler && "cursor-grab")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="sayi text-sm font-medium text-primary">{s.no}</span>
                      {t ? <span className={cn("sayi rozet", t < bugun ? "bg-late-soft text-late" : "text-muted-foreground")}>{gunYaz(t)}</span> : null}
                    </span>
                    <span className="truncate text-sm font-medium">{s.stok ? "Stok işi" : s.ad ?? urunAd(K[0]?.urun ?? null)}</span>
                    <span className="flex flex-wrap items-center gap-1">
                      <span className="text-xs text-muted-foreground" title={rota.map((b) => bAd.get(b)?.ad ?? "?").join(" → ")}><span className="sayi">{K.reduce((t, k) => t + k.adet, 0)}</span> adım · <span className="sayi">{rota.length}</span> bölüm</span>
                      {K.some((k) => (k.stok_bos ?? 0) > 0) ? <span className="w-full text-xs text-done">depoda {Math.max(...K.map((k) => k.stok_bos ?? 0))} var</span> : null}
                    </span>
                  </button>
                  {duzenler ? (hizli?.sid === s.id ? (() => {
                    const bit = yerlestir(kartlar, s.id, hizli.gun, gunluk).reduce((m, x) => (x.hedef && x.hedef > m ? x.hedef : m), ""), gec = !!t && !!bit && bit > t;
                    return (
                      <form className="grid grid-cols-1 gap-1.5 border-t border-(--satir-cizgi) bg-tile px-2.5 py-2" onSubmit={(e) => { e.preventDefault(); siparisiYerlestir(s, hizli.gun); setHizli(null); }}>
                        <label className="grid grid-cols-1 gap-1 text-xs font-medium">Hangi gün başlasın?
                          <select autoFocus value={hizli.gun} onChange={(e) => setHizli({ sid: s.id, gun: e.target.value })} aria-label={`${s.no} başlangıç günü`} className="h-[34px] rounded-[9px] border border-border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-navy">
                            {baslangic.map((g) => <option key={g} value={g}>{haftaGunu(g)} · {gunYaz(g)}</option>)}
                          </select>
                        </label>
                        {bit ? <p className={cn("text-xs", gec ? "text-late" : "text-muted-foreground")}>Tahmini bitiş <b className="sayi font-medium text-foreground">{gunYaz(bit)}</b>{t ? (gec ? ` · termini (${gunYaz(t)}) aşıyor` : ` · termine (${gunYaz(t)}) yetişir`) : ""}</p> : null}
                        <span className="flex gap-1.5"><Button type="submit" className="h-[34px] flex-1 px-3" disabled={bekliyor}>Planla</Button><Button type="button" variant="outline" className="h-[34px] bg-card px-3" onClick={() => setHizli(null)}>Vazgeç</Button></span>
                      </form>
                    );
                  })() : (
                    <button type="button" disabled={bekliyor} onClick={() => setHizli({ sid: s.id, gun: baslangic[0] })} aria-label={`${s.no} planla`}
                      className="dugme flex w-full items-center justify-center border-t border-(--satir-cizgi) outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">Planla</button>
                  )) : null}
                </li>
              );
            })}
          </ul>
        ) : <p className="flex items-center gap-2 px-1 py-4 text-sm text-muted-foreground"><Inbox className="size-4" aria-hidden />Planlanmayı bekleyen sipariş yok.</p>}
        {duzenler && bekleyen.length ? <p className="mt-2 border-t border-(--satir-cizgi) px-1 pt-2 t-kucuk">Planla de, günü seç; rota bölüm kapasitesine göre kendiliğinden dizilir. İstersen siparişi güne sürükle.</p> : null}
      </aside>

      <section aria-label="Plan tahtası" className="min-w-0">
        <div data-tv-gizle className="mb-3 flex flex-wrap items-center gap-2">
          <div className="anahtar">
            <Link className="anahtar-oge" href={yol(kayma - 1, hafta)} aria-label="Önceki hafta"><ChevronLeft className="size-4" aria-hidden /></Link>
            <Link className="anahtar-oge" href={yol(0, hafta)} aria-current={kayma === 0 ? "true" : undefined}>Bu Hafta</Link>
            <Link className="anahtar-oge" href={yol(kayma + 1, hafta)} aria-label="Sonraki hafta"><ChevronRight className="size-4" aria-hidden /></Link>
          </div>
          <span className="sayi text-sm">{gunYaz(gunler[0])} – {gunYaz(gunler[gunler.length - 1])}</span>
          <nav aria-label="Görünen süre" className="anahtar">
            <Link className="anahtar-oge" href={yol(kayma, 2)} aria-current={hafta === 2 ? "true" : undefined}>2 Hafta</Link>
            <Link className="anahtar-oge" href={yol(kayma, 4)} aria-current={hafta === 4 ? "true" : undefined}>4 Hafta</Link>
          </nav>
          {duzenler && planli.length ? <Button variant="default" className="bg-foreground text-background hover:bg-foreground/90" onClick={() => setOnayAc(true)}><CheckCheck aria-hidden />Planı Onayla</Button> : null}
          <span className="ml-auto flex flex-wrap items-center gap-3 t-kucuk">
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 border-r-2 border-foreground" />İç termin</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="h-3 border-r-2 border-late" />Müşteri termini</span>
            <span className="flex items-center gap-1.5"><span aria-hidden className="size-1.5 rounded-full bg-foreground/60" />Üzerinde çalışılıyor</span>
          </span>
        </div>

        <p className="mb-2 t-yan" data-tv-gizle>{ozet}</p>
        <div ref={tahta} className="overflow-x-auto rounded-lg border bg-card"
          onDragOver={(e) => { if (!suruklenen || !duzenler) return; e.preventDefault(); setHedefSutun(sutun(e.clientX)); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setHedefSutun(null); }}
          onDrop={birak}>
          {/* Gün başlığı */}
          <div className="sticky top-0 z-20 flex border-b border-foreground bg-card" style={{ width: genislik }}>
            <div className="sticky left-0 z-10 flex shrink-0 items-end border-r border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground" style={{ width: SOL }}>Sipariş / Kalem</div>
            {gunler.map((g, i) => (
              <div key={g} className={cn("cetvel shrink-0 border-r border-(--satir-cizgi) pt-1.5 pb-2 text-center", i % 6 === 5 && "border-r-border", i === bugunI && "bg-navy bg-none text-white")} data-gun={i} style={{ width: DW }}>
                <div className={cn("text-xs", i === bugunI ? "text-white/80" : "text-muted-foreground")}>{haftaGunu(g)}</div>
                <div className="sayi text-sm font-medium">{gunNo(g)}</div>
              </div>
            ))}
          </div>

          {gruplar.length ? gruplar.map((g) => (
            <Fragment key={g.ad}>
              <div className="sticky left-0 border-b border-(--satir-cizgi) bg-card px-3 py-1.5 text-xs font-semibold" style={{ width: genislik }}>
                <span className={cn(g.ad === "Gecikmiş" && "text-late")}>{g.ad}</span> <span className="sayi font-normal text-muted-foreground">{g.L.length}</span>
              </div>
              {g.L.map((s) => {
                const K = sipKart.get(s.id)!;
                const kalemler = [...new Map(K.map((k) => [k.kalem_id, k])).values()];
                const ac = acik.has(s.id);
                return (
                  <Fragment key={s.id}>
                    {satir({ anahtar: `s${s.id}`, s, K, ince: ac, baslik: (
                      <button type="button" onClick={() => setAcik((a) => { const n = new Set(a); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })} aria-expanded={ac}
                        className="flex w-full min-w-0 items-center gap-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-navy">
                        <ChevronDown className={cn("size-3.5 shrink-0 text-muted-foreground transition-transform", !ac && "-rotate-90")} aria-hidden />
                        <span className="sayi text-sm font-medium text-primary">{s.no}</span>
                        {K.some((k) => !k.plan_gun) ? <span className="rozet bg-warn-soft text-warn">kısmi</span> : null}
                        {s.hazirGun ? (sonGun(K) === s.hazirGun ? <span className="rozet bg-done-soft text-done" title={`Plan onaylı, hazır olacağı gün ${gunYaz(s.hazirGun)}`}>onaylı</span> : <span className="rozet bg-warn-soft text-warn" title={`Onaylı gün ${gunYaz(s.hazirGun)}; plan değişti, yeniden onay bekliyor`}>değişti</span>) : null}
                        {s.toplam ? <span className="sayi ml-auto pl-2 t-kucuk whitespace-nowrap">{s.hazir ?? 0}/{s.toplam} parça</span> : null}
                      </button>
                    ), alt: <>
                      <span className="truncate pl-[18px] text-sm font-medium">{s.stok ? "Stok işi" : s.ad ?? `${kalemler.length} kalem`}</span>
                      {s.toplam ? <span aria-hidden className="ml-[18px] block h-[3px] rounded-full bg-(--satir-cizgi)"><span className="block h-[3px] rounded-full bg-done" style={{ width: `${Math.min(100, ((s.hazir ?? 0) / s.toplam) * 100)}%` }} /></span> : null}
                    </> })}
                    {ac ? kalemler.map((k) => (
                      satir({ anahtar: `k${k.kalem_id}`, kalem: true, s, K: K.filter((x) => x.kalem_id === k.kalem_id),
                        baslik: <span className="flex min-w-0 items-baseline gap-2 pl-[18px]"><span className="truncate text-sm" title={`${urunAd(k.urun)} · ${k.urun_kod ?? ""}`}>{urunAd(k.urun)}</span><span className="sayi ml-auto shrink-0 t-kucuk">{k.urun_kod}</span></span> })
                    )) : null}
                  </Fragment>
                );
              })}
            </Fragment>
          )) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground" style={{ width: genislik }}>Bu iki haftada planlı iş yok. Soldan bir siparişi bir güne bırak.</p>
          )}

          {/* Bölüm yükü: parça / günlük hız */}
          <div className="border-t border-foreground" style={{ width: genislik }}>
            <div className="sticky left-0 flex items-baseline gap-2 px-3 pt-2.5 pb-1.5" style={{ width: "min(100%, 760px)" }}><h2 className="text-sm font-semibold">Bölüm Yükü</h2><span className={cn("t-kucuk truncate", tasan.length && "text-late")}>{tasan.length ? `Kapasiteyi aşıyor: ${tasan.slice(0, 2).join(", ")}${tasan.length > 2 ? ` ve ${tasan.length - 2} bölüm daha` : ""}` : enDolu ? `Kapasiteyi aşan gün yok · en dolu ${enDolu}` : "Kapasiteyi aşan gün yok"}</span>
              <button type="button" aria-expanded={yukAcik} onClick={() => setYukAcik(!yukAcik)} className="ml-auto shrink-0 rounded-[6px] px-1.5 text-sm font-medium text-navy outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">{yukAcik ? "Gizle" : `${bolumler.length} bölümü göster`}</button></div>
            {!yukAcik && gorBakim.length ? <p className="sticky left-0 flex flex-wrap items-center gap-1.5 px-3 pb-2 text-sm" style={{ width: "min(100%, 760px)" }}><span className="t-kucuk">Bu günlerde kapasiteyi düşüren bakım ve arıza:</span>
              {gorBakim.slice(0, 4).map((x, i) => <span key={i} title={x.ad} className={cn("rozet max-w-[260px] truncate", x.ariza ? "bg-late-soft text-late" : "bg-warn-soft text-warn")}>{x.ad} · {gunYaz(x.gun)}</span>)}{gorBakim.length > 4 ? <span className="t-kucuk">ve {gorBakim.length - 4} tane daha</span> : null}</p> : null}
            {!yukAcik ? null : bolumler.map((b) => {
              const one = suruklenen?.tip === "cubuk" && suruklenen.bolum === b.id;
              return (
                <div key={b.id} className={cn("flex items-center border-t border-(--satir-cizgi) transition-[height]", one ? "h-10" : "h-8", suruklenen?.tip === "cubuk" && !one && "opacity-40")}>
                  <div className="sticky left-0 z-10 flex h-full shrink-0 items-center gap-2 border-r border-border bg-card px-3 text-sm" style={{ width: SOL }}>
                    <span aria-hidden className="sayi shrink-0 rounded-[4px] px-1 text-xs font-medium text-white" style={{ background: renk(b.id) }}>{b.kod}</span>
                    <span className="truncate">{b.ad}</span>
                    <span className="sayi ml-auto t-kucuk whitespace-nowrap">{b.gunluk}/gün</span>
                  </div>
                  {gunler.map((g) => {
                    const n = yuk.get(`${b.id}|${g}`) ?? 0, c = gunluk(b.id, g), o = n / c;
                    const bk = bakim.filter((x) => x.bolum_id === b.id && x.gun === g);
                    return (
                      <div key={g} title={[`${b.ad} ${gunYaz(g)}: ${n} / ${c}`, ...bk.map((x) => x.ad)].join("\n")} className={cn("relative flex h-full shrink-0 items-center justify-center border-r border-(--satir-cizgi) px-1 py-[3px]", g === bugun && "bg-primary/5")} style={{ width: DW }}>
                        {n ? (
                          <span className={cn("sayi relative flex size-full items-center justify-center overflow-hidden rounded-[4px] bg-tile text-xs font-medium", o > 1 && "text-late outline-[1.5px] outline-late")}>
                            <i aria-hidden className="absolute inset-x-0 bottom-0 opacity-25" style={{ height: `${Math.min(100, o * 100)}%`, background: o > 1 ? "var(--late)" : renk(b.id) }} />
                            <span className="relative">{one ? `${n}/${c}` : n}</span>
                          </span>
                        ) : <span aria-hidden className="text-xs text-muted-foreground/50">·</span>}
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
      {onayAc ? <OnayPencere L={planli.map((x) => ({ s: x, son: sonGun(sipKart.get(x.id)!) }))} bekliyor={bekliyor} kapat={() => setOnayAc(false)}
        onayla={(ids) => baslat(async () => { const r = await planOnayla(ids, crypto.randomUUID()); if (r.hata) { toast.error(r.hata); return; } toast.success(r.mesaj ?? "Plan onaylandı"); setOnayAc(false); router.refresh(); })} /> : null}
      {kaydi ? <KaydiPencere L={kaydi} bekliyor={bekliyor} kapat={() => { setKaydi(null); toast.message("Neden yazılmadı: Sevkiyat eski günü görüyor, sipariş “değişti” olarak işaretli."); }}
        yaz={(neden) => baslat(async () => { const r = await planOnayKaydir(kaydi.map((k) => k.id), neden, crypto.randomUUID()); if (r.hata) { toast.error(r.hata); return; } toast.success(r.mesaj ?? "Bildirildi"); setKaydi(null); router.refresh(); })} /> : null}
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
        <ul className="grid grid-cols-1 gap-1 text-sm">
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
        <form className="grid grid-cols-1 gap-4" onSubmit={(e) => { e.preventDefault(); if (duzenler) planla(gun); }}>
          <DialogHeader>
            <DialogTitle>{s.no} Planla</DialogTitle>
            <DialogDescription>Planlanmamış adımlar bu günden başlayarak rota sırasıyla, bölümlerin boş kapasitesine yerleşir.{s.ic_termin ?? s.termin ? ` Hedef: ${gunYaz((s.ic_termin ?? s.termin)!)}.` : ""}</DialogDescription>
          </DialogHeader>
          <label className="grid grid-cols-1 gap-1.5 text-sm font-medium">Başlangıç günü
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


/** Planı Onayla: her siparişin son üretim günü "hazır olacağı gün" olarak kilitlenir ve Sevkiyat ile Montaj'a gider. */
function OnayPencere({ L, bekliyor, kapat, onayla }: { L: { s: PSiparis; son: string | null }[]; bekliyor: boolean; kapat: () => void; onayla: (ids: number[]) => void }) {
  // Günü değişmeyen onaylı siparişler listede işaretsiz gelir; planlanmamış adımı olan seçilemez.
  const [sec, setSec] = useState<Set<number>>(() => new Set(L.filter((x) => x.son && x.son !== x.s.hazirGun).map((x) => x.s.id)));
  const cevir = (id: number) => setSec((o) => { const y = new Set(o); if (!y.delete(id)) y.add(id); return y; });
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !bekliyor) kapat(); }}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Planı Onayla</DialogTitle>
          <DialogDescription>Seçtiğin siparişlerin son üretim günü “hazır olacağı gün” olarak kilitlenir; Sevkiyat ve Montaj bu günü görür. Onaylanmamış plan taslaktır.</DialogDescription>
        </DialogHeader>
        <div className="max-h-[52vh] overflow-y-auto rounded-lg border">
          <table className="w-full border-collapse text-sm">
            <thead><tr className="bg-tile/60 text-left text-xs font-semibold text-muted-foreground">{["", "Sipariş", "Hazır Günü", "Termin", "Durum"].map((b, i) => <th key={i} scope="col" className="border-b px-2.5 py-2 font-semibold">{b}</th>)}</tr></thead>
            <tbody>{L.map(({ s, son }) => {
              const gec = !!son && !!s.termin && son > s.termin, ayni = !!son && son === s.hazirGun;
              return (
                <tr key={s.id} className={cn("border-b border-(--satir-cizgi) last:border-b-0", gec && sec.has(s.id) && "bg-late-soft")}>
                  <td className="w-9 px-2.5"><input type="checkbox" className="size-4 accent-foreground" aria-label={`${s.no} planını onayla`} disabled={!son} checked={sec.has(s.id)} onChange={() => cevir(s.id)} /></td>
                  <td className="h-11 px-2.5"><span className="sayi font-medium text-primary">{s.no}</span><span className="block max-w-56 truncate t-kucuk">{s.stok ? "Stok işi" : s.ad ?? ""}</span></td>
                  <td className={cn("sayi px-2.5 whitespace-nowrap", gec && "text-late")}>{son ? gunYaz(son) : "–"}</td>
                  <td className={cn("sayi px-2.5 whitespace-nowrap", gec && "text-late")}>{s.termin ? gunYaz(s.termin) : "–"}</td>
                  <td className="px-2.5 t-kucuk">{!son ? <span className="text-warn">Planlanmamış adımı var</span> : gec ? <span className="text-late">Termini aşıyor, satışa bildirilir</span> : ayni ? "Onaylı, gün aynı" : s.hazirGun ? <span className="text-warn">Onaylı gün {gunYaz(s.hazirGun)} idi</span> : s.stok ? "Depoya" : "Onay bekliyor"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={kapat} disabled={bekliyor}>Vazgeç</Button>
          <Button className="bg-foreground text-background hover:bg-foreground/90" disabled={bekliyor || !sec.size} onClick={() => onayla([...sec])}>{sec.size ? `${sec.size} Siparişi Onayla` : "Sipariş Seç"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Onaylı planı kaymış siparişler için neden sorar; yazılınca Sevkiyat, Montaj ve satış sorumlusu bildirim alır. */
function KaydiPencere({ L, bekliyor, kapat, yaz }: { L: PlanKaydi[]; bekliyor: boolean; kapat: () => void; yaz: (neden: string) => void }) {
  const [neden, setNeden] = useState("");
  return (
    <Dialog open onOpenChange={(a) => { if (!a && !bekliyor) kapat(); }}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => { e.preventDefault(); if (neden.trim().length >= 3) yaz(neden); }} className="grid grid-cols-1 gap-4">
          <DialogHeader>
            <DialogTitle>Onaylı Plan Değişiyor</DialogTitle>
            <DialogDescription>{"Bu siparişlerin hazır olacağı gün Sevkiyat ve Montaj'a bildirilmişti. Nedenini yaz, yeni gün ekiplere gitsin."}</DialogDescription>
          </DialogHeader>
          <ul className="grid grid-cols-1 gap-2">{L.map((k) => (
            <li key={k.id} className="rounded-lg border px-3 py-2 text-sm">
              <span className="flex flex-wrap items-center gap-x-2"><span className="sayi font-medium text-primary">{k.no}</span><span className="sayi">{gunYaz(k.eski)}</span><ArrowRight className="size-3.5 text-muted-foreground" aria-label="yeni gün" /><span className="sayi font-medium text-primary">{k.yeni ? gunYaz(k.yeni) : "plansız, onay kalkar"}</span></span>
              {(k.sevk_plan && (!k.yeni || k.sevk_plan < k.yeni)) || (k.randevu && (!k.yeni || k.randevu < k.yeni)) ? <span className="block t-kucuk text-warn">{[k.sevk_plan && (!k.yeni || k.sevk_plan < k.yeni) ? `sevk planı ${gunYaz(k.sevk_plan)}` : null, k.randevu && (!k.yeni || k.randevu < k.yeni) ? `montaj randevusu ${gunYaz(k.randevu)}` : null].filter(Boolean).join(" ve ")} etkileniyor</span> : null}
            </li>
          ))}</ul>
          <label className="grid grid-cols-1 gap-1.5 text-sm font-medium">Neden<input autoFocus required minLength={3} maxLength={200} value={neden} onChange={(e) => setNeden(e.target.value)} placeholder="ör. Boya hattı arızası" className="h-[34px] rounded-[9px] border bg-card px-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-navy" /></label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={kapat} disabled={bekliyor}>Sonra</Button>
            <Button type="submit" disabled={bekliyor || neden.trim().length < 3}>Kaydır ve Bildir</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Haftalık Üretim Masası: Pazartesi toplantısı için üretim, sevkiyat ve montaj tek ekranda.
// Tahmini bitiş Üretim Planı'ndan gelir (planlı adımlar) ya da bölüm kuyruğu ve son 4 haftanın hızıyla hesaplanır.
import { Suspense } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarCheck, ChevronLeft, ChevronRight, ClockAlert, Factory, Gauge, ListChecks, Package, Truck, UserPlus, type LucideIcon } from "lucide-react";
import { SayfaBasi } from "@/components/parca";
import { gunFarki, tahminEt, type MasaKart, type Risk, type Tahmin } from "@/lib/masa";
import { hafta } from "@/lib/plan-ortak";
import { IS_SUTUN, baslik, bugunTr, kisaAd, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { KararYaz, Kararlar, type Karar } from "./kararlar";
import { Yazdir } from "./yazdir";

export const metadata = { title: "Haftalık Masa · AtOlye 2.0" };
type Sorgu = Promise<{ h?: string }>;

const GUN_AD = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const RENK: Record<Risk, string> = { gecikti: "#B3261E", riskli: "#A86A0C", yolunda: "#2E7D4F", terminsiz: "#9AA3AD" };
const gunYaz = (d: string | null) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }) : "—");
const virgul = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });
const isoHafta = (d: string) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 3 - ((t.getUTCDay() + 6) % 7)); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return 1 + Math.round(((+t - +y) / 86400000 - 3 + ((y.getUTCDay() + 6) % 7)) / 7); };

type Satir = Is & { t: Tahmin };

function Kutu({ ikon: I, ad, sayi, birim, alt, ton, href }: { ikon: LucideIcon; ad: string; sayi: number; birim: string; alt: React.ReactNode; ton: "duz" | "yesil" | "sari" | "kirmizi"; href: string }) {
  const zemin = { duz: "bg-[#EEF1F5] text-navy", yesil: "bg-[#E6F2EA] text-[#2E7D4F]", sari: "bg-[#FBF1DC] text-[#A86A0C]", kirmizi: "bg-late-soft text-late" }[ton];
  return (
    <Link href={href} className="flex items-center gap-3.5 rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk outline-none hover:ring-1 hover:ring-border focus-visible:ring-2 focus-visible:ring-navy">
      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", zemin)}><I className="size-5" aria-hidden /></span>
      <span className="min-w-0">
        <span className="t-etiket block">{ad}</span>
        <span className="flex items-baseline gap-1.5"><b className={cn("sayi text-[28px] leading-tight font-normal tracking-[-0.04em]", ton === "kirmizi" && "text-late")}>{sayi}</b><span className="text-sm">{birim}</span></span>
        <span className="block truncate t-yan">{alt}</span>
      </span>
    </Link>
  );
}

function Bolum({ baslik: b, sag, ikon: I, children, className }: { baslik: React.ReactNode; sag?: React.ReactNode; ikon: LucideIcon; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 rounded-2xl bg-card p-4 shadow-kabarik-kucuk break-inside-avoid", className)}>
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold"><I className="size-4.5" aria-hidden />{b}</h2>
        {sag ? <span className="t-yan">{sag}</span> : null}
      </header>
      {children}
    </section>
  );
}

const Sip = ({ x }: { x: Satir }) => <Link href={`/siparis/${x.siparis_id}`} className="sayi font-semibold text-primary hover:underline">{x.no}</Link>;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const kayma = Math.max(-4, Math.min(4, Number.parseInt(p.h ?? "0", 10) || 0));
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const duzenler = ben?.rol === "yonetici" || ben?.rol === "uretim_mudur";
  const [tum, K, B, H, Y, KR] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb),
    hepsi<MasaKart>((s) => s.from("plan_kart").select("kalem_id,bolum_id,sira,plan_gun,siparis_id,termin,adet,calisiyor,tur").order("kalem_id").order("bolum_id").order("sira").order("plan_gun", { nullsFirst: true }), sb),
    sb.from("bolum").select("id,ad").order("id"),
    sb.from("bolum_hiz").select("bolum_id,gunluk"),
    hepsi<{ id: number; at: string }>((s) => s.from("sevk").select("id,at").is("teslim_at", null).gt("at", "2020-01-01").order("id"), sb),
    hepsi<Karar>((s) => s.from("masa_karar").select("id,hafta,metin,sorumlu,tarih,durum").order("hafta").order("id"), sb),
  ]);
  const bugun = bugunTr();
  const pazar = new Date(bugun + "T12:00:00Z").getUTCDay() === 0;
  const [pzt] = hafta(bugun, kayma + (pazar ? 1 : 0));
  const gunler = Array.from({ length: 6 }, (_, i) => new Date(Date.parse(pzt + "T00:00:00Z") + i * 86400000).toISOString().slice(0, 10));
  const cmt = gunler[5];
  const hiz = new Map(((H.data ?? []) as { bolum_id: number; gunluk: number }[]).map((x) => [x.bolum_id, x.gunluk]));
  const bolumAd = new Map(((B.data ?? []) as { id: number; ad: string }[]).map((b) => [b.id, b.ad]));
  const T = tahminEt(K, hiz, bugun);
  // Masadaki kararlar: bu haftanınkiler, geçen haftanın hepsi, daha eskilerden açık kalanlar. Sonraki haftalara bakarken gelecek haftalarınki gizlenir.
  const gecenPzt = new Date(Date.parse(pzt + "T00:00:00Z") - 7 * 86400000).toISOString().slice(0, 10);
  const kararlar = KR.filter((k) => k.hafta === pzt || k.hafta === gecenPzt || (k.hafta < gecenPzt && (k.durum === "acik" || k.durum === "devam")));

  const uretim: Satir[] = tum.filter((x) => T.has(x.siparis_id)).map((x) => ({ ...x, t: T.get(x.siparis_id)! }));
  const gecikti = uretim.filter((x) => x.t.risk === "gecikti").sort((a, b) => (a.termin ?? "").localeCompare(b.termin ?? ""));
  const riskli = uretim.filter((x) => x.t.risk === "riskli").sort((a, b) => gunFarki(b.termin!, b.t.tahmini) - gunFarki(a.termin!, a.t.tahmini) || a.t.tahmini.localeCompare(b.t.tahmini));
  const haftada = uretim.filter((x) => x.t.tahmini >= gunler[0] && x.t.tahmini <= cmt);
  const sevkHazir = tum.filter((x) => (x.parca_hazir ?? 0) > (x.parca_sevk ?? 0));
  const bekleyenParca = sevkHazir.reduce((a, x) => a + (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0), 0);
  const y3 = Y.filter((v) => gunFarki(v.at.slice(0, 10), bugun) > 3);
  const montaj = tum.filter((x) => x.asama === "montaj");
  const ekipsiz = montaj.filter((x) => !x.montaj_ekip);

  // Bölüm yükü: açık adım (parça), sipariş sayısı, günlük hız, kaç günlük iş.
  const yuk = [...new Set(K.map((k) => k.bolum_id))].map((bid) => {
    const L = K.filter((k) => k.bolum_id === bid);
    const acik = L.reduce((a, k) => a + k.adet, 0), g = Math.max(1, hiz.get(bid) ?? 1);
    return { bid, ad: bolumAd.get(bid) ?? `Bölüm ${bid}`, acik, sip: new Set(L.map((k) => k.siparis_id)).size, gunluk: g, gun: acik / g, planli: L.filter((k) => k.plan_gun && k.plan_gun >= gunler[0] && k.plan_gun <= cmt).reduce((a, k) => a + k.adet, 0) };
  }).sort((a, b) => b.gun - a.gun);
  const enCok = Math.max(1, ...yuk.map((y) => y.gun));
  const darbogaz = yuk[0];

  // Gündem: veriden çıkan konular, önem sırasıyla.
  const gundem: { baslik: string; alt: string; kim: string; href: string; link: string }[] = [];
  if (gecikti.length) gundem.push({ baslik: `Termini geçmiş ${gecikti.length} iş hâlâ üretimde`, alt: `${gecikti.slice(0, 3).map((x) => `${x.no} ${kisaAd(x.bayi)}`).join(", ")}${gecikti.length > 3 ? ` ve ${gecikti.length - 3} iş daha` : ""}. Müşteriye yeni tarih verildi mi?`, kim: "Satış", href: "#gecikenler", link: "Listeyi aç" });
  if (riskli.length) gundem.push({ baslik: `${riskli.length} iş termini kaçırabilir`, alt: `En büyük fark ${riskli[0].no} ${kisaAd(riskli[0].bayi)}: termin ${gunYaz(riskli[0].termin)}, tahmini ${gunYaz(riskli[0].t.tahmini)}.`, kim: "Üretim", href: "#termin-riski", link: "Riskli işler" });
  if (darbogaz && darbogaz.gun >= 2) gundem.push({ baslik: `${darbogaz.ad} ${darbogaz.sip} siparişle en yüklü bölüm`, alt: `${darbogaz.acik} açık adım, günlük hızıyla ${virgul(darbogaz.gun)} günlük iş. Bu hafta planlanan ${darbogaz.planli}.`, kim: "Üretim", href: "/uretim/plan", link: "Plana git" });
  if (ekipsiz.length) gundem.push({ baslik: `${ekipsiz.length} montaj işine ekip atanmadı`, alt: `Montaj aşamasındaki ${montaj.length} işin ${montaj.length - ekipsiz.length} tanesi planlı. Bu hafta hangi ekip nereye?`, kim: "Montaj", href: "/satis?asama=montaj&ekip=yok", link: "Ekipsiz montaj" });
  if (y3.length) gundem.push({ baslik: `${y3.length} sevkiyatın teslimi girilmedi`, alt: "3 günden uzun süredir yolda görünüyor; çoğu teslim edilmiş olabilir. Sevkiyatçı Yolda sekmesinden kapatsın.", kim: "Sevkiyat", href: "/sevk?g=yolda", link: "Yolda" });
  const plansiz = K.filter((k) => !k.plan_gun && k.tur !== "stok").reduce((a, k) => a + k.adet, 0);
  if (plansiz) gundem.push({ baslik: `${plansiz} parça adımı henüz planlanmadı`, alt: "Plan ekranında bölüm ve güne yerleşince tahmini bitişler plandan hesaplanır.", kim: "Üretim", href: "/uretim/plan", link: "Plan" });

  const gunKart = gunler.map((g) => uretim.filter((x) => x.t.tahmini === g).sort((a, b) => ["gecikti", "riskli", "yolunda", "terminsiz"].indexOf(a.t.risk) - ["gecikti", "riskli", "yolunda", "terminsiz"].indexOf(b.t.risk)));

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <nav aria-label="Hafta" className="flex h-10 items-center gap-1 rounded-[10px] bg-card px-1 ring-1 ring-border">
          <Link href={`/uretim/masa?h=${kayma - 1}`} aria-label="Önceki hafta" className="grid size-8 place-items-center rounded-lg hover:bg-tile"><ChevronLeft className="size-4" aria-hidden /></Link>
          <span className="px-2 text-sm font-medium"><span className="sayi">{isoHafta(pzt)}</span>. Hafta · {gunYaz(gunler[0])} – {gunYaz(cmt)}</span>
          <Link href={`/uretim/masa?h=${kayma + 1}`} aria-label="Sonraki hafta" className="grid size-8 place-items-center rounded-lg hover:bg-tile"><ChevronRight className="size-4" aria-hidden /></Link>
        </nav>
        <span className="flex gap-2">
          {kayma !== 0 ? <Link href="/uretim/masa" className="inline-flex h-10 items-center rounded-[10px] bg-card px-3 text-sm ring-1 ring-border hover:bg-tile">Bu Haftaya Dön</Link> : null}
          <Link href="/uretim/plan" className="inline-flex h-10 items-center gap-1.5 rounded-[10px] bg-card px-3 text-sm ring-1 ring-border hover:bg-tile">Plana Git<ArrowRight className="size-4" aria-hidden /></Link>
          <Yazdir />
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kutu ikon={Factory} ad="Üretimde" sayi={uretim.length} birim="iş" ton="duz" href="/uretim" alt={<><span className="text-late">{gecikti.length} gecikti</span> · <span className="text-[#A86A0C]">{riskli.length} riskli</span></>} />
        <Kutu ikon={CalendarCheck} ad="Bu Hafta Bitecek" sayi={haftada.length} birim="iş" ton="yesil" href="#hafta-plani" alt="tahmini bitişe göre" />
        <Kutu ikon={Package} ad="Sevke Hazır" sayi={sevkHazir.length} birim="iş" ton="sari" href="/sevk" alt={`${bekleyenParca} parça bekliyor`} />
        <Kutu ikon={Truck} ad="Teslimi Girilmeyen" sayi={y3.length} birim="sevkiyat" ton={y3.length ? "kirmizi" : "duz"} href="/sevk?g=yolda" alt="3 günü geçti" />
        <Kutu ikon={UserPlus} ad="Ekipsiz Montaj" sayi={ekipsiz.length} birim="iş" ton={ekipsiz.length ? "kirmizi" : "duz"} href="/satis?asama=montaj&ekip=yok" alt={`${montaj.length - ekipsiz.length} iş planlı`} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Bolum ikon={CalendarCheck} baslik={<span id="hafta-plani">Hafta Planı <span className="text-sm font-normal text-muted-foreground">· tahmini bitiş gününe göre</span></span>}
            sag={<span className="flex gap-3">{(["gecikti", "riskli", "yolunda"] as Risk[]).map((r) => <span key={r} className="inline-flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: RENK[r] }} />{r === "gecikti" ? "gecikti" : r === "riskli" ? "riskli" : "yolunda"}</span>)}</span>}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {gunler.map((g, i) => (
                <div key={g} className={cn("flex min-h-40 flex-col gap-1.5 rounded-xl bg-yuz p-2", g === bugun && "ring-2 ring-navy")}>
                  <span className="flex justify-between px-0.5 text-[13px] font-semibold">{GUN_AD[i]}<span className="sayi font-medium text-muted-foreground">{gunYaz(g)}</span></span>
                  {gunKart[i].slice(0, 6).map((x) => (
                    <Link key={x.siparis_id} href={`/siparis/${x.siparis_id}`} className="rounded-[10px] border-l-[3px] bg-card px-2 py-1.5 text-[13px] shadow-[0_1px_2px_rgb(0_0_0/0.05)] hover:ring-1 hover:ring-border" style={{ borderLeftColor: RENK[x.t.risk] }}>
                      <span className="flex items-center justify-between gap-1"><b className="sayi text-[12.5px] font-semibold text-primary">{x.no}</b>{x.t.planli ? <span className="text-[11px] text-muted-foreground">planlı</span> : null}</span>
                      <span className="line-clamp-2 leading-snug">{kisaAd(x.bayi)}{x.il ? <span className="text-muted-foreground"> · {baslik(x.il)}</span> : null}</span>
                    </Link>
                  ))}
                  {gunKart[i].length > 6 ? <span className="px-1 t-yan">+{gunKart[i].length - 6} iş</span> : null}
                  {!gunKart[i].length ? <span className="m-auto t-yan">—</span> : null}
                </div>
              ))}
            </div>
            <p className="mt-2 t-yan">{uretim.filter((x) => x.t.tahmini > cmt).length} iş sonraki haftalara düşüyor. Günü değiştirmek için işin parçalarını Plan ekranında taşı.</p>
          </Bolum>

          <Bolum ikon={Gauge} baslik="Bölüm Yükü" sag="son 4 haftanın günlük hızıyla">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead><tr className="border-b text-left t-yan"><th className="py-1.5 font-medium">Bölüm</th><th className="py-1.5 text-right font-medium">Açık Adım</th><th className="py-1.5 text-right font-medium">Sipariş</th><th className="py-1.5 text-right font-medium">Günde</th><th className="py-1.5 text-right font-medium">Bu Hafta Planlı</th><th className="w-[32%] py-1.5 pl-4 font-medium">İş Yükü</th></tr></thead>
                <tbody>
                  {yuk.map((y) => (
                    <tr key={y.bid} className="border-b border-[#F1EFEA] last:border-0">
                      <td className="py-2">{y.ad}</td><td className="sayi py-2 text-right">{y.acik}</td><td className="sayi py-2 text-right">{y.sip}</td><td className="sayi py-2 text-right">{y.gunluk}</td><td className="sayi py-2 text-right">{y.planli || "—"}</td>
                      <td className="py-2 pl-4"><span className="flex items-center gap-2"><span className="h-2 flex-1 overflow-hidden rounded-full bg-[#ECEBE6]"><i className="block h-full rounded-full" style={{ width: `${(100 * y.gun) / enCok}%`, background: y.gun > 6 ? "#B3261E" : y.gun > 3 ? "#A86A0C" : "#8A96A6" }} /></span><span className={cn("sayi w-14 text-right", y.gun > 6 && "text-late")}>{virgul(y.gun)} g</span></span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[#A86A0C]"><AlertTriangle className="size-4 shrink-0" aria-hidden />Ürün kartlarında süre, bölümlerde kapasite girilmedi; yük saat yerine adım hızıyla hesaplanıyor.</p>
          </Bolum>
        </div>

        <Bolum ikon={ListChecks} baslik={<>Gündem <span className="sayi rounded-md bg-yuz px-1.5 text-sm font-medium">{gundem.length}</span></>} sag="veriden otomatik" className="lg:sticky lg:top-3">
          {gundem.length ? (
            <ol className="grid gap-3">
              {gundem.map((g, i) => (
                <li key={i} className="grid grid-cols-[22px_minmax(0,1fr)] border-b border-[#F1EFEA] pb-3 last:border-0 last:pb-0">
                  <span className="sayi pt-0.5 text-sm text-muted-foreground">{i + 1}.</span>
                  <span className="min-w-0">
                    <b className="block text-[15px] font-medium">{g.baslik}</b>
                    <span className="block text-sm text-muted-foreground">{g.alt}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
                      <span className="rounded-md bg-yuz px-2 py-0.5">{g.kim}</span>
                      <Link href={g.href} className="inline-flex items-center gap-1 font-medium hover:underline print:hidden">{g.link}<ArrowRight className="size-3.5" aria-hidden /></Link>
                      {duzenler ? <span className="ml-auto"><KararYaz metin={g.baslik} /></span> : null}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          ) : <p className="py-6 text-center t-yan">Bu hafta öne çıkan bir konu yok.</p>}
        </Bolum>
      </div>

      <Bolum ikon={ClockAlert} baslik={<span id="termin-riski">Termin Riski <span className="sayi rounded-md bg-yuz px-1.5 text-sm font-medium">{riskli.length}</span></span>} sag="tahmini bitiş terminden sonra" className="mt-4">
        <RiskTablo L={riskli} bolumAd={bolumAd} fark bugun={bugun} />
      </Bolum>
      <Bolum ikon={AlertTriangle} baslik={<span id="gecikenler">Termini Geçenler <span className="sayi rounded-md bg-yuz px-1.5 text-sm font-medium">{gecikti.length}</span></span>} sag="hâlâ üretimde" className="mt-4">
        <RiskTablo L={gecikti} bolumAd={bolumAd} bugun={bugun} />
      </Bolum>
      <Kararlar kararlar={kararlar} pzt={pzt} bugun={bugun} duzenler={duzenler} />
      <p className="mt-3 t-yan">Tahmini bitiş: işin bütün adımları planlıysa en geç plan günü; değilse bölüm kuyruğu ve son 4 haftanın günlük hızı (Pazar tatil, bölüm geçişi başına yarım gün).</p>
    </>
  );
}

function RiskTablo({ L, bolumAd, fark, bugun }: { L: Satir[]; bolumAd: Map<number, string>; fark?: boolean; bugun: string }) {
  if (!L.length) return <p className="py-4 text-center t-yan">Yok.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead><tr className="border-b text-left t-yan"><th className="py-1.5 font-medium">Sipariş</th><th className="py-1.5 font-medium">Bayi</th><th className="py-1.5 text-right font-medium">Termin</th><th className="py-1.5 text-right font-medium">Tahmini</th><th className="py-1.5 text-right font-medium">{fark ? "Fark" : "Gecikme"}</th><th className="py-1.5 pl-4 font-medium">Bekleyen Bölüm</th></tr></thead>
        <tbody>
          {L.map((x) => {
            const g = fark ? gunFarki(x.termin!, x.t.tahmini) : gunFarki(x.termin!, bugun);
            const B = x.t.bolumler.map((b) => bolumAd.get(b) ?? "");
            return (
              <tr key={x.siparis_id} className="border-b border-[#F1EFEA] last:border-0">
                <td className="py-2"><Sip x={x} /></td>
                <td className="max-w-[260px] truncate py-2">{kisaAd(x.bayi)}{x.il ? <span className="text-muted-foreground"> · {baslik(x.il)}</span> : null}</td>
                <td className="sayi py-2 text-right">{gunYaz(x.termin)}</td>
                <td className="sayi py-2 text-right">{gunYaz(x.t.tahmini)}{x.t.planli ? <span className="ml-1 text-[11px] text-muted-foreground">planlı</span> : null}</td>
                <td className={cn("sayi py-2 text-right", fark ? "text-[#A86A0C]" : "text-late")}>+{g} g</td>
                <td className="py-2 pl-4 text-muted-foreground">{B.length > 3 ? `${B.slice(0, 2).join(", ")} +${B.length - 2}` : B.join(", ")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function HaftalikMasa({ searchParams }: { searchParams: Sorgu }) {
  return (
    <>
      <SayfaBasi baslik="Haftalık Üretim Masası" alt="Pazartesi toplantısı · üretim, sevkiyat ve montaj tek masada" />
      <Suspense fallback={<p className="py-10 text-center t-yan">Masa hazırlanıyor…</p>}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

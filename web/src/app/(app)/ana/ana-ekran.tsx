// Satış Ana Ekranı: dört özet kutusu, aşama dağılımı, haftanın terminleri ve sipariş listesi.
// Her sayı ve her satır ilgili listeye ya da sipariş sayfasına gider.
import Link from "next/link";
import { ChartColumn, CalendarDays, ChevronRight, Clock, Fuel, List, Package, ShoppingBag, TriangleAlert, WashingMachine, Wrench, type LucideIcon } from "lucide-react";
import { Secim } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { ADIM_SIRA, ASAMALAR, ASAMA_AD, IS_SUTUN, baslik, bugunTr, durum, kalanGun, katHex, kisaAd, sendenMi, siradaki, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
type Satir = Is & { grup: string };
const LISTE_BOY = 10;
const GUN = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const KAT_IKON: Record<string, LucideIcon> = { "OPET Kurumsal Kimlik": Fuel, "OPET Market": ShoppingBag, Siemens: WashingMachine };
const KART = "rounded-3xl bg-yuz p-5 shadow-kabarik";
const ETIKET = { yuru: "bg-done-soft text-done", bekle: "bg-[#FFE9E0] text-[#B93A0C]", gec: "bg-late-soft text-late" };
const SEG = { yuru: "bg-done", bekle: "bg-primary", gec: "bg-late" };

const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
/** Bugünün içinde olduğu haftanın pazartesisi. */
const haftaBasi = (bugun: string) => gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7));
const gecikme = (x: Is, bugun: string) => { const g = kalanGun(x.termin, bugun); return g !== null && g < 0 && x.asama !== "hakedis" ? -g : 0; };
const hal = (x: Is, bugun: string): keyof typeof ETIKET => (gecikme(x, bugun) ? "gec" : sendenMi(x) ? "bekle" : "yuru");

function Cip({ ikon: Ikon }: { ikon: LucideIcon }) {
  return <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[9px] bg-navy-soft text-navy"><Ikon className="size-4" /></span>;
}
function KutuBasi({ ikon, ad, href }: { ikon: LucideIcon; ad: string; href: string }) {
  return (
    <Link href={href} className="mb-4 flex items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-navy">
      <Cip ikon={ikon} /><span className="t-etiket">{ad}</span><ChevronRight className="ml-auto size-5 text-muted-foreground" aria-hidden />
    </Link>
  );
}
const Buyuk = ({ n, renk }: { n: number; renk?: string }) => <span className={cn("sayi min-w-[72px] text-[56px] leading-none tracking-[-0.05em]", renk)}>{n}</span>;
function Satirlar({ L, bos }: { L: { ad: React.ReactNode; deger: React.ReactNode; href: string; kirmizi?: boolean }[]; bos: string }) {
  if (!L.length) return <p className="flex-1 self-center t-yan">{bos}</p>;
  return (
    <ul className="grid min-w-0 flex-1 gap-1.5 text-sm">
      {L.map((s, i) => (
        <li key={i}><Link href={s.href} className="flex justify-between gap-2 whitespace-nowrap text-muted-foreground hover:text-foreground">
          <span className="truncate">{s.ad}</span><b className={cn("sayi font-medium text-foreground", s.kirmizi && "text-late")}>{s.deger}</b>
        </Link></li>
      ))}
    </ul>
  );
}

export async function AnaEkran({ ad, yonetici, sb }: { ad: string; yonetici: boolean; sb: Sb }) {
  const tum = await hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)").order("termin", { ascending: true, nullsFirst: false }), sb);
  const bugun = bugunTr();
  const pzt = haftaBasi(bugun);
  const hafta = Array.from({ length: 7 }, (_, i) => gunEkle(pzt, i));
  const bekleyen = tum.filter(sendenMi);
  const geciken = tum.filter((x) => gecikme(x, bugun)).sort((a, b) => gecikme(b, bugun) - gecikme(a, bugun));
  const montaj = tum.filter((x) => x.montaj_randevu && hafta.includes(x.montaj_randevu.slice(0, 10)));
  const kategori = Object.entries(tum.reduce<Record<string, number>>((a, x) => { const k = x.kategori ?? "Diğer"; a[k] = (a[k] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  const say = (a: string) => tum.filter((x) => x.asama === a).length;
  const enCok = Math.max(1, ...ASAMALAR.map(([k]) => say(k)));
  const montajEnCok = Math.max(1, ...hafta.map((g) => montaj.filter((x) => x.montaj_randevu!.slice(0, 10) === g).length));
  const bekleyenSatir = [
    { ad: "Müşteri Onayı", n: say("onay"), href: "/satis?asama=onay" },
    { ad: "Survey", n: bekleyen.filter((x) => x.asama === "survey").length, href: "/survey" },
    { ad: "Kargo", n: say("kargo"), href: "/satis?asama=kargo" },
    { ad: "Hakediş", n: bekleyen.filter((x) => x.asama === "hakedis").length, href: "/hakedis" },
  ].filter((s) => s.n);

  // Liste: önce senden bekleyenler, sonra gecikenler, kalan yer yürüyen işlere.
  const secilen = new Set<number>();
  const al = (L: Is[], grup: string, n: number): Satir[] => L.filter((x) => !secilen.has(x.siparis_id)).slice(0, n).map((x) => { secilen.add(x.siparis_id); return { ...x, grup }; });
  const liste = [...al(bekleyen, "Senden Bekleyen", 4), ...al(geciken, "Geciken", 3)];
  const yuruyen = tum.filter((x) => !sendenMi(x) && !gecikme(x, bugun));
  liste.push(...al(yuruyen, "Yürüyen", LISTE_BOY - liste.length));
  const grupToplam: Record<string, number> = { "Senden Bekleyen": bekleyen.length, Geciken: geciken.filter((x) => !sendenMi(x)).length, Yürüyen: yuruyen.length };

  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "36px", hucre: (x) => { const I = KAT_IKON[x.kategori ?? ""] ?? Package; return <span title={x.kategori ?? "Diğer"} className="grid size-8 place-items-center rounded-[10px]" style={{ background: katHex(x.kategori) }}><I className="size-[18px]" aria-hidden /></span>; } },
    { k: "no", ad: "Sipariş", en: "112px", tip: "sip", hucre: (x) => x.no },
    { k: "ist", ad: "İstasyon", en: "minmax(180px,1.2fr)", hucre: (x) => <span className="block truncate"><span className="font-medium">{kisaAd(x.bayi)}</span><span className="ml-2 t-yan">{baslik(x.il)}</span></span> },
    { k: "sira", ad: "Sıradaki İş", en: "minmax(150px,1fr)", hucre: (x) => <span className="block truncate t-yan">{siradaki(x)}</span> },
    { k: "asama", ad: "Aşama", en: "214px", hucre: (x) => (
      <span className="flex items-center gap-2.5 whitespace-nowrap t-yan">
        <span aria-hidden className="flex gap-[3px]">{Array.from({ length: 6 }, (_, i) => <i key={i} className={cn("h-1.5 w-3.5 rounded-full bg-tile", i <= (ADIM_SIRA[x.asama] ?? 0) && SEG[hal(x, bugun)])} />)}</span>
        {ASAMA_AD[x.asama] ?? x.asama}
      </span>
    ) },
    { k: "termin", ad: "Termin", en: "76px", hucre: (x) => <span className={cn("sayi text-sm font-medium", gecikme(x, bugun) > 0 && "text-late")}>{tarih(x.termin) ?? "—"}</span> },
    { k: "durum", ad: "Durum", en: "184px", hucre: (x) => <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", ETIKET[hal(x, bugun)])}>{gecikme(x, bugun) ? `${gecikme(x, bugun)} Gün Gecikti` : durum(x).ad}</span> },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="t-sayfa">Merhaba, {baslik(ad).split(" ")[0]}</h1>
        <p className="t-yan">{new Date(bugun + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" })}</p>
        {yonetici ? <div className="ml-auto"><Secim etiket="Görünüm" secenek={[{ href: "/ana", ad: "Satış", secili: true }, { href: "/ana?gorunum=yonetici", ad: "Yönetici", secili: false }]} /></div> : null}
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        <section aria-label="Açık sipariş" className={KART}>
          <KutuBasi ikon={List} ad="Açık Sipariş" href="/satis" />
          <div className="flex min-h-[84px] items-end gap-4">
            <Buyuk n={tum.length} />
            <div className="min-w-0 flex-1">
              <div aria-hidden className="mb-2 flex h-2.5 overflow-hidden rounded-full">{kategori.map(([k, n]) => <i key={k} style={{ width: `${(n / Math.max(1, tum.length)) * 100}%`, background: katHex(k) }} />)}</div>
              <Satirlar bos="Açık sipariş yok" L={kategori.slice(0, 3).map(([k, n]) => ({ ad: <><i aria-hidden className="mr-1.5 inline-block size-2 rounded-[3px]" style={{ background: katHex(k) }} />{k.replace("OPET ", "")}</>, deger: n, href: `/satis?kat=${encodeURIComponent(k)}&grup=yok` }))} />
            </div>
          </div>
        </section>
        <section aria-label="Senden bekleyen" className={KART}>
          <KutuBasi ikon={Clock} ad="Senden Bekleyen" href="/satis" />
          <div className="flex min-h-[84px] items-end gap-4"><Buyuk n={bekleyen.length} renk={bekleyen.length ? "text-primary" : undefined} />
            <Satirlar bos="Senden adım bekleyen iş yok" L={bekleyenSatir.map((s) => ({ ad: s.ad, deger: s.n, href: s.href }))} /></div>
        </section>
        <section aria-label="Geciken" className={KART}>
          <KutuBasi ikon={TriangleAlert} ad="Geciken" href="/satis" />
          <div className="flex min-h-[84px] items-end gap-4"><Buyuk n={geciken.length} renk={geciken.length ? "text-late" : undefined} />
            <Satirlar bos="Termini geçen iş yok" L={geciken.slice(0, 3).map((x) => ({ ad: <><span className="sayi">{x.no}</span> · {baslik(x.il)}</>, deger: `${gecikme(x, bugun)} Gün`, href: `/siparis/${x.siparis_id}`, kirmizi: true }))} /></div>
        </section>
        <section aria-label="Bu hafta montaj" className={KART}>
          <KutuBasi ikon={Wrench} ad="Bu Hafta Montaj" href="/satis?asama=montaj" />
          <div className="flex min-h-[84px] items-end gap-4"><Buyuk n={montaj.length} />
            <div className="grid h-[84px] flex-1 grid-cols-7 items-end">
              {hafta.map((g, i) => { const n = montaj.filter((x) => x.montaj_randevu!.slice(0, 10) === g).length; return (
                <span key={g} className="flex flex-col items-center justify-end gap-[3px]" title={`${GUN[i]}: ${n} montaj`}>
                  <b className="sayi h-4 text-xs font-medium">{n || ""}</b>
                  <i aria-hidden className={cn("w-2 rounded-full", n ? "bg-ink" : "bg-input")} style={{ height: n ? 6 + (n / montajEnCok) * 34 : 3 }} />
                  <span className={cn("t-kucuk", g === bugun && "font-semibold text-foreground")}>{GUN[i]}</span>
                </span>
              ); })}
            </div>
          </div>
        </section>
      </div>

      <div className="mb-10 grid grid-cols-1 gap-6 xl:grid-cols-[440px_minmax(0,1fr)]">
        <section aria-label="Aşama dağılımı" className={KART}>
          <h2 className="mb-5 flex items-center gap-2.5 t-bolum"><Cip ikon={ChartColumn} />Aşama Dağılımı<span className="sayi ml-auto text-lg font-normal">{tum.length} Sipariş</span></h2>
          <ul className="grid gap-1">
            {ASAMALAR.map(([k, a]) => (
              <li key={k}><Link href={`/satis?asama=${k}`} className="grid h-7 grid-cols-[118px_1fr_30px] items-center gap-2.5 text-sm hover:underline">
                <span>{a}</span>
                <span aria-hidden className="h-2.5 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-ink" style={{ width: `${(say(k) / enCok) * 100}%` }} /></span>
                <b className="sayi text-right font-medium">{say(k)}</b>
              </Link></li>
            ))}
          </ul>
        </section>
        <section aria-label="Bu hafta terminler" className={cn(KART, "min-w-0")}>
          <h2 className="mb-5 flex items-center gap-2.5 t-bolum"><Cip ikon={CalendarDays} />Bu Hafta Terminler<span className="sayi ml-auto text-lg font-normal whitespace-nowrap max-sm:text-sm">{tarih(hafta[0])} – {tarih(hafta[6])}</span></h2>
          <div className="overflow-x-auto">
            <ol className="grid min-w-[640px] grid-cols-7 gap-2">
              {hafta.map((g, i) => { const L = tum.filter((x) => x.termin?.slice(0, 10) === g); return (
                <li key={g} className={cn("flex min-h-[120px] flex-col gap-1 rounded-2xl bg-yuz p-2.5 shadow-gomuk", g === bugun && "bg-card shadow-kabarik-kucuk")}>
                  <span className="mb-0.5 flex justify-between t-kucuk"><span>{GUN[i]}</span><b className="sayi font-semibold text-foreground">{+g.slice(8)}</b></span>
                  {L.slice(0, 3).map((x) => <Link key={x.siparis_id} href={`/siparis/${x.siparis_id}`} title={kisaAd(x.bayi)} className="sayi truncate rounded-lg px-2 py-0.5 text-xs font-medium hover:underline" style={{ background: katHex(x.kategori) }}>{x.no}</Link>)}
                  {L.length > 3 ? <span className="t-kucuk">+{L.length - 3} sipariş</span> : null}
                </li>
              ); })}
            </ol>
          </div>
        </section>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="flex items-center gap-2.5 t-bolum"><Cip ikon={List} />Siparişler</h2>
        <ul aria-label="Kategori renkleri" className="ml-auto flex flex-wrap gap-x-4 gap-y-1 t-yan max-md:hidden">
          {Object.entries(KAT_IKON).map(([k, I]) => <li key={k} className="flex items-center gap-1.5"><span aria-hidden className="grid size-5 place-items-center rounded-md" style={{ background: katHex(k) }}><I className="size-3.5 text-foreground" /></span>{k.replace("OPET ", "")}</li>)}
        </ul>
        <Link href="/satis" className="flex h-10 items-center rounded-[20px] bg-navy-soft px-4 text-sm font-medium text-[#1F2A44] shadow-kabarik-kucuk hover:bg-navy-soft/80">Tüm Açık Siparişler</Link>
      </div>
      <Tablo ad="Siparişler" sutunlar={sutunlar} satirlar={liste} anahtar={(x) => x.siparis_id} enAz={1100} grup={(x) => x.grup} grupSayi={(g) => grupToplam[g]}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })} bos="Açık sipariş yok. Yeni Kayıt ile ilk işi aç." />
    </>
  );
}

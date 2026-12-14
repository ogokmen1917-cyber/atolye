// Satış Ana Ekranı: dört özet kutusu, aşama dağılımı, haftanın terminleri ve sipariş listesi.
// Her sayı ve her satır ilgili listeye ya da sipariş sayfasına gider.
import Link from "next/link";
import { ChartColumn, CalendarDays, ChevronRight, Clock, List, TriangleAlert, Wrench, type LucideIcon } from "lucide-react";
import { KatIkon } from "@/components/parca";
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
const KART = "rounded-2xl bg-yuz px-3.5 py-3 shadow-kabarik-kucuk";
const ETIKET = { yuru: "bg-done-soft text-done", bekle: "bg-[#FFE9E0] text-[#B93A0C]", gec: "bg-late-soft text-late" };
const SEG = { yuru: "bg-done", bekle: "bg-primary", gec: "bg-late" };

const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
/** Bugünün içinde olduğu haftanın pazartesisi. */
const haftaBasi = (bugun: string) => gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7));
const gecikme = (x: Is, bugun: string) => { const g = kalanGun(x.termin, bugun); return g !== null && g < 0 && x.asama !== "hakedis" ? -g : 0; };
const hal = (x: Is, bugun: string): keyof typeof ETIKET => (gecikme(x, bugun) ? "gec" : sendenMi(x) ? "bekle" : "yuru");

/** Özet kartı, 1.0 düzeninde: üstte ad, altında rakam, altında tek satır açıklama. Kartın tamamı ilgili listeye gider. */
function Ozet({ ikon: Ikon, ad, href, n, renk, alt, ek }: { ikon: LucideIcon; ad: string; href: string; n: number; renk?: string; alt: React.ReactNode; ek?: React.ReactNode }) {
  return (
    <Link href={href} aria-label={`${ad}: ${n}`} className={cn(KART, "block min-w-0 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-navy")}>
      <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground"><Ikon className="size-4 text-navy" aria-hidden />{ad}<ChevronRight className="ml-auto size-4" aria-hidden /></span>
      <b className={cn("sayi mt-1 block text-[28px] leading-tight font-normal tracking-[-0.04em]", renk)}>{n}</b>
      {ek}
      <span className="mt-0.5 block truncate t-kucuk">{alt}</span>
    </Link>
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
    const bekleyenSatir = [
    { ad: "Müşteri Onayı", n: say("onay"), href: "/satis?asama=onay" },
    { ad: "Survey", n: bekleyen.filter((x) => x.asama === "survey").length, href: "/survey" },
    { ad: "Kargo", n: say("kargo"), href: "/kargo" },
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
    { k: "kat", ad: "", en: "24px", hucre: (x) => <KatIkon kat={x.kategori} kucuk /> },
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
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="t-sayfa">Merhaba, {baslik(ad).split(" ")[0]}</h1>
        <p className="t-yan">{new Date(bugun + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" })}</p>
        {yonetici ? <div className="ml-auto self-center"><Secim etiket="Görünüm" secenek={[{ href: "/ana", ad: "Satış", secili: true }, { href: "/ana?gorunum=yonetici", ad: "Yönetici", secili: false }]} /></div> : null}
      </div>

      <p className="mb-1.5 ml-0.5 t-kucuk font-medium">Senin İçin</p>
      <div className="mb-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Ozet ikon={Clock} ad="Senden Bekleyen" href="/satis" n={bekleyen.length} renk={bekleyen.length ? "text-primary" : undefined}
          alt={bekleyenSatir.length ? bekleyenSatir.map((s, i) => <span key={s.ad}>{i ? " · " : ""}<b className="sayi font-medium text-foreground">{s.n}</b> {s.ad.toLocaleLowerCase("tr")}</span>) : "senden adım bekleyen iş yok"} />
        <Ozet ikon={TriangleAlert} ad="Geciken" href="/satis" n={geciken.length} renk={geciken.length ? "text-late" : undefined}
          alt={geciken[0] ? <>en eskisi <b className="font-medium text-foreground">{gecikme(geciken[0], bugun)} gün</b> · <span className="sayi">{geciken[0].no}</span> {baslik(geciken[0].il)}</> : "termini geçen iş yok"} />
        <Ozet ikon={List} ad="Açık Sipariş" href="/satis" n={tum.length}
          ek={<div aria-hidden className="mt-1.5 flex h-[5px] gap-px overflow-hidden rounded-full">{kategori.map(([k, n]) => <i key={k} style={{ width: `${(n / Math.max(1, tum.length)) * 100}%`, background: katHex(k) }} />)}</div>}
          alt={kategori.slice(0, 3).map(([k, n], i) => <span key={k}>{i ? " · " : ""}<b className="sayi font-medium text-foreground">{n}</b> {k.replace("OPET ", "").replace(" Kimlik", "")}</span>)} />
        <Ozet ikon={Wrench} ad="Bu Hafta Montaj" href="/montaj" n={montaj.length}
          alt={<>{montaj.length ? hafta.map((g, i) => { const n = montaj.filter((x) => x.montaj_randevu!.slice(0, 10) === g).length; return n ? `${GUN[i]} ${n}` : null; }).filter(Boolean).join(" · ") : "planlı montaj yok"} · <b className="sayi font-medium text-foreground">{say("montaj")}</b> iş montaj aşamasında</>} />
      </div>

      <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section aria-label="Aşama dağılımı" className={KART}>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><ChartColumn className="size-4 text-navy" aria-hidden />Aşama Dağılımı<span className="ml-auto t-kucuk font-normal"><span className="sayi">{tum.length}</span> sipariş</span></h2>
          <ul>
            {ASAMALAR.map(([k, a]) => (
              <li key={k}><Link href={`/satis?asama=${k}`} className={cn("grid h-6 grid-cols-[96px_1fr_28px] items-center gap-2.5 text-sm hover:underline", !say(k) && "text-muted-foreground")}>
                <span>{a}</span>
                <span aria-hidden className="h-[5px] overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-ink" style={{ width: `${(say(k) / enCok) * 100}%` }} /></span>
                <b className="sayi text-right font-medium">{say(k)}</b>
              </Link></li>
            ))}
          </ul>
        </section>
        <section aria-label="Bu hafta terminler" className={cn(KART, "min-w-0")}>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><CalendarDays className="size-4 text-navy" aria-hidden /><Link href="/takvim?g=hafta" className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">Bu Hafta Terminler</Link><span className="ml-auto t-kucuk font-normal whitespace-nowrap"><span className="sayi">{tarih(hafta[0])} – {tarih(hafta[6])}</span> · <span className="sayi">{tum.filter((x) => x.termin && hafta.includes(x.termin.slice(0, 10))).length}</span> iş</span></h2>
          <div className="overflow-x-auto">
            <ol className="grid min-w-[620px] grid-cols-7 gap-1.5">
              {hafta.map((g, i) => { const L = tum.filter((x) => x.termin?.slice(0, 10) === g); return (
                <li key={g} className={cn("flex min-h-[116px] min-w-0 flex-col gap-1 rounded-[10px] px-2 py-1.5 shadow-gomuk", L.length && "bg-card shadow-kabarik-kucuk", g === bugun && "ring-2 ring-navy")}>
                  <span className="flex justify-between t-kucuk"><span>{GUN[i]}</span><b className="sayi font-medium text-foreground">{+g.slice(8)}</b></span>
                  {L.slice(0, 3).map((x) => <Link key={x.siparis_id} href={`/siparis/${x.siparis_id}`} title={`${x.no} ${kisaAd(x.bayi)}`} className="truncate rounded-md border-l-[3px] px-1.5 py-0.5 text-xs hover:underline" style={{ borderColor: katHex(x.kategori), background: `color-mix(in srgb, ${katHex(x.kategori)} 28%, transparent)` }}><b className="sayi font-medium">{x.no.replace("SIP-", "")}</b> {kisaAd(x.bayi)}</Link>)}
                  {L.length > 3 ? <Link href="/satis" className="t-kucuk hover:underline">+{L.length - 3} iş daha</Link> : null}
                </li>
              ); })}
            </ol>
          </div>
        </section>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold"><List className="size-4 text-navy" aria-hidden />Siparişler</h2>
        <span className="t-kucuk max-sm:hidden">senden bekleyenler ve gecikenler önce</span>
        <ul aria-label="Kategori renkleri" className="ml-auto flex flex-wrap gap-x-3 gap-y-1 t-kucuk max-md:hidden">
          {["OPET Kurumsal Kimlik", "OPET Market", "Siemens"].map((k) => <li key={k} className="flex items-center gap-1.5"><KatIkon kat={k} kucuk />{k.replace("OPET ", "")}</li>)}
        </ul>
        <Link href="/satis" className="flex h-8 items-center rounded-2xl bg-navy-soft px-3 text-xs font-medium text-[#2A2A26] shadow-kabarik-kucuk hover:bg-navy-soft/80">Tüm Açık Siparişler</Link>
      </div>
      <Tablo ad="Siparişler" sutunlar={sutunlar} satirlar={liste} anahtar={(x) => x.siparis_id} enAz={1100} grup={(x) => x.grup} grupSayi={(g) => grupToplam[g]}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })} bos="Açık sipariş yok. Yeni Kayıt ile ilk işi aç." />
    </>
  );
}

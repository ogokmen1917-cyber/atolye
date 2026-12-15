// Satış Ana Ekranı: dört özet kutusu, aşama dağılımı, haftanın terminleri ve sipariş listesi.
// Her sayı ve her satır ilgili listeye ya da sipariş sayfasına gider.
import Link from "next/link";
import { ChartColumn, CalendarDays, ChevronRight, Flame, List, TriangleAlert, Truck, Wrench, type LucideIcon } from "lucide-react";
import { Secim } from "@/components/parca";
import { AsamaCizgi } from "@/app/(app)/satis/kartlar";
import { Tablo, type Sutun } from "@/components/tablo";
import { ASAMALAR, IS_SUTUN, baslik, bugunTr, durum, kalanGun, katHex, kisaAd, sendenMi, siradaki, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
type Satir = Is & { grup: string };
const LISTE_BOY = 10;
const GUN = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
const KART = "rounded-2xl bg-card px-4 py-3.5 shadow-kabarik-kucuk";
const ETIKET = { yuru: "bg-done-soft text-done", bekle: "bg-[#FFE9E0] text-[#B93A0C]", gec: "bg-late-soft text-late" };
type Plan = { siparis_id: number; sevk_plan: string | null; randevu: string | null; plan_bitis: string | null; ekip_id: number | null };

const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
/** Bugünün içinde olduğu haftanın pazartesisi. */
const haftaBasi = (bugun: string) => gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7));
const gecikme = (x: Is, bugun: string) => { const g = kalanGun(x.termin, bugun); return g !== null && g < 0 && x.asama !== "hakedis" ? -g : 0; };
const hal = (x: Is, bugun: string): keyof typeof ETIKET => (gecikme(x, bugun) ? "gec" : sendenMi(x) ? "bekle" : "yuru");

/** Özet kartı: renkli simge kutusu ve ad, altında büyük rakam, altında tek satır açıklama. Kartın tamamı ilgili listeye gider. */
function Ozet({ ikon: Ikon, ikonRenk, ad, href, n, renk, alt, ek }: { ikon: LucideIcon; ikonRenk: string; ad: string; href: string; n: number; renk?: string; alt: React.ReactNode; ek?: React.ReactNode }) {
  return (
    <Link href={href} aria-label={`${ad}: ${n}`} className={cn(KART, "block min-w-0 outline-none hover:shadow-kabarik focus-visible:ring-2 focus-visible:ring-navy")}>
      <span className="flex items-center gap-2.5 font-medium"><span className={cn("grid size-9 place-items-center rounded-xl", ikonRenk)}><Ikon className="size-[18px]" aria-hidden /></span>{ad}<ChevronRight className="ml-auto size-4 text-muted-foreground" aria-hidden /></span>
      <b className={cn("sayi mt-2.5 block text-[28px] leading-tight font-normal", renk)}>{n}</b>
      {ek}
      <span className="mt-0.5 block truncate t-kucuk">{alt}</span>
    </Link>
  );
}

export async function AnaEkran({ ad, yonetici, sb }: { ad: string; yonetici: boolean; sb: Sb }) {
  const bugun = bugunTr();
  const pzt = haftaBasi(bugun);
  const hafta = Array.from({ length: 7 }, (_, i) => gunEkle(pzt, i));
  const [tum, plan] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)").order("termin", { ascending: true, nullsFirst: false }), sb),
    hepsi<Plan>((s) => s.from("montaj_isi").select("siparis_id,sevk_plan,randevu,plan_bitis,ekip_id").order("siparis_id"), sb),
  ]);
  const isi = new Map(tum.map((x) => [x.siparis_id, x]));
  // Haftanın olayları Sevk ve Montaj Planı'ndan: sevk günü ve montaj başlangıcı. Kapanmış işler çıkar.
  const olay = plan.flatMap((m) => { const x = isi.get(m.siparis_id); if (!x) return [];
    return [m.sevk_plan ? { gun: m.sevk_plan, tur: "sevk" as const, x } : null, m.randevu ? { gun: m.randevu.slice(0, 10), tur: "montaj" as const, x } : null].filter((o) => o !== null); })
    .filter((o) => hafta.includes(o.gun));
  const sevkHafta = plan.filter((m) => m.sevk_plan && hafta.includes(m.sevk_plan) && isi.has(m.siparis_id));
  const yolda = new Set(plan.filter((m) => m.ekip_id && m.randevu && m.randevu.slice(0, 10) <= bugun && (m.plan_bitis ?? m.randevu.slice(0, 10)) >= bugun && isi.has(m.siparis_id)).map((m) => m.ekip_id)).size;
  const eksik = sevkHafta.filter((m) => { const x = isi.get(m.siparis_id)!; return (x.parca_hazir ?? 0) < (x.parca_toplam ?? 0); }).length;
  const bugunSevk = olay.filter((o) => o.gun === bugun && o.tur === "sevk").length, bugunMontaj = olay.filter((o) => o.gun === bugun && o.tur === "montaj").length;
  const bekleyen = tum.filter(sendenMi);
  const geciken = tum.filter((x) => gecikme(x, bugun)).sort((a, b) => gecikme(b, bugun) - gecikme(a, bugun));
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
    { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
    { k: "no", ad: "Sip No", en: "112px", tip: "sip", hucre: (x) => x.no },
    { k: "ist", ad: "Bayi", en: "minmax(200px,1.4fr)", hucre: (x) => <span className="block min-w-0"><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-yan">{baslik(x.il) || "İl yok"}</span></span> },
    { k: "asama", ad: "Aşama", en: "196px", hucre: (x) => <AsamaCizgi asama={x.asama} gecikti={gecikme(x, bugun) > 0} /> },
    { k: "sira", ad: "Sıradaki İş", en: "minmax(160px,1fr)", hucre: (x) => <span className="inline-flex h-8 max-w-full items-center gap-1 truncate rounded-2xl bg-card px-3 text-sm ring-1 ring-border"><ChevronRight className="size-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{siradaki(x)}</span></span> },
    { k: "termin", ad: "Termin", en: "104px", hucre: (x) => { const g = gecikme(x, bugun), k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className={cn("sayi block text-sm font-medium", g > 0 && "text-late")}>{tarih(x.termin)}</span><span className={cn("block t-kucuk", g > 0 ? "text-late" : "text-muted-foreground")}>{g ? `${g} gün gecikti` : k === 0 ? "bugün" : k !== null && k > 0 ? `${k} gün` : x.asama === "hakedis" ? "montaj bitti" : ""}</span></span> : <span className="t-yan">—</span>; } },
    { k: "durum", ad: "Durum", en: "176px", hucre: (x) => <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", ETIKET[hal(x, bugun)])}>{durum(x).ad}</span> },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-2">
        <div>
          <h1 className="t-sayfa">Merhaba, {baslik(ad).split(" ")[0]}</h1>
          <p className="t-yan">{new Date(bugun + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" })}{bugunSevk || bugunMontaj ? <> · bugün {[bugunSevk ? `${bugunSevk} sevk` : "", bugunMontaj ? `${bugunMontaj} montaj başlıyor` : ""].filter(Boolean).join(", ")}</> : " · bugün planlı sevk ve montaj yok"}</p>
        </div>
        {yonetici ? <div className="ml-auto"><Secim etiket="Görünüm" secenek={[{ href: "/ana", ad: "Satış", secili: true }, { href: "/ana?gorunum=yonetici", ad: "Yönetici", secili: false }]} /></div> : null}
      </div>

      <div className="mb-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Ozet ikon={Flame} ikonRenk="bg-[#FFE9E0] text-[#B93A0C]" ad="Senden Bekleyen" href="/satis" n={bekleyen.length} renk={bekleyen.length ? "text-primary" : undefined}
          alt={bekleyenSatir.length ? bekleyenSatir.map((s, i) => <span key={s.ad}>{i ? " · " : ""}<b className="sayi font-medium text-foreground">{s.n}</b> {s.ad.toLocaleLowerCase("tr")}</span>) : "senden adım bekleyen iş yok"} />
        <Ozet ikon={TriangleAlert} ikonRenk="bg-late-soft text-late" ad="Geciken" href="/satis" n={geciken.length} renk={geciken.length ? "text-late" : undefined}
          alt={geciken[0] ? <>en eskisi <b className="font-medium text-foreground">{gecikme(geciken[0], bugun)} gün</b> · <span className="sayi">{geciken[0].no}</span> {baslik(geciken[0].il)}</> : "termini geçen iş yok"} />
        <Ozet ikon={List} ikonRenk="bg-navy-soft text-navy" ad="Açık Sipariş" href="/satis" n={tum.length}
          ek={<div aria-hidden className="mt-1.5 flex h-[5px] gap-px overflow-hidden rounded-full">{kategori.map(([k, n]) => <i key={k} style={{ width: `${(n / Math.max(1, tum.length)) * 100}%`, background: katHex(k) }} />)}</div>}
          alt={kategori.slice(0, 3).map(([k, n], i) => <span key={k}>{i ? " · " : ""}<i aria-hidden className="mr-1 inline-block size-2 rounded-full align-middle" style={{ background: katHex(k) }} /><b className="sayi font-medium text-foreground">{n}</b> {k.replace("OPET ", "").replace(" Kimlik", "")}</span>)} />
        <Ozet ikon={Truck} ikonRenk="bg-done-soft text-done" ad="Bu Hafta Sevk" href="/sevk/plan" n={sevkHafta.length}
          alt={<><b className="sayi font-medium text-foreground">{yolda}</b> ekip yolda · {eksik ? <><b className="sayi font-medium text-foreground">{eksik}</b> işin eksik parçası var</> : "eksik parça yok"}</>} />
      </div>

      <div className="mb-3 grid grid-cols-1 gap-3 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section aria-label="Aşama dağılımı" className={KART}>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><ChartColumn className="size-4 text-navy" aria-hidden />Aşamalar<span className="ml-auto t-kucuk font-normal"><span className="sayi">{tum.length}</span> sipariş</span></h2>
          <ul>
            {ASAMALAR.map(([k, a]) => (
              <li key={k}><Link href={`/satis?asama=${k}`} className={cn("grid h-6 grid-cols-[96px_1fr_28px] items-center gap-2.5 text-sm hover:underline", !say(k) && "text-muted-foreground")}>
                <span>{a}</span>
                <span aria-hidden className="h-[5px] overflow-hidden rounded-full bg-tile"><i className="block h-full rounded-full bg-[#9FB6CC]" style={{ width: `${(say(k) / enCok) * 100}%` }} /></span>
                <b className="sayi text-right font-medium">{say(k)}</b>
              </Link></li>
            ))}
          </ul>
        </section>
        <section aria-label="Bu hafta sevk ve montaj" className={cn(KART, "min-w-0")}>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold"><CalendarDays className="size-4 text-navy" aria-hidden /><Link href="/takvim?g=hafta" className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">Bu Hafta</Link><span className="ml-auto t-kucuk font-normal whitespace-nowrap">sevk ve montaj · <Link href="/sevk/plan" className="hover:underline">Sevk ve Montaj Planı</Link>&apos;ndan</span></h2>
          <div className="overflow-x-auto">
            <ol className="grid min-w-[620px] grid-cols-7 gap-1.5">
              {hafta.map((g, i) => { const L = olay.filter((o) => o.gun === g).sort((a, b) => a.tur.localeCompare(b.tur)); return (
                <li key={g} className={cn("flex min-h-[132px] min-w-0 flex-col gap-1 rounded-xl bg-[#FAF9F6] px-2 py-1.5 ring-1 ring-[#ECE9E3]", g === bugun && "bg-card ring-2 ring-navy")}>
                  <span className="flex justify-between text-sm"><span className={cn(g === bugun ? "font-semibold" : "font-medium")}>{GUN[i]}</span><b className="sayi font-normal text-muted-foreground">{+g.slice(8)}</b></span>
                  {L.slice(0, 3).map((o) => { const Ik = o.tur === "sevk" ? Truck : Wrench; return <Link key={o.tur + o.x.siparis_id} href={`/siparis/${o.x.siparis_id}`} title={`${o.tur === "sevk" ? "Sevk" : "Montaj"} · ${o.x.no} ${kisaAd(o.x.bayi)}`} className="flex items-center gap-1 truncate rounded-md border-l-[3px] px-1.5 py-1 text-xs hover:underline" style={{ borderColor: katHex(o.x.kategori), background: `color-mix(in srgb, ${katHex(o.x.kategori)} 22%, white)` }}><Ik className="size-3 shrink-0" aria-label={o.tur === "sevk" ? "Sevk" : "Montaj"} /><span className="truncate"><b className="sayi font-medium">{o.x.no.replace("SIP-", "")}</b> {kisaAd(o.x.bayi)}</span></Link>; })}
                  {L.length > 3 ? <Link href="/sevk/plan" className="t-kucuk hover:underline">+{L.length - 3} daha</Link> : null}
                </li>
              ); })}
            </ol>
          </div>
          {olay.length ? null : <p className="mt-2 t-yan">Bu hafta planda sevk ya da montaj yok. Günler <Link href="/sevk/plan" className="text-foreground hover:underline">Sevk ve Montaj Planı</Link>&apos;na girilince burada görünür.</p>}
        </section>
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-1.5 text-sm font-semibold"><List className="size-4 text-navy" aria-hidden />Siparişler</h2>
        <span className="t-kucuk max-sm:hidden">senden bekleyenler, sonra gecikenler, sonra en yakın termin</span>
        <ul aria-label="Kategori renkleri" className="ml-auto flex flex-wrap gap-x-3 gap-y-1 t-kucuk max-md:hidden">
          {["OPET Kurumsal Kimlik", "OPET Market", "Siemens"].map((k) => <li key={k} className="flex items-center gap-1.5"><i aria-hidden className="h-3 w-1 rounded-full" style={{ background: katHex(k) }} />{k.replace("OPET ", "")}</li>)}
        </ul>
        <Link href="/satis" className="flex h-8 items-center gap-1.5 rounded-2xl bg-card px-3 text-sm font-medium ring-1 ring-border hover:bg-tile"><List className="size-4" aria-hidden />Bütün Açık Siparişler</Link>
      </div>
      <Tablo ad="Siparişler" sutunlar={sutunlar} satirlar={liste} anahtar={(x) => x.siparis_id} enAz={1100} grup={(x) => x.grup} grupSayi={(g) => grupToplam[g]}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })} bos="Açık sipariş yok. Yeni Kayıt ile ilk işi aç." />
    </>
  );
}

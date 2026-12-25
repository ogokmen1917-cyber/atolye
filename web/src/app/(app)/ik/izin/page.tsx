// İzin takvimi: seçili ekibin kişileri, seçili kişinin ayı ve ay özeti.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { BasHarf, Bekleme, Cubuk, Durum, KART, KisiAdi, RENK, YAZI } from "@/components/ik";
import { Islem } from "@/components/islem";
import { Acilir, AcilirSecenek, BosDurum } from "@/components/parca";
import { IZIN_AD, MESAI_SINIR, PERSONEL_SUTUN, YER_AD, ayEkle, ayMi, gunAz, gunEkle, haftaGunu, isGunu, kalanIzin, mesaiTon, pazartesi, sayiYaz, type Izin, type Mesai, type Personel, type Yer } from "@/lib/ik";
import { izinEkle, mesaiKarar } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AY_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "İzin Takvimi · AtOlye 2.0" };
type Sorgu = Promise<{ e?: string; s?: string; ay?: string }>;
type Montaj = { siparis_id: number; randevu: string; plan_bitis: string | null; siparis: { no: string; bayi: { ad: string } | null } | null };
const kes = (a: string, b: string) => (a > b ? a : b);

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb } = await kapi("/ik/izin");
  const bugun = bugunTr(), ay = ayMi(p.ay) ? p.ay : bugun.slice(0, 7), ilk = ay + "-01", son = gunEkle(ayEkle(ay, 1) + "-01", -1), yil = ay.slice(0, 4);
  const [P, Y, I] = await Promise.all([hepsi<Personel>((s) => s.from("ik_personel").select(PERSONEL_SUTUN).is("cikis", null).order("ad"), sb), yerler(sb), hepsi<Izin>((s) => s.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").order("id"), sb)]);
  const ekle = P.length ? (
    <MenuDugme yol="/ik/izin"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="İzin Ekle" aciklama="Gün boş bırakılırsa hafta sonu ve günü sabit resmi tatiller sayılmaz. Dini bayrama denk gelen izinde günü elle yaz." islem={izinEkle}
      alanlar={[{ k: "personel", etiket: "Personel", tip: "select", zorunlu: true, ilk: p.s ?? "", secenek: [["", "Seç"], ...P.map((x) => [String(x.id), x.ad] as [string, string])] }, { k: "tur", etiket: "Tür", tip: "select", zorunlu: true, ilk: "yillik", secenek: Object.entries(IZIN_AD) }, { k: "bas", etiket: "Başlangıç", tip: "date", zorunlu: true }, { k: "bit", etiket: "Bitiş (Son İzin Günü)", tip: "date", zorunlu: true }, { k: "gun", etiket: "Gün" }]}><Plus aria-hidden />İzin Ekle</Islem></MenuDugme>) : null;
  if (!P.length) return <><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">İzin Takvimi</h1></div><nav aria-label="Görünüm" className="anahtar mb-3">{[["/ik/izin", "İzin Takvimi"], ["/ik/mesai", "Mesai Girişi"]].map(([h, a]) => <Link key={h} href={h} aria-current={h === "/ik/izin" ? "true" : undefined} className="anahtar-oge">{a}</Link>)}</nav><BosDurum baslik="Takvim Personel Girilince Dolar">İzinler ve onaylı mesai burada kişi kişi görünür. <Link href="/ik/personel" className="font-medium text-foreground underline">Personel ekranına git</Link></BosDurum></>;
  const varolan = new Set(P.map(yerAnahtar)), grup = p.e && varolan.has(p.e) ? p.e : p.s && P.some((x) => x.id === +p.s!) ? yerAnahtar(P.find((x) => x.id === +p.s!)!) : yerAnahtar(P[0]);
  const E = P.filter((x) => yerAnahtar(x) === grup), sec = E.find((x) => x.id === +(p.s ?? 0)) ?? E[0];
  const [M, MJ] = await Promise.all([
    hepsi<Mesai & { siparis: { no: string } | null }>((s) => s.from("ik_mesai").select("id,personel_id,gun,saat,siparis_id,durum,siparis(no)").in("personel_id", E.map((x) => x.id)).neq("durum", "red").gte("gun", yil + "-01-01").lte("gun", yil + "-12-31").order("id"), sb),
    sec.ekip_id ? sb.from("montaj_isi").select("siparis_id,randevu,plan_bitis,siparis(no,bayi(ad))").eq("ekip_id", sec.ekip_id).gte("randevu", gunEkle(ilk, -30)).lte("randevu", son) : Promise.resolve({ data: [] }),
  ]);
  const ozet = (x: Personel) => {
    const ic = I.filter((i) => i.personel_id === x.id && i.bas <= son && i.bit >= ilk), gun = (rapor: boolean) => ic.filter((i) => (i.tur === "rapor") === rapor).reduce((t, i) => t + isGunu(kes(i.bas, ilk), i.bit < son ? i.bit : son), 0);
    const sonG = bugun < son ? bugun : son, basG = kes(ilk, x.ise_giris ?? ilk), gecen = sonG < basG ? 0 : isGunu(basG, sonG), izinli = ic.reduce((t, i) => { const a = kes(i.bas, basG), b = i.bit < sonG ? i.bit : sonG; return t + (b < a ? 0 : isGunu(a, b)); }, 0);
    return { calisma: Math.max(0, gecen - izinli), izin: gun(false), rapor: gun(true), mesai: M.filter((m) => m.personel_id === x.id && m.durum === "onayli" && m.gun.startsWith(ay)).reduce((t, m) => t + Number(m.saat), 0) };
  };
  const o = ozet(sec), benim = M.filter((m) => m.personel_id === sec.id), ayM = benim.filter((m) => m.gun.startsWith(ay)), yilM = benim.filter((m) => m.durum === "onayli").reduce((t, m) => t + Number(m.saat), 0), mt = mesaiTon(yilM);
  const isler = [...ayM.reduce((h, m) => h.set(m.siparis?.no ?? "Genel İş", (h.get(m.siparis?.no ?? "Genel İş") ?? 0) + Number(m.saat)), new Map<string, number>())].sort((a, b) => b[1] - a[1]), bekleyen = ayM.filter((m) => m.durum === "bekliyor");
  const bas = pazartesi(ilk), hafta = Math.ceil((gunAz(bas, son) + 1) / 7);
  const bant = [
    ...I.filter((i) => i.personel_id === sec.id).map((i) => ({ k: "i" + i.id, bas: i.bas, bit: i.bit, renk: i.tur === "rapor" ? "bg-[#C9C1B4]/45" : "bg-[#9DB0BF]/35", ic: <>{IZIN_AD[i.tur]}</>, ad: IZIN_AD[i.tur] })),
    ...((MJ.data ?? []) as unknown as Montaj[]).map((m) => ({ k: "m" + m.siparis_id, bas: m.randevu, bit: m.plan_bitis && m.plan_bitis >= m.randevu ? m.plan_bitis : m.randevu, renk: "bg-[#E9A36B]/25", ic: <><span className="sayi text-primary">{m.siparis?.no}</span>&nbsp;{kisaAd(m.siparis?.bayi?.ad ?? "")}</>, ad: `${m.siparis?.no} montajı` })),
  ];
  const git = (d: Record<string, string | undefined>) => adres("/ik/izin", { e: grup, s: String(sec.id), ay: p.ay, ...d });
  const nokta = (r: string) => <i aria-hidden className="size-[9px] shrink-0 rounded-[3px]" style={{ background: r }} />;
  const gruplar = Y.secenek.filter(([k]) => varolan.has(k)), OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  return (
    <>{ekle}<div className="mb-3"><ModulIzi /><h1 className="t-sayfa">İzin Takvimi</h1></div><nav aria-label="Görünüm" className="anahtar mb-3">{[["/ik/izin", "İzin Takvimi"], ["/ik/mesai", "Mesai Girişi"]].map(([h, a]) => <Link key={h} href={h} aria-current={h === "/ik/izin" ? "true" : undefined} className="anahtar-oge">{a}</Link>)}</nav>
      <div className="grid items-stretch gap-3 xl:grid-cols-[226px_minmax(0,1fr)_250px]">
        <section className={cn(KART, "flex flex-col")}>
          <header className="flex min-h-[52px] items-center justify-between gap-2 border-b border-border px-3.5"><h2 className="truncate t-bolum">{Y.ad(sec)}</h2><Acilir ikon={Users} etiket="">{gruplar.map(([k, a]) => <AcilirSecenek key={k} href={adres("/ik/izin", { e: k, ay: p.ay })} secili={k === grup}>{a}<span className="ml-auto t-kucuk">{YER_AD[k.split(":")[0] as Yer]}</span></AcilirSecenek>)}</Acilir></header>
          <ul className="flex-1 max-xl:grid max-xl:max-h-64 max-xl:overflow-y-auto sm:max-xl:grid-cols-2">{E.map((x) => { const z = ozet(x); return <li key={x.id}><Link href={git({ s: String(x.id) })} scroll={false} aria-current={x.id === sec.id ? "true" : undefined} className={cn("block border-b border-border px-3.5 py-3 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset", x.id === sec.id ? "bg-satir-secili" : "hover:bg-tile")}><KisiAdi ad={x.ad} alt={x.gorev} boy={32} /><span aria-hidden className="mt-2.5 flex h-1.5 gap-0.5">{([["calisma", z.calisma], ["mesai", z.mesai / 9], ["izin", z.izin], ["rapor", z.rapor]] as const).map(([k, v]) => v ? <i key={k} className="rounded-full" style={{ flex: v, background: RENK[k] }} /> : null)}</span></Link></li>; })}</ul>
          <p className="grid grid-cols-2 gap-2 border-t border-border p-3.5 t-kucuk">{([["Çalışma", RENK.calisma], ["Mesai", RENK.mesai], ["İzin", RENK.izin], ["Rapor", RENK.rapor]]).map(([a, r]) => <span key={a} className="flex items-center gap-2">{nokta(r)}{a}</span>)}</p>
        </section>
        <section className={cn(KART, "flex min-w-0 flex-col overflow-hidden")}>
          <header className="flex min-h-[52px] items-center gap-1 border-b border-border px-3.5"><h2 className="mr-2 t-bolum">{AY_AD[+ay.slice(5) - 1]} {yil}</h2><Link href={git({ ay: ayEkle(ay, -1) })} aria-label="Önceki ay" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={git({ ay: ayEkle(ay, 1) })} aria-label="Sonraki ay" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link>{ay !== bugun.slice(0, 7) ? <Link href={git({ ay: undefined })} className="ml-auto text-sm font-medium hover:underline">Bu Ay</Link> : null}</header>
          <div className="grid grid-cols-7 border-b border-border py-2 t-kucuk">{["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((g) => <span key={g} className="pl-2.5">{g}</span>)}</div>
          <div className="grid flex-1 xl:min-h-[472px]" style={{ gridTemplateRows: `repeat(${hafta}, minmax(74px, 1fr))` }}>
            {Array.from({ length: hafta }, (_, h) => { const hb = gunEkle(bas, h * 7), hs = gunEkle(hb, 6), B = bant.filter((b) => b.bas <= hs && b.bit >= hb); return (
              <div key={hb} className="relative grid grid-cols-7">
                {Array.from({ length: 7 }, (_, g) => { const d = gunEkle(hb, g), ic = d.startsWith(ay), gm = ayM.filter((m) => m.gun === d), sa = gm.reduce((t, m) => t + Number(m.saat), 0), tarali = !ic || (g > 4 && !sa); return (
                  <div key={d} className={cn("flex items-start justify-between border-r border-b border-border p-1 sm:p-1.5", g === 6 && "border-r-0", h === hafta - 1 && "border-b-0")} style={tarali ? { backgroundImage: "repeating-linear-gradient(135deg, var(--border) 0 1px, var(--tile) 1px 6px)" } : undefined}>
                    <time dateTime={d} aria-current={d === bugun ? "date" : undefined} className={cn("sayi grid h-[22px] min-w-6 place-items-center rounded-[7px] text-sm", d === bugun ? "bg-navy text-white" : tarali && "text-muted-foreground/75")}>{+d.slice(8)}</time>
                    {ic && sa ? <span className={cn("sayi pt-0.5 text-xs", gm.some((m) => m.durum === "bekliyor") ? "text-warn" : "text-primary")} title={gm.some((m) => m.durum === "bekliyor") ? "Onay bekliyor" : "Onaylı mesai"}>+{sayiYaz(sa)}<span className="max-sm:hidden"> sa</span></span> : null}
                  </div>); })}
                <div className="pointer-events-none absolute inset-x-0 bottom-1.5 grid grid-cols-7 gap-y-1">{B.map((b) => <span key={b.k} title={b.ad} className={cn("mx-1 flex h-6 items-center truncate rounded-[7px] px-2 text-xs font-medium", b.renk)} style={{ gridColumn: `${b.bas < hb ? 1 : haftaGunu(b.bas) + 1} / ${b.bit > hs ? 8 : haftaGunu(b.bit) + 2}` }}><span className="truncate">{b.ic}</span></span>)}</div>
              </div>); })}
          </div>
        </section>
        <aside className={KART} aria-label={`${sec.ad} özeti`}>
          <header className="flex items-center gap-3 border-b border-border px-4 py-3.5"><BasHarf ad={sec.ad} boy={42} /><span className="min-w-0"><Link href={`/ik/personel/${sec.id}`} className="block truncate text-base font-semibold hover:underline">{sec.ad}</Link><span className="t-yan">{AY_AD[+ay.slice(5) - 1]} Özeti</span></span></header>
          <dl className="grid gap-3 border-b border-border p-4 text-sm">{([["Çalışma", RENK.calisma, `${o.calisma} gün`], ["Mesai", RENK.mesai, `${sayiYaz(o.mesai)} sa`], ["İzin", RENK.izin, `${o.izin} gün`], ["Rapor", RENK.rapor, `${o.rapor} gün`], ["Kalan İzin", "transparent", `${sayiYaz(kalanIzin(sec, I))} gün`]]).map(([a, r, v]) => <div key={a} className="flex items-center gap-2.5"><i aria-hidden className={cn("size-[9px] rounded-[3px]", r === "transparent" && "border border-input")} style={{ background: r }} /><dt className="flex-1">{a}</dt><dd className="sayi">{v}</dd></div>)}</dl>
          <div className="border-b border-border p-4"><p className="mb-2 flex justify-between text-sm"><span>{yil} Mesaisi</span><span className={cn("sayi", mt ? YAZI[mt] : "text-muted-foreground")}>{sayiYaz(yilM)} / {MESAI_SINIR}</span></p><Cubuk dolu={yilM} toplam={MESAI_SINIR} ton={mt ?? undefined} renk={mt ? undefined : RENK.mesai} /></div>
          <div className="p-4"><h3 className="mb-2 font-semibold">Mesai Hangi İşe Gitti</h3>{isler.length ? <ul className="grid gap-2 text-sm">{isler.map(([n, s]) => <li key={n} className="flex justify-between"><span className={n === "Genel İş" ? "" : "sayi text-primary"}>{n}</span><span className="sayi">{sayiYaz(s)} sa</span></li>)}</ul> : <p className="t-yan">Bu ay mesai yok.</p>}</div>
          {bekleyen.length ? <div className="border-t border-border p-4"><Durum ton="warn">Onay Bekliyor</Durum><ul className="mt-1 mb-3 grid gap-1 text-sm">{bekleyen.map((m) => <li key={m.id}>{tarih(m.gun, true)}, {sayiYaz(Number(m.saat))} saat mesai</li>)}</ul><div className="flex gap-2"><Tikla islem={mesaiKarar.bind(null, bekleyen.map((m) => m.id), "onayli", {})} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-navy px-3 text-sm font-medium text-white"><Check className="size-4" aria-hidden />Onayla</Tikla><Tikla islem={mesaiKarar.bind(null, bekleyen.map((m) => m.id), "red", {})} className="h-9 rounded-md border border-input px-3 text-sm font-medium hover:bg-tile">Geri Çevir</Tikla></div></div> : null}
        </aside>
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

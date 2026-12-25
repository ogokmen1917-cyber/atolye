// İzin ve mesai: ay boyunca kim ne zaman yok. Kişiye basınca sağda ay özeti ve onay bekleyen mesaisi açılır.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Plus, Users } from "lucide-react";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { BasHarf, Bekleme, Cubuk, Durum, KART, KisiAdi, RENK, YAZI } from "@/components/ik";
import { Islem } from "@/components/islem";
import { Acilir, AcilirSecenek, BosDurum } from "@/components/parca";
import { IZIN_AD, MESAI_SINIR, PERSONEL_SUTUN, ayEkle, ayMi, gunAz, gunEkle, haftaGunu, isGunu, kalanIzin, mesaiTon, sayiYaz, type Izin, type Mesai, type Personel } from "@/lib/ik";
import { izinEkle, mesaiKarar } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AY_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "İzin Takvimi · AtOlye 2.0" };
type Sorgu = Promise<{ e?: string; s?: string; ay?: string; g?: string; q?: string }>;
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
  // Zaman çizelgesi: her kişi bir satır, ayın günleri yan yana. Açılışta yalnız o ay izni olanlar gelir.
  const varolan = new Set(P.map(yerAnahtar)), grup = p.e && varolan.has(p.e) ? p.e : "", q = (p.q ?? "").trim().toLocaleLowerCase("tr"), herkes = p.g === "hepsi";
  const ayIzin = I.filter((i) => i.bas <= son && i.bit >= ilk), izinli = new Set(ayIzin.map((i) => i.personel_id));
  const L = P.filter((x) => (herkes || izinli.has(x.id)) && (!grup || yerAnahtar(x) === grup) && (!q || x.ad.toLocaleLowerCase("tr").includes(q)));
  const sec = P.find((x) => x.id === +(p.s ?? 0)) ?? null, gunSay = +son.slice(8), gunler = Array.from({ length: gunSay }, (_, i) => gunEkle(ilk, i));
  const M = await hepsi<Mesai & { siparis: { no: string } | null }>((s) => s.from("ik_mesai").select("id,personel_id,gun,saat,siparis_id,durum,siparis(no)").neq("durum", "red").gte("gun", yil + "-01-01").lte("gun", yil + "-12-31").order("id"), sb);
  const ozet = (x: Personel) => {
    const ic = I.filter((i) => i.personel_id === x.id && i.bas <= son && i.bit >= ilk), gun = (rapor: boolean) => ic.filter((i) => (i.tur === "rapor") === rapor).reduce((t, i) => t + isGunu(kes(i.bas, ilk), i.bit < son ? i.bit : son), 0);
    const sonG = bugun < son ? bugun : son, basG = kes(ilk, x.ise_giris ?? ilk), gecen = sonG < basG ? 0 : isGunu(basG, sonG), izinli = ic.reduce((t, i) => { const a = kes(i.bas, basG), b = i.bit < sonG ? i.bit : sonG; return t + (b < a ? 0 : isGunu(a, b)); }, 0);
    return { calisma: Math.max(0, gecen - izinli), izin: gun(false), rapor: gun(true), mesai: M.filter((m) => m.personel_id === x.id && m.durum === "onayli" && m.gun.startsWith(ay)).reduce((t, m) => t + Number(m.saat), 0) };
  };
  const SEC = sec ? (() => { const o = ozet(sec), benim = M.filter((m) => m.personel_id === sec.id), ayM = benim.filter((m) => m.gun.startsWith(ay)), yilM = benim.filter((m) => m.durum === "onayli").reduce((t, m) => t + Number(m.saat), 0);
    const isler = [...ayM.reduce((h, m) => h.set(m.siparis?.no ?? "Genel İş", (h.get(m.siparis?.no ?? "Genel İş") ?? 0) + Number(m.saat)), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
    return { sec, o, yilM, mt: mesaiTon(yilM) as "late" | "warn" | null, isler, bekleyen: ayM.filter((m) => m.durum === "bekliyor") }; })() : null;
  const bugunYok = P.filter((x) => I.some((i) => i.personel_id === x.id && i.bas <= bugun && i.bit >= bugun)).length;
  const git = (d: Record<string, string | undefined>) => adres("/ik/izin", { e: grup || undefined, g: p.g, q: p.q, s: p.s, ay: p.ay, ...d });
  const gruplar = Y.secenek.filter(([k]) => varolan.has(k)), OK = "grid size-9 place-items-center rounded-xl hover:bg-navy-soft";
  const BANT: Record<string, string> = { yillik: "bg-[#9DB0BF]/40", rapor: "bg-[#C9C1B4]/55", mazeret: "bg-[#B79BD0]/35", ucretsiz: "bg-[#B79BD0]/35" };
  const kolon = `minmax(150px,220px) repeat(${gunSay}, minmax(0,1fr)) 76px`;
  return (
    <>{ekle}<div className="mb-3"><ModulIzi /><h1 className="t-sayfa">İzin ve Mesai</h1><p className="t-yan">{AY_AD[+ay.slice(5) - 1]} {yil} · bugün {bugunYok} kişi izinli · bu ay {izinli.size} kişinin izni var</p></div><nav aria-label="Görünüm" className="anahtar mb-3">{[["/ik/izin", "İzin Takvimi"], ["/ik/mesai", "Mesai Girişi"]].map(([h, a]) => <Link key={h} href={h} aria-current={h === "/ik/izin" ? "true" : undefined} className="anahtar-oge">{a}</Link>)}</nav>
      <div className={cn("grid items-start gap-3", SEC && "xl:grid-cols-[minmax(0,1fr)_250px]")}>
        <section className={cn(KART, "min-w-0 overflow-hidden")} aria-label="İzin çizelgesi">
          <header className="flex flex-wrap items-center gap-2 border-b border-border px-3.5 py-2">
            <h2 className="mr-1 t-bolum">{AY_AD[+ay.slice(5) - 1]} {yil}</h2><Link href={git({ ay: ayEkle(ay, -1) })} aria-label="Önceki ay" className={OK}><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={git({ ay: ayEkle(ay, 1) })} aria-label="Sonraki ay" className={OK}><ChevronRight className="size-[18px]" aria-hidden /></Link>
            {ay !== bugun.slice(0, 7) ? <Link href={git({ ay: undefined })} className="inline-flex h-[34px] items-center rounded-[9px] border border-border px-3 text-sm font-medium hover:bg-tile">Bu Ay</Link> : null}
            <span className="flex-1" />
            <nav aria-label="Kimler" className="anahtar">{([["", `İzinli Olanlar`, izinli.size], ["hepsi", "Herkes", P.length]] as const).map(([v, a, n]) => <Link key={v} href={git({ g: v || undefined })} scroll={false} aria-current={(p.g === "hepsi" ? "hepsi" : "") === v ? "true" : undefined} className="anahtar-oge">{a}<span className="sayi ml-1.5 text-muted-foreground">{n}</span></Link>)}</nav>
            <Acilir ikon={Users} etiket={grup ? (gruplar.find(([k]) => k === grup)?.[1] ?? "Bölüm") : "Bölüm"}>{[["", "Bütün Bölümler"] as [string, string], ...gruplar].map(([k, a]) => <AcilirSecenek key={k} href={git({ e: k || undefined })} secili={k === grup}>{a}</AcilirSecenek>)}</Acilir>
            <form role="search" className="max-sm:basis-full">{[["g", p.g], ["e", grup], ["ay", p.ay]].map(([n, v]) => (v ? <input key={n} type="hidden" name={n} value={v} /> : null))}<input name="q" defaultValue={p.q} aria-label="İsim ara" placeholder="İsim ara" className="h-[34px] w-full rounded-[9px] border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy sm:w-40 md:text-sm" /></form>
          </header>
          <div className="overflow-x-auto"><div className="min-w-[860px]" role="table" aria-label={`${AY_AD[+ay.slice(5) - 1]} ${yil} izinleri`}>
            <div role="row" className="grid h-9 items-stretch border-b border-border bg-tile t-kucuk" style={{ gridTemplateColumns: kolon }}>
              <span role="columnheader" className="flex items-center px-3.5 font-semibold text-foreground">Personel</span>
              {gunler.map((d) => <span role="columnheader" key={d} aria-current={d === bugun ? "date" : undefined} className={cn("sayi grid place-items-center", d === bugun ? "bg-navy font-medium text-white" : haftaGunu(d) > 4 && "text-muted-foreground/60")}>{+d.slice(8)}</span>)}
              <span role="columnheader" className="flex items-center justify-end px-3 font-semibold text-foreground">Kalan İzin</span>
            </div>
            {L.map((x) => { const benim = ayIzin.filter((i) => i.personel_id === x.id), mes = new Map<string, boolean>(); for (const m of M) if (m.personel_id === x.id && m.gun.startsWith(ay)) mes.set(m.gun, (mes.get(m.gun) ?? false) || m.durum === "bekliyor");
              return (
              <div role="row" key={x.id} className={cn("grid min-h-[46px] items-stretch border-b border-(--satir-cizgi) last:border-b-0", x.id === sec?.id && "bg-satir-secili")} style={{ gridTemplateColumns: kolon }}>
                <Link role="rowheader" href={git({ s: x.id === sec?.id ? undefined : String(x.id) })} scroll={false} aria-current={x.id === sec?.id ? "true" : undefined} className="flex min-w-0 items-center px-3.5 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset"><KisiAdi ad={x.ad} alt={Y.ad(x)} /></Link>
                <div role="cell" className="relative grid" style={{ gridColumn: `2 / span ${gunSay}`, gridTemplateColumns: `repeat(${gunSay}, minmax(0,1fr))` }}>
                  {gunler.map((d, i) => <span key={d} className={cn("grid place-items-center border-l border-(--satir-cizgi)", d === bugun ? "bg-navy-soft" : haftaGunu(d) > 4 && "bg-tile")} style={{ gridColumn: i + 1, gridRow: 1 }}>{mes.has(d) ? <i title={mes.get(d) ? "Mesai, onay bekliyor" : "Mesai"} role="img" aria-label={`${+d.slice(8)} ${AY_AD[+ay.slice(5) - 1]}: ${mes.get(d) ? "mesai, onay bekliyor" : "mesai"}`} className={cn("size-[7px] rounded-full", mes.get(d) ? "bg-warn" : "bg-primary")} /> : null}</span>)}
                  {benim.map((i) => { const a = gunAz(ilk, kes(i.bas, ilk)), b = gunAz(ilk, i.bit < son ? i.bit : son), uz = b - a + 1; return <span key={i.id} title={`${IZIN_AD[i.tur]} · ${tarih(i.bas, true)} – ${tarih(i.bit, true)} · ${sayiYaz(Number(i.gun))} gün`} className={cn("z-10 mx-0.5 flex h-[26px] items-center self-center truncate rounded-[6px] px-2 text-xs font-medium", BANT[i.tur] ?? BANT.yillik)} style={{ gridColumn: `${a + 1} / ${b + 2}`, gridRow: 1 }}>{uz >= 4 ? `${IZIN_AD[i.tur]} · ${sayiYaz(Number(i.gun))} gün` : uz >= 2 ? IZIN_AD[i.tur].split(" ")[0] : IZIN_AD[i.tur][0]}</span>; })}
                </div>
                <span role="cell" className="sayi flex items-center justify-end px-3 text-sm">{sayiYaz(kalanIzin(x, I))} gün</span>
              </div>); })}
            {!L.length ? <p className="px-5 py-10 text-center t-yan">{herkes || q || grup ? "Uyan personel yok." : `${AY_AD[+ay.slice(5) - 1]} ayında izni olan yok. Herkes'e basınca bütün personel gelir.`}</p> : null}
          </div></div>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-border px-3.5 py-2.5 t-kucuk">{([["Yıllık izin", BANT.yillik], ["Rapor", BANT.rapor], ["Mazeret ve ücretsiz izin", BANT.ucretsiz]] as const).map(([a, r]) => <span key={a} className="flex items-center gap-1.5"><i aria-hidden className={cn("h-2.5 w-3.5 rounded-[3px]", r)} />{a}</span>)}<span className="flex items-center gap-1.5"><i aria-hidden className="size-[7px] rounded-full bg-primary" />Mesai yapılan gün</span><span className="ml-auto">Kişiye basınca ay özeti açılır</span></p>
        </section>
        {SEC ? (({ sec, o, yilM, mt, isler, bekleyen }: NonNullable<typeof SEC>) => (
        <aside className={cn(KART, "self-start")} aria-label={`${sec.ad} özeti`}>
          <header className="flex items-center gap-3 border-b border-border px-4 py-3.5"><BasHarf ad={sec.ad} boy={42} /><span className="min-w-0"><Link href={`/ik/personel/${sec.id}`} className="block truncate text-base font-semibold hover:underline">{sec.ad}</Link><span className="t-yan">{AY_AD[+ay.slice(5) - 1]} Özeti</span></span></header>
          <dl className="grid gap-3 border-b border-border p-4 text-sm">{([["Çalışma", RENK.calisma, `${o.calisma} gün`], ["Mesai", RENK.mesai, `${sayiYaz(o.mesai)} sa`], ["İzin", RENK.izin, `${o.izin} gün`], ["Rapor", RENK.rapor, `${o.rapor} gün`], ["Kalan İzin", "transparent", `${sayiYaz(kalanIzin(sec, I))} gün`]]).map(([a, r, v]) => <div key={a} className="flex items-center gap-2.5"><i aria-hidden className={cn("size-[9px] rounded-[3px]", r === "transparent" && "border border-input")} style={{ background: r }} /><dt className="flex-1">{a}</dt><dd className="sayi">{v}</dd></div>)}</dl>
          <div className="border-b border-border p-4"><p className="mb-2 flex justify-between text-sm"><span>{yil} Mesaisi</span><span className={cn("sayi", mt ? YAZI[mt] : "text-muted-foreground")}>{sayiYaz(yilM)} / {MESAI_SINIR}</span></p><Cubuk dolu={yilM} toplam={MESAI_SINIR} ton={mt ?? undefined} renk={mt ? undefined : RENK.mesai} /></div>
          <div className="p-4"><h3 className="mb-2 font-semibold">Mesai Hangi İşe Gitti</h3>{isler.length ? <ul className="grid gap-2 text-sm">{isler.map(([n, s]) => <li key={n} className="flex justify-between"><span className={n === "Genel İş" ? "" : "sayi text-primary"}>{n}</span><span className="sayi">{sayiYaz(s)} sa</span></li>)}</ul> : <p className="t-yan">Bu ay mesai yok.</p>}</div>
          {bekleyen.length ? <div className="border-t border-border p-4"><Durum ton="warn">Onay Bekliyor</Durum><ul className="mt-1 mb-3 grid gap-1 text-sm">{bekleyen.map((m) => <li key={m.id}>{tarih(m.gun, true)}, {sayiYaz(Number(m.saat))} saat mesai</li>)}</ul><div className="flex gap-2"><Tikla islem={mesaiKarar.bind(null, bekleyen.map((m) => m.id), "onayli", {})} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-navy px-3 text-sm font-medium text-white"><Check className="size-4" aria-hidden />Onayla</Tikla><Tikla islem={mesaiKarar.bind(null, bekleyen.map((m) => m.id), "red", {})} className="h-9 rounded-md border border-input px-3 text-sm font-medium hover:bg-tile">Geri Çevir</Tikla></div></div> : null}
        </aside>
        ))(SEC) : null}
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

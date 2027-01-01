// Bugün: personel, makine, saha ve resmi işler tek listede. Satıra basınca ilgili kart açılır.
import { ModulIzi } from "@/components/modul-izi";
import { Fragment } from "react";
import Link from "next/link";
import { ChevronRight, CircleAlert, Clock, Calendar, HardHat, IdCard, Landmark, Plus, ShieldAlert, type LucideIcon } from "lucide-react";
import { Bekleme, Durum, KART, KisiAdi } from "@/components/ik";
import { GorevTik, MenuDugme } from "@/components/ik-dugme";
import { Bolum, SatirCizgi, Sekmeler, UST } from "@/components/eys";
import { Islem } from "@/components/islem";
import { KAYIT, kayitNo } from "@/lib/eys";
import { BELGE_SUTUN, GOREV_SUTUN, IZIN_AD, PERSONEL_SUTUN, TUR_SUTUN, belgeler, gunAz, gunEkle, type Belge, type BelgeTur, type Gorev, type Izin, type KisaKisi, type Personel } from "@/lib/ik";
import { gorevEkle, resmiYil } from "@/lib/ik-islem";
import { kapi } from "@/lib/ik-kapi";
import { bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "İnsan Kaynakları · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string }>;
type Is = { k: string; gun: string; ad: string; kim: string; tur: "personel" | "makine" | "saha" | "resmi" | "diger"; ikon: LucideIcon; yol: string; kart: string; gorev?: number; acil?: boolean };

const grupAd = (n: number) => (n < 0 ? "Gecikenler" : n === 0 ? "Bugün" : n <= 7 ? "Bu Hafta" : "Sonra");

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ik } = await kapi("/ik");
  const bugun = bugunTr(), ufuk = gunEkle(bugun, 45);
  const [P, T, B, G, YP, I, MS, , MJ, F, O] = await Promise.all([
    ik ? hepsi<Personel>((s) => s.from("ik_personel").select(PERSONEL_SUTUN).is("cikis", null).order("ad"), sb) : sb.rpc("ik_kisiler").then((r) => (r.data ?? []) as KisaKisi[]),
    sb.from("ik_belge_tur").select(TUR_SUTUN).order("sira"), hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb),
    hepsi<Gorev>((s) => s.from("ik_gorev").select(GOREV_SUTUN).is("yapildi_at", null).lte("son_gun", ufuk).order("son_gun").order("id"), sb),
    p.g === "yapilan" ? sb.from("ik_gorev").select(GOREV_SUTUN).not("yapildi_at", "is", null).order("yapildi_at", { ascending: false }).limit(60) : Promise.resolve({ data: [] }),
    ik ? sb.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").lte("bas", bugun).gte("bit", bugun) : Promise.resolve({ data: [] }),
    ik ? sb.from("ik_mesai").select("id", { count: "exact", head: true }).eq("durum", "bekliyor") : Promise.resolve({ count: 0 }), Promise.resolve(null),
    sb.from("montaj_isi").select("siparis_id,randevu,siparis(no,bayi(ad))").neq("durum", "kapandi").gte("randevu", gunEkle(bugun, -7)).lte("randevu", gunEkle(bugun, 21)).order("randevu"),
    hepsi<{ siparis_id: number; durum: string; risk: Record<string, boolean> | null }>((s) => s.from("saha_dosya").select("siparis_id,durum,risk").order("siparis_id"), sb),
    sb.from("ik_olay").select("id,tur,aciklama,zaman,karar,duzeltme,son_gun").is("kapandi_at", null).order("zaman"),
  ]);
  const ad = new Map((P as KisaKisi[]).map((x) => [x.id, x.ad])), tur = ((T.data ?? []) as BelgeTur[]).filter((t) => ik || t.grup === "secg"), dosya = new Map(F.map((d) => [d.siparis_id, d]));
  const montaj = (MJ.data ?? []) as unknown as { siparis_id: number; randevu: string; siparis: { no: string; bayi: { ad: string } | null } | null }[];
  const DL = (P as KisaKisi[]).map((x) => ({ x, L: belgeler(x, tur, B, bugun) }));
  const isler: Is[] = [
    ...G.map((g): Is => ({ k: "g" + g.id, gun: g.son_gun, ad: g.ad, kim: [g.personel_id ? ad.get(g.personel_id) : null, g.konu, g.sorumlu].filter(Boolean).join(", "), tur: g.grup === "resmi" ? "resmi" : g.personel_id ? "personel" : "diger", ikon: g.grup === "resmi" ? Landmark : g.personel_id ? IdCard : Calendar, yol: g.personel_id && ik ? `/ik/personel/${g.personel_id}` : g.grup === "plan" || g.grup === "secg" ? "/ik/plan" : "/ik?g=resmi", kart: g.personel_id ? "Personel" : g.grup === "resmi" ? "Resmi" : "Yıllık Plan", gorev: g.id })),
    ...DL.flatMap(({ x, L }) => L.filter((b) => b.durum === "bitti" || (b.durum === "yakin" && gunAz(bugun, b.belge!.bitis!) <= 45)).map((b): Is => ({ k: `b${x.id}-${b.tur.id}`, gun: b.belge!.bitis!, ad: `${b.tur.ad} ${b.durum === "bitti" ? "doldu" : "doluyor"}`, kim: [x.ad, x.gorev].filter(Boolean).join(", "), tur: "personel", ikon: IdCard, yol: `/ik/personel?s=${x.id}&b=${b.tur.id}`, kart: "Personel" }))),
    // Makine arızası ve bakımı burada gösterilmez; yeri Üretim, Makineler ekranıdır.
    ...montaj.filter((m) => { const d = dosya.get(m.siparis_id); return !d || ["taslak", "onayda"].includes(d.durum) || (d.durum === "onayli" && d.risk && Object.values(d.risk).includes(false)); }).map((m): Is => { const d = dosya.get(m.siparis_id); return { k: "s" + m.siparis_id, gun: d?.durum === "onayda" ? bugun : m.randevu, ad: d?.durum === "onayda" ? "Saha formu onay bekliyor" : d?.durum === "onayli" ? "Risk kartında Hayır var, iş başlamadı" : "Saha formu tamamlanmadı", kim: `${kisaAd(m.siparis?.bayi?.ad ?? "")}, montaj ${tarih(m.randevu)}`, tur: "saha", ikon: HardHat, yol: `/saha/${m.siparis_id}`, kart: m.siparis?.no ?? "", acil: d?.durum === "onayli" }; }),
    ...((O.data ?? []) as { id: number; tur: string; aciklama: string; zaman: string; karar: string | null; duzeltme: string | null; son_gun: string | null }[]).map((o): Is => ({ k: "o" + o.id, gun: o.son_gun ?? gunEkle(o.zaman, 3), ad: o.duzeltme ? `${KAYIT[o.tur]?.ad}: düzeltme sürüyor` : `${KAYIT[o.tur]?.ad}: karar bekliyor`, kim: o.aciklama.slice(0, 70), tur: "diger", ikon: ShieldAlert, yol: `/ik/olay?s=${o.id}`, kart: kayitNo(o.tur, o.id) })),
    ...(MS.count ? [{ k: "m", gun: bugun, ad: `${MS.count} mesai onay bekliyor`, kim: "", tur: "personel", ikon: Clock, yol: "/ik/mesai", kart: "Mesai" } as Is] : []),
  ].sort((a, b) => a.gun.localeCompare(b.gun));
  const SUZ: [string, string, (x: Is) => boolean][] = [["tumu", "Tümü", () => true], ["geciken", "Geciken", (x) => x.gun < bugun], ["personel", "Personel", (x) => x.tur === "personel"], ["saha", "Saha", (x) => x.tur === "saha"], ...(ik ? [["resmi", "Resmi", (x: Is) => x.tur === "resmi"] as [string, string, (x: Is) => boolean]] : [])];
  const g = p.g === "yapilan" || SUZ.some(([k]) => k === p.g) ? p.g! : "tumu", L = isler.filter(SUZ.find(([k]) => k === g)?.[2] ?? (() => false));
  const oran = (ad: string, s: string) => { const X = DL.map(({ L }) => L.filter((b) => b.durum !== "yok" && (b.tur.sutun ?? b.tur.grup) === s)).filter((l) => l.length), kotu = X.filter((l) => l.some((b) => b.durum === "eksik" || b.durum === "bitti")).length, yakin = X.filter((l) => !l.some((b) => b.durum === "eksik" || b.durum === "bitti") && l.some((b) => b.durum === "yakin")).length; return { ad, n: X.length, tamam: X.length - kotu - yakin, yakin, kotu }; };
  const durum = [...(ik ? [oran("Özlük", "ozluk")] : []), oran("SEÇ-G", "secg"), oran("Meslek Belgeleri", "meslek")].filter((x) => x.n), izinli = ((I.data ?? []) as Izin[]).filter((i) => ad.has(i.personel_id)), yapilan = (YP.data ?? []) as Gorev[];
  const dolan = DL.reduce((t, { L }) => t + L.filter((b) => b.durum === "bitti" || (b.durum === "yakin" && gunAz(bugun, b.belge!.bitis!) <= 45)).length, 0), eksikKisi = DL.filter(({ L }) => L.some((b) => b.durum === "eksik")).length;
  return (
    <>
      <MenuDugme yol="/ik">{ik ? <Islem className={UST} baslik="Yılın Resmi İşlerini Aç" aciklama="Her ay için bordro ile muhtasar ve prim hizmet beyannamesi satırı açılır. Var olanlar çoğalmaz. Son gün hafta sonuna gelirse pazartesiye kayar; resmi tatile gelirse GİB takvimini kontrol et." onay="Aç" islem={resmiYil} alanlar={[{ k: "yil", etiket: "Yıl", zorunlu: true, ilk: String(+bugun.slice(0, 4) + 1) }]}><Landmark aria-hidden />Yılın İşleri</Islem> : null}
        <Islem gorunum="birincil" className={UST} baslik="Yeni İş" islem={gorevEkle.bind(null, ik && g === "resmi" ? "resmi" : "secg")} alanlar={[{ k: "ad", etiket: "İş", zorunlu: true }, { k: "konu", etiket: "Açıklama" }, { k: "sorumlu", etiket: "Sorumlu" }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true }]}><Plus aria-hidden />Yeni İş</Islem></MenuDugme>
      <div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Bugün</h1><p className="t-yan">{tarih(bugun, true)} · {P.length} personel{ik ? ` · ${izinli.length} kişi bugün yok` : ""}</p></div>
      {/* Dört sayı: sayfayı okumadan günün durumu. Her kutu ilgili ekrana götürür. */}
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{([
        ...(ik ? [["Bugün Yok", izinli.length, izinli.length ? [...new Set(izinli.map((i) => IZIN_AD[i.tur]))].join(" · ") : "herkes işte", "", "/ik/izin"]] : []),
        ["Süresi Dolan Belge", dolan, "45 gün içinde", dolan ? "text-late" : "", "/ik/personel?e=1"],
        ["Eksik Evrak", eksikKisi, "kişide eksik var", eksikKisi ? "text-warn" : "", "/ik/personel?e=1"],
        ["Açık Olay", (O.data ?? []).length, "karar ya da düzeltme bekliyor", "", "/ik/olay"],
      ] as [string, number, string, string, string][]).map(([a, n, alt, renk, yol]) => (
        <Link key={a} href={yol} className={cn(KART, "block px-4 py-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy")}><span className="block text-xs font-medium text-muted-foreground">{a}</span><span className="mt-0.5 flex items-baseline gap-2"><b className={cn("sayi text-2xl leading-8 font-semibold", renk)}>{n}</b><span className="t-kucuk">{alt}</span></span></Link>))}</div>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_330px]">
        <section className={cn(KART, "min-w-0")}>
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3"><Sekmeler ad="Süzgeç" L={[...SUZ.map(([k, a, f]) => ({ href: k === "tumu" ? "/ik" : `/ik?g=${k}`, ad: a, secili: g === k, sayi: isler.filter(f).length })), { href: "/ik?g=yapilan", ad: "Yapılan", secili: g === "yapilan" }]} /></header>
          {g === "yapilan" ? yapilan.length ? <ul>{yapilan.map((x) => <li key={x.id} className="flex min-h-11 items-center gap-2 border-b border-border pr-4 pl-2 text-sm last:border-b-0"><GorevTik id={x.id} yapildi ad={x.ad} /><span className="min-w-0 flex-1 font-medium">{x.ad}<span className="font-normal text-muted-foreground">{[x.personel_id ? ad.get(x.personel_id) : null, x.konu].filter(Boolean).map((t) => `, ${t}`)}</span></span><Durum ton="done" sayi>{tarih(x.yapildi_at!.slice(0, 10))}</Durum></li>)}</ul> : <p className="px-5 py-10 text-center t-yan">Henüz yapılan iş yok.</p>
            : L.length ? <ul>{L.slice(0, 150).map((x, i, A) => { const n = gunAz(bugun, x.gun), bas = i === 0 || grupAd(gunAz(bugun, A[i - 1].gun)) !== grupAd(n) ? grupAd(n) : null; return (<Fragment key={x.k}>
              {bas ? <li className="flex h-9 items-center gap-2 border-b border-border bg-tile px-3.5 text-sm font-semibold">{bas}<span className="sayi font-normal text-muted-foreground">{L.filter((y) => grupAd(gunAz(bugun, y.gun)) === bas).length}</span></li> : null}
              <li className="relative flex min-h-[46px] items-center gap-2 border-b border-border pr-3 pl-1.5 text-sm last:border-b-0 hover:bg-tile">
                <Link href={x.yol} aria-label={`${x.ad}, ${x.kim}`} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" />
                <span className="relative z-10 grid size-10 shrink-0 place-items-center">{x.gorev ? <GorevTik id={x.gorev} yapildi={false} ad={x.ad} /> : <x.ikon className="size-[18px] text-muted-foreground" aria-hidden />}</span>
                <span className={cn("flex w-[92px] shrink-0 items-center gap-1.5 whitespace-nowrap", n < 0 || x.acil ? "text-late" : n <= 7 ? "text-warn" : "text-muted-foreground")}>{n < 0 || x.acil ? <CircleAlert className="size-4" aria-hidden /> : n <= 7 ? <Clock className="size-4" aria-hidden /> : <Calendar className="size-4" aria-hidden />}{n < 0 ? `${-n} Gündür` : n === 0 ? "Bugün" : `${n} Gün`}</span>
                <span className="min-w-0 flex-1 sm:grid sm:grid-cols-2 sm:items-center sm:gap-3"><span className="block truncate font-medium" title={x.ad}>{x.ad}</span><span className="block truncate text-muted-foreground" title={x.kim}>{x.kim}</span></span>
                <span className={cn("w-[88px] shrink-0 truncate underline decoration-border underline-offset-4 max-sm:hidden", x.tur === "saha" && "sayi text-xs text-primary")}>{x.kart}</span><ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </li></Fragment>); })}</ul> : <p className="px-5 py-10 text-center t-yan">{g === "geciken" ? "Geciken iş yok." : "Önümüzdeki günlerde bekleyen iş yok."}</p>}
        </section>
        <aside className={KART}>
          {ik ? <Bolum baslik="Bugün Yok">{izinli.length ? <ul className="grid grid-cols-1 gap-2.5">{izinli.map((i) => <li key={i.id} className="flex items-center justify-between gap-3"><KisiAdi ad={ad.get(i.personel_id)!} /><span className="text-right t-kucuk">{IZIN_AD[i.tur]}, {tarih(gunEkle(i.bit, 1))} döner</span></li>)}</ul> : <p className="t-yan">Bugün herkes işte.</p>}</Bolum> : null}
          <Bolum baslik="Belge Durumu">{durum.length ? <div className="grid grid-cols-1 gap-3">{durum.map((x) => <div key={x.ad}><p className="mb-1 flex justify-between text-sm"><span>{x.ad}</span><span className="sayi text-xs text-muted-foreground">{x.tamam}/{x.n} kişi</span></p><span role="img" aria-label={`${x.ad}: ${x.tamam} tamam, ${x.yakin} yaklaşıyor, ${x.kotu} eksik`} className="flex h-[7px] overflow-hidden rounded-full bg-cubuk"><i className="bg-done" style={{ width: `${(100 * x.tamam) / x.n}%` }} /><i className="bg-[#E0B640]" style={{ width: `${(100 * x.yakin) / x.n}%` }} /><i className="bg-late" style={{ width: `${(100 * x.kotu) / x.n}%` }} /></span></div>)}</div> : <p className="t-yan">Personel girilince belge durumu burada görünür.{ik ? <> <Link href="/ik/personel" className="font-medium text-foreground underline">Personel ekranına git</Link></> : null}</p>}</Bolum>
          <Bolum baslik="Yaklaşan Montajlar" sag={<Link href="/saha" className="t-kucuk hover:underline">Saha Dosyaları</Link>}>{montaj.filter((m) => m.randevu >= bugun).length ? <ul>{montaj.filter((m) => m.randevu >= bugun).slice(0, 6).map((m) => { const d = dosya.get(m.siparis_id)?.durum; return <SatirCizgi key={m.siparis_id} sol={<Link href={`/saha?s=${m.siparis_id}`} className="flex gap-2 hover:underline"><span className="sayi w-14 shrink-0 text-xs leading-5 text-muted-foreground">{tarih(m.randevu)}</span><span className="truncate font-medium">{kisaAd(m.siparis?.bayi?.ad ?? "")}</span></Link>} sag={!d ? <Durum ton="yan">Başlanmadı</Durum> : d === "taslak" ? <Durum ton="warn">Dolduruluyor</Durum> : d === "onayda" ? <Durum ton="warn">Onay Bekliyor</Durum> : <Durum ton="done">Hazır</Durum>} />; })}</ul> : <p className="t-yan">Önümüzdeki üç haftada randevulu montaj yok.</p>}</Bolum>
        </aside>
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

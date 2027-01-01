// Makineler: liste ve bakım takvimi. Satıra basınca sağda makinenin kartı açılır; takvimde bakım güne sürüklenir.
import { ModulIzi } from "@/components/modul-izi";
import { Cog, Construction, Drill, Flame, Forklift, Gauge, Hammer, Printer, Ruler, Scissors, SprayCan, Zap } from "lucide-react";
import Link from "next/link";
import { Expand, Plus, QrCode } from "lucide-react";
import { DosyaAc } from "@/components/eys-dugme";
import { ACIK, Bolum, BelgeAdi, Dizi, GozSimge, Ikili, KOYU, ListeBasi, SatirCizgi, Sekmeler, Seviye, UST, type Kolon } from "@/components/eys";
import { Bekleme, Cubuk, Durum, KisiAdi } from "@/components/ik";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { Islem } from "@/components/islem";
import { ArizaDugme, BakimEkle, MDurum } from "@/components/makine";
import { DOSYA_TIP, KIM, MAKINE_TUR, NEDEN, SEVIYE, TEKRAR, adi, planGunleri, type Goz } from "@/lib/eys";
import { bakimBitir, makineGunluk, makineYaz } from "@/lib/eys-islem";
import { ayEkle, ayMi, gunAz, gunEkle, ggaayyyy, pazartesi, sayiYaz } from "@/lib/ik";
import { kapi } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { makineVeri } from "@/lib/makine-veri";
import { bugunTr, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";
import { MakineTakvim } from "./takvim";

export const metadata = { title: "Makineler · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; s?: string; t?: string; ay?: string }>;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ben, secg } = await kapi("/makine");
  const bugun = bugunTr(), takvim = p.t === "takvim", ay = ayMi(p.ay) ? p.ay : bugun.slice(0, 7), pzt = pazartesi(bugun), yonetir = secg || ben.rol === "uretim_mudur";
  const [V, G, PK, H] = await Promise.all([makineVeri(sb), sb.from("makine_gunluk").select("makine_id").eq("gun", bugun),
    hepsi<{ bolum_id: number; plan_gun: string; adet: number }>((s) => s.from("plan_kart").select("bolum_id,plan_gun,adet").not("plan_gun", "is", null).order("plan_gun").order("kalem_id").order("bolum_id").order("sira"), sb), sb.from("bolum_hiz").select("bolum_id,gunluk")]);
  const gunluk = new Set(((G.data ?? []) as { makine_id: number }[]).map((x) => x.makine_id)), hiz = new Map(((H.data ?? []) as { bolum_id: number; gunluk: number }[]).map((x) => [x.bolum_id, x.gunluk]));
  const tur = MAKINE_TUR.some(([k]) => k === p.g) ? p.g! : "uretim", T = V.M.filter((m) => m.tur === tur);
  const yuk = (b: number | null) => { if (b == null) return null; const a = PK.filter((k) => k.bolum_id === b && k.plan_gun >= pzt && k.plan_gun <= gunEkle(pzt, 5)).reduce((t, k) => t + k.adet, 0), kap = (hiz.get(b) ?? 0) * 5.5; return kap ? Math.round((100 * a) / kap) : null; };
  const S = T.map((m) => { const plan = V.P.filter((x) => x.makine_id === m.id && x.sonraki), d = V.D.filter((x) => x.makine_id === m.id), risk = d.find((x) => x.tip === "risk"), ar = V.A.filter((x) => x.makine_id === m.id); return { ...m, bolum: V.bolumAd.get(m.bolum_id ?? -1) ?? m.konum ?? "", sira: plan[0] ?? null, talimat: (d.some((x) => x.tip === "talimat") ? "tamam" : "eksik") as Goz, risk: (!risk ? "eksik" : risk.bitis && risk.bitis < gunEkle(bugun, 60) ? "kismi" : "tamam") as Goz, gunluk: (m.durum === "arizali" ? "yok" : gunluk.has(m.id) ? "tamam" : "kismi") as Goz, yetkili: V.Y.filter((y) => y.makine_id === m.id && y.onayli).length, durus: ar.filter((a) => a.kapandi_at && a.kapandi_at.slice(0, 10) >= gunEkle(bugun, -30)).reduce((t, a) => t + Number(a.durus_saat ?? 0), 0), yuk: yuk(m.bolum_id) }; });
  const git = (q: Record<string, string | undefined>) => adres("/makine", { g: p.g, t: p.t, ay: p.ay, ...q }), sec = S.find((x) => x.id === +(p.s ?? 0)) ?? (takvim ? undefined : S[0]);
  const bolumSec: [string, string][] = [["", "Seçilmedi"], ...V.bolum.map((b) => [String(b.id), b.ad] as [string, string])];
  const kolon: Kolon<(typeof S)[number]>[] = [
    { k: "ad", ad: "Makine", en: "minmax(180px,1.4fr)", hucre: (x) => { const I = makineIkon(x.ad, tur); return <span className="flex min-w-0 items-center gap-2.5"><span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-md bg-navy-soft text-foreground"><I className="size-4" /></span><span className="min-w-0"><span className="block truncate font-medium" title={x.ad}>{x.ad}</span>{x.bolum ? <span className="block truncate t-kucuk">{x.bolum}</span> : null}</span></span>; } }, { k: "d", ad: "Durum", en: "104px", hucre: (x) => <MDurum d={x.durum} /> },
    ...(tur === "uretim" ? [{ k: "g", ad: "Günlük", en: "58px", orta: true, hucre: (x) => <GozSimge g={x.gunluk} ad="Günlük kontrol" /> } as Kolon<(typeof S)[number]>] : []),
    { k: "s", ad: tur === "olcu" ? "Kalibrasyon" : "Bakım", en: tur === "olcu" ? "100px" : "78px", hucre: (x) => (x.sira?.sonraki ? <span className={cn("sayi text-sm", x.sira.sonraki < bugun ? "text-late" : x.sira.sonraki <= gunEkle(bugun, 7) && "text-warn")}>{x.sira.sonraki === bugun ? "Bugün" : tarih(x.sira.sonraki)}</span> : <span className="t-kucuk">Plan Yok</span>) },
    { k: "t", ad: "Talimat", en: "66px", orta: true, hucre: (x) => <GozSimge g={x.talimat} ad="Kullanma talimatı" /> }, { k: "r", ad: "Risk", en: "46px", orta: true, hucre: (x) => <GozSimge g={x.risk} ad="Risk değerlendirmesi" /> },
    { k: "y", ad: "Yetkili", en: "66px", sag: true, hucre: (x) => <span className={cn("sayi", !x.yetkili && "text-late")}>{x.yetkili}</span> }, { k: "u", ad: "Duruş (30 Gün)", en: "76px", sag: true, hucre: (x) => <span className="sayi">{x.durus ? `${sayiYaz(x.durus)} sa` : "–"}</span> },
    ...(tur === "uretim" ? [{ k: "q", ad: "Haftalık Yük", en: "112px", hucre: (x) => (x.yuk == null ? <span className="t-kucuk">Hız Yok</span> : <span className="flex w-full items-center gap-2"><Cubuk dolu={Math.min(100, x.yuk)} toplam={100} renk={x.yuk > 100 ? "var(--late)" : "#8A8378"} className="flex-1" /><span className="sayi text-xs text-muted-foreground">%{x.yuk}</span></span>) } as Kolon<(typeof S)[number]>] : []),
  ];
  const bas = <ListeBasi sag={<Sekmeler ad="Görünüm" L={[{ href: git({ t: undefined, ay: undefined }), ad: "Liste", secili: !takvim }, { href: git({ t: "takvim", s: undefined }), ad: "Takvim", secili: takvim }]} />}><Sekmeler ad="Tür" L={MAKINE_TUR.map(([k, a]) => ({ href: git({ g: k === "uretim" ? undefined : k, s: undefined }), ad: a, secili: tur === k, sayi: V.M.filter((m) => m.tur === k).length }))} /></ListeBasi>;
  const dugme = <MenuDugme yol="/makine">{yonetir ? <><Link href="/makine/etiket" className={cn(ACIK, UST)}><QrCode aria-hidden />Etiketler</Link><Islem className={UST} baslik="Yeni Kart" aciklama="Makine, kaldırma aracı, basınçlı kap ya da ölçü aleti." islem={makineYaz.bind(null, null)} alanlar={[{ k: "ad", etiket: "Ad", zorunlu: true, ipucu: "ör. Forklift 3 ton" }, { k: "tur", etiket: "Tür", tip: "select", zorunlu: true, ilk: tur, secenek: MAKINE_TUR }, { k: "bolum", etiket: "Bölüm", tip: "select", secenek: bolumSec }, { k: "marka", etiket: "Marka" }, { k: "model", etiket: "Model" }, { k: "demirbas", etiket: "Demirbaş Kodu", ipucu: "ör. A-03" }, { k: "konum", etiket: "Yer" }, { k: "seri", etiket: "Seri No" }]}><Plus aria-hidden />Yeni Kart</Islem></> : null}{takvim && yonetir ? <BakimEkle bugun={bugun} L={V.M} ust /> : <ArizaDugme id={null} L={V.M} ust />}</MenuDugme>;

  if (takvim) {
    const ilk = ay + "-01", son = gunEkle(ayEkle(ay, 1) + "-01", -1), adM = new Map(V.M.map((m) => [m.id, m.ad]));
    const isler = V.P.flatMap((x) => planGunleri(x, ilk, son).map((g) => ({ ...x, ...g }))), dolu = new Set(PK.map((k) => `${k.bolum_id}|${k.plan_gun}`));
    const hafta = V.P.filter((x) => x.sonraki && x.sonraki <= gunEkle(pzt, 6));
    return <>{dugme}<div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Makineler, Bakım Takvimi</h1></div><Ikili genis sol={<>{bas}<MakineTakvim ay={ay} bugun={bugun} gunSay={gunAz(ilk, son) + 1} makineler={T.map((m) => ({ id: m.id, ad: m.ad, bolum: m.bolum_id }))} isler={isler} arizalar={V.A.filter((a) => a.durdu && a.acildi_at.slice(0, 10) <= son && (!a.kapandi_at || a.kapandi_at.slice(0, 10) >= ilk)).map((a) => ({ makine: a.makine_id, bas: a.acildi_at.slice(0, 10), bit: a.kapandi_at?.slice(0, 10) ?? (a.parca_gun && a.parca_gun > bugun ? a.parca_gun : bugun), ad: a.parca && !a.kapandi_at ? "Arıza, parça bekliyor" : "Arıza" }))} dolu={[...dolu]} yonetir={yonetir} onceki={git({ ay: ayEkle(ay, -1) })} sonraki={git({ ay: ayEkle(ay, 1) })} /></>}
      sag={<><Bolum baslik="Geciken ve Bu Hafta" sag={<span className="t-kucuk">{hafta.length} bakım</span>}>{hafta.length ? <ul>{hafta.map((x) => <SatirCizgi key={x.id} sol={<Link href={`/makine/${x.makine_id}`} className="font-medium hover:underline">{adM.get(x.makine_id)}</Link>} alt={[x.ad, x.saat ? `${sayiYaz(Number(x.saat))} saat` : ""].filter(Boolean).join(", ")} sag={<Durum ton={x.sonraki! < bugun ? "late" : "warn"}>{x.sonraki === bugun ? "Bugün" : tarih(x.sonraki)}</Durum>} />)}</ul> : <p className="t-yan">Bu hafta bakım yok.</p>}</Bolum>{yonetir ? <p className="border-t border-border p-4 t-kucuk">Bakımı boş güne sürükle. Süresi yazılan bakım o gün Üretim Planı’nda bölümün kapasitesinden düşer.</p> : null}</>} /></>;
  }
  const plan = sec ? V.P.filter((x) => x.makine_id === sec.id) : [], dos = sec ? V.D.filter((x) => x.makine_id === sec.id) : [], yet = sec ? V.Y.filter((x) => x.makine_id === sec.id) : [], ar = sec ? V.A.find((x) => x.makine_id === sec.id) : undefined, vade = plan.filter((x) => x.sonraki && x.sonraki <= gunEkle(bugun, 7));
  return (
    <>{dugme}<div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Makineler</h1></div>
      <Ikili secildi={!!p.s} sol={<>{bas}<Dizi ad="Makineler" kolon={kolon} satir={S} anahtar={(x) => x.id} secili={sec?.id} href={(x) => ({ yol: git({ s: String(x.id) }), ad: x.ad })} enAz={tur === "uretim" ? 790 : 640} bos={yonetir ? "Bu türde kart yok. Yeni Kart düğmesiyle ekle." : "Bu türde kart yok."} /></>}
        sag={sec ? <>
          <header className="flex items-start justify-between gap-2 p-4"><span className="min-w-0"><h2 className="t-bolum">{sec.ad}</h2><span className="t-yan">{[sec.bolum, sec.marka, sec.model, sec.demirbas_kodu].filter(Boolean).join(", ")}</span></span><MDurum d={sec.durum} /></header>
          {vade.length ? <Bolum baslik="Yaklaşan Bakım"><ul>{vade.map((x) => <SatirCizgi key={x.id} sol={x.ad} alt={`${adi(KIM, x.kim)}, ${x.sonraki === bugun ? "bugün" : ggaayyyy(x.sonraki)}`} sag={yonetir ? <Islem className="h-9 px-3" baslik={`Bakımı Bitir, ${x.ad}`} islem={bakimBitir.bind(null, x.id)} alanlar={[{ k: "tarih", etiket: "Yapıldığı Gün", tip: "date", zorunlu: true, ilk: bugun }, { k: "yapilan", etiket: "Ne Yapıldı", tip: "textarea" }, { k: "saat", etiket: "Süre (Saat)", ilk: x.saat != null ? String(x.saat).replace(".", ",") : "" }, { k: "yapan", etiket: "Yapan Kişi ya da Firma" }]}>Bitir</Islem> : <Durum ton="warn">Bekliyor</Durum>} />)}</ul></Bolum> : null}
          <Bolum baslik="Dokümanlar"><ul>{DOSYA_TIP.slice(0, 4).map(([k, a]) => { const f = dos.find((x) => x.tip === k); return <SatirCizgi key={k} sol={<BelgeAdi>{f ? <DosyaAc yol={f.yol} className="text-left underline decoration-border underline-offset-4 hover:decoration-foreground">{a}</DosyaAc> : a}</BelgeAdi>} sag={f ? <Durum ton={f.bitis && f.bitis < bugun ? "late" : "done"} sayi={!!f.bitis}>{f.bitis ? ggaayyyy(f.bitis) : "Var"}</Durum> : <Durum ton={k === "talimat" || k === "risk" ? "late" : "yan"}>Yok</Durum>} />; })}</ul></Bolum>
          <Bolum baslik="Yetkililer">{yet.length ? <ul className="grid grid-cols-1 gap-2">{yet.slice(0, 5).map((y) => <li key={y.personel_id} className="flex items-center justify-between gap-2"><KisiAdi ad={y.ad} /><span className="flex items-center gap-2 text-sm">{y.onayli ? <><Seviye n={y.seviye} />{SEVIYE[y.seviye]}</> : <Durum ton="warn">Onay Bekliyor</Durum>}</span></li>)}</ul> : <p className="t-yan">Bu makineye yetkili kimse yazılmadı.</p>}</Bolum>
          {ar ? <Bolum baslik={ar.kapandi_at ? "Son Arıza" : "Açık Arıza"}><ul><SatirCizgi sol={ar.aciklama || adi(NEDEN, ar.neden)} alt={ggaayyyy(ar.acildi_at)} sag={ar.kapandi_at ? <span className="sayi">{ar.durus_saat ? `${sayiYaz(Number(ar.durus_saat))} sa` : ""}</span> : <Durum ton="late">Açık</Durum>} /></ul></Bolum> : null}
          <div className="grid grid-cols-1 gap-2 border-t border-border p-4">{sec.tur === "uretim" && sec.durum === "calisiyor" && !gunluk.has(sec.id) ? <Tikla islem={makineGunluk.bind(null, sec.id)} className={KOYU}>Günlük Kontrol Tamam</Tikla> : null}<span className="grid grid-cols-2 gap-2"><ArizaDugme id={sec.id} ad={sec.ad} /><Link href={`/makine/${sec.id}`} className={ACIK}><Expand aria-hidden />Kartı Aç</Link></span>{!plan.length ? <p className="t-kucuk">Bakım planı yok. Kartı açıp ekle ({TEKRAR.map(([, a]) => a.toLocaleLowerCase("tr")).slice(0, 3).join(", ")}…).</p> : null}</div>
        </> : null} />
    </>
  );
}
// Makine adından türüne uygun simge: liste taranırken makineyi adını okumadan tanıtır.
const IKON: [RegExp, typeof Cog][] = [[/lazer|laser|plazma/i, Zap], [/kaynak/i, Flame], [/boya|fırın|firin|toz/i, SprayCan], [/forklift|transpalet|istif/i, Forklift], [/vinç|vinc|caraskal|platform|sepet/i, Construction],
  [/kompres|basınç|basinc|tank|kazan/i, Gauge], [/bask[ıi]|print|plotter|folyo/i, Printer], [/matkap|delme|freze|cnc|router/i, Drill], [/pres|büküm|bukum|abkant|giyotin|makas/i, Hammer], [/kesim|testere|dilme|ebatlama/i, Scissors], [/terazi|kumpas|metre|ölç|olc/i, Ruler]];
function makineIkon(ad: string, tur: string) { return IKON.find(([r]) => r.test(ad))?.[1] ?? (tur === "olcu" ? Ruler : tur === "kaldirma" ? Construction : tur === "basincli" ? Gauge : Cog); }

export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

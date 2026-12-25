// Saha Dosyaları: montajı yaklaşan her işin formu, izinleri, ekibi ve onayı. Satıra basınca sağda dosya açılır.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { ChevronLeft, ChevronRight, CircleDashed, Pencil, Smartphone, FolderOpen } from "lucide-react";
import { Bekleme, Cubuk, Durum, YAZI, type Ton } from "@/components/ik";
import { ACIK, BelgeAdi, Dizi, GozAciklama, GozSimge, Ikili, KOYU, ListeBasi, SatirCizgi, Sekmeler, type Kolon } from "@/components/eys";
import { markaBul, sahaGozleri, sahaYuzde, type Cevap, type SahaDurum } from "@/lib/eys";
import { ayEkle, ayMi, gunAz, gunEkle, haftaGunu } from "@/lib/ik";
import { kapi } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { sahaVeri, SAHA_AD } from "@/lib/saha-veri";
import { baslik, bugunTr, kisaAd, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { AY_AD, GUN_AD } from "@/lib/takvim";
import { cn } from "@/lib/utils";

export const metadata = { title: "Saha Dosyaları · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; s?: string; t?: string; ay?: string }>;
type M = { siparis_id: number; ekip_id: number | null; randevu: string; plan_bitis: string | null; durum: string; siparis: { no: string; katalog: string | null; acan_id: number | null; sorumlu_id: number | null; bayi: { ad: string; il: string | null; musteri: { ad: string } | null } | null } | null };
type D = { siparis_id: number; durum: SahaDurum; cevap: Cevap; imza: { kod: string }[]; geri_sebep: string | null; risk: Record<string, boolean> | null };
const GOZ_AD = ["Form", "Risk", "Yöntem", "İzin", "Ekip", "Araç", "Kaldırma"];

function DurumYaz({ d, y }: { d: D | null; y: number }) {
  if (!d) return <span className="inline-flex items-center gap-1.5 text-muted-foreground"><CircleDashed className="size-4" aria-hidden />Başlanmadı</span>;
  if (d.durum === "taslak") return <span className="flex items-center gap-2"><Cubuk dolu={y} toplam={100} ton={d.geri_sebep ? "late" : "warn"} className="w-10" /><span className="sayi text-xs">{d.geri_sebep ? "Geri Geldi" : `%${y}`}</span></span>;
  const ton: Record<string, Ton> = { onayda: "warn", onayli: "done", sahada: "done", kapandi: "yan" };
  return <Durum ton={ton[d.durum]}>{SAHA_AD[d.durum]}</Durum>;
}

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ben, ik } = await kapi("/saha");
  const bugun = bugunTr(), kapanan = p.g === "kapanan";
  const [J, F, X, E, O, K] = await Promise.all([
    hepsi<M>((s) => { const q = s.from("montaj_isi").select("siparis_id,ekip_id,randevu,plan_bitis,durum,siparis(no,katalog,acan_id,sorumlu_id,saha_muaf_neden,bayi(ad,il,musteri(ad)))").not("randevu", "is", null); return (kapanan ? q.eq("durum", "kapandi").gte("randevu", gunEkle(bugun, -120)).order("randevu", { ascending: false }) : q.neq("durum", "kapandi").gte("randevu", gunEkle(bugun, -60)).order("randevu")).order("siparis_id"); }, sb),
    hepsi<D>((s) => s.from("saha_dosya").select("siparis_id,durum,cevap,imza,geri_sebep,risk").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; tip: string; kod: string | null }>((s) => s.from("saha_ek").select("siparis_id,tip,kod").order("id"), sb),
    sb.from("ekip").select("id,ad"), sb.rpc("saha_ekip_ozet"), sb.from("kisi").select("id,ad"),
  ]);
  const dosya = new Map(F.map((d) => [d.siparis_id, d])), ekipAd = new Map(((E.data ?? []) as { id: number; ad: string }[]).map((e) => [e.id, baslik(e.ad)])), ozet = new Map(((O.data ?? []) as { siparis_id: number; kisi: number; eksik: number }[]).map((o) => [o.siparis_id, o])), kisi = new Map(((K.data ?? []) as { id: number; ad: string }[]).map((k) => [k.id, baslik(k.ad)]));
  const S = J.map((m) => { const d = dosya.get(m.siparis_id) ?? null, tem = m.siparis?.sorumlu_id ?? m.siparis?.acan_id ?? null; return { muaf: (m.siparis as { saha_muaf_neden?: string | null } | null)?.saha_muaf_neden ?? null, sid: m.siparis_id, no: m.siparis?.no ?? "", yer: kisaAd(m.siparis?.bayi?.ad ?? ""), il: baslik(m.siparis?.bayi?.il ?? ""), is: d?.cevap.is || m.siparis?.katalog || "Montaj", randevu: m.randevu, ekip: m.ekip_id ? (ekipAd.get(m.ekip_id) ?? null) : null, d, y: d ? sahaYuzde(d.cevap) : 0, tem, temsilci: kisi.get(tem ?? 0) ?? "", goz: sahaGozleri(d, ozet.get(m.siparis_id) ?? null, X.filter((e) => e.siparis_id === m.siparis_id), markaBul(m.siparis?.bayi?.musteri?.ad)) }; });
  const uyar: Record<string, (x: (typeof S)[number]) => boolean> = { yaklasan: (x) => x.d?.durum !== "sahada" && x.d?.durum !== "kapandi", benim: (x) => x.tem === ben.id, onay: (x) => x.d?.durum === "onayda", sahada: (x) => x.d?.durum === "sahada", kapanan: () => true };
  const g = p.g && uyar[p.g] ? p.g : "yaklasan", L = S.filter(uyar[g]), takvim = p.t === "takvim";
  const git = (q: Record<string, string | undefined>) => adres("/saha", { g: p.g, t: p.t, ay: p.ay, ...q });
  const sid = L.find((x) => x.sid === +(p.s ?? 0))?.sid ?? (takvim ? undefined : L[0]?.sid), v = sid ? await sahaVeri(sb, sid) : null;
  const yazar = ["yonetici", "satis"].includes(ben.rol) || !!ben.yetki?.includes("secg") || ik;
  const kolon: Kolon<(typeof S)[number]>[] = [
    { k: "no", ad: "Sipariş", en: "104px", hucre: (x) => <span className="sayi truncate font-semibold text-primary">{x.no}</span> },
    { k: "yer", ad: "Yer", en: "minmax(130px,1.3fr)", hucre: (x) => <span className="truncate font-medium" title={x.yer}>{x.yer}</span> },
    { k: "m", ad: "Montaj", en: "66px", hucre: (x) => { const n = gunAz(bugun, x.randevu); return <span className={cn("sayi text-sm", !kapanan && n <= 1 && x.d?.durum !== "onayli" && x.d?.durum !== "sahada" && "text-late")}>{tarih(x.randevu)}</span>; } },
    { k: "e", ad: "Ekip", en: "minmax(80px,.7fr)", hucre: (x) => <span className={cn("truncate", !x.ekip && "text-muted-foreground")}>{x.ekip ?? "Atanmadı"}</span> },
    ...GOZ_AD.map((a, i): Kolon<(typeof S)[number]> => ({ k: a, ad: a, en: i === 6 ? "56px" : "46px", orta: true, cizgi: i === 0, hucre: (x) => <GozSimge g={x.goz[i]} ad={a} /> })),
    { k: "d", ad: "Durum", en: "112px", cizgi: true, hucre: (x) => x.muaf ? <span className="rozet bg-muted text-foreground" title={`Saha formu gerekmez: ${x.muaf}`}>Muaf</span> : <DurumYaz d={x.d} y={x.y} /> },
    { k: "t", ad: "Temsilci", en: "minmax(70px,.6fr)", hucre: (x) => <span className="truncate t-kucuk">{x.temsilci}</span> },
  ];
  const bas = <ListeBasi sag={<Sekmeler ad="Görünüm" L={[{ href: git({ t: undefined, ay: undefined }), ad: "Liste", secili: !takvim }, { href: git({ t: "takvim", s: undefined }), ad: "Takvim", secili: takvim }]} />}><Sekmeler ad="Süzgeç" L={([["yaklasan", "Yaklaşan"], ["benim", "Benim İşlerim"], ["onay", "Onay Bekleyen"], ["sahada", "Sahada"], ["kapanan", "Kapanan"]] as const).map(([k, a]) => ({ href: git({ g: k === "yaklasan" ? undefined : k, s: undefined }), ad: a, secili: g === k, sayi: k === "kapanan" && !kapanan ? undefined : kapanan && k !== "kapanan" ? undefined : S.filter(uyar[k]).length }))} /></ListeBasi>;
  const ay = ayMi(p.ay) ? p.ay : bugun.slice(0, 7), ilk = ay + "-01", gunSay = gunAz(ilk, ayEkle(ay, 1) + "-01");
  return (
    <><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Saha Dosyaları</h1></div>
      <Ikili secildi={!!p.s} sol={takvim ? <>{bas}
        <div className="flex items-center gap-1 px-4 pb-2"><h2 className="mr-1 t-bolum">{AY_AD[+ay.slice(5) - 1]} {ay.slice(0, 4)}</h2><Link href={git({ ay: ayEkle(ay, -1) })} aria-label="Önceki ay" className="grid size-9 place-items-center rounded-xl hover:bg-navy-soft"><ChevronLeft className="size-[18px]" aria-hidden /></Link><Link href={git({ ay: ayEkle(ay, 1) })} aria-label="Sonraki ay" className="grid size-9 place-items-center rounded-xl hover:bg-navy-soft"><ChevronRight className="size-[18px]" aria-hidden /></Link></div>
        <div className="overflow-x-auto"><div className="grid min-w-[700px] grid-cols-7 border-t border-border">{GUN_AD.map((a) => <span key={a} className="border-b border-border px-2 py-1.5 t-kucuk">{a.slice(0, 3)}</span>)}
          {Array.from({ length: haftaGunu(ilk) }, (_, i) => <span key={"b" + i} className="border-r border-b border-border bg-tile" />)}
          {Array.from({ length: gunSay }, (_, i) => gunEkle(ilk, i)).map((d) => <div key={d} className="min-h-[92px] min-w-0 border-r border-b border-border p-1.5"><span className={cn("sayi mb-1 inline-grid size-6 place-items-center rounded-md text-xs", d === bugun ? "bg-navy text-white" : "text-muted-foreground")}>{+d.slice(8)}</span>
            {L.filter((x) => x.randevu === d).map((x) => <Link key={x.sid} href={git({ s: String(x.sid) })} scroll={false} className={cn("mb-1 block rounded-lg px-2 py-1 text-xs leading-tight outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-navy", x.d && ["onayli", "sahada", "kapandi"].includes(x.d.durum) ? "bg-done-soft" : x.d?.durum === "onayda" ? "bg-warn-soft" : gunAz(bugun, d) <= 3 ? "bg-late-soft" : "bg-navy-soft", x.sid === sid && "ring-2 ring-foreground")}><span className="block truncate font-medium">{x.yer}</span><span className="block truncate text-muted-foreground">{x.ekip ?? "Ekip Yok"}</span></Link>)}</div>)}</div></div></>
        : <>{bas}<Dizi ad="Saha dosyaları" kolon={kolon} satir={L} anahtar={(x) => x.sid} secili={sid} href={(x) => ({ yol: git({ s: String(x.sid) }), ad: `${x.no} ${x.yer}` })} enAz={840} bos={g === "yaklasan" ? "Randevulu montaj yok. Montaj ekranında gün verilince iş burada görünür." : "Bu görünümde iş yok."} /><GozAciklama /></>}
        sag={v ? <Ozet v={v} bugun={bugun} yazar={yazar} /> : null} />
    </>
  );
}
function Ozet({ v, bugun, yazar }: { v: NonNullable<Awaited<ReturnType<typeof sahaVeri>>>; bugun: string; yazar: boolean }) {
  const n = v.randevu ? gunAz(bugun, v.randevu) : null, d = v.d?.durum, kapali = !d || d === "taslak" || d === "onayda", kotu = v.kisiler.filter((k) => k.eksik.length).length;
  return (
    <div className="grid gap-3 p-4">
      <div><p className="flex items-center justify-between gap-2"><Link href={`/siparis/${v.sid}`} className="sayi text-sm font-semibold text-primary underline-offset-2 hover:underline">{v.no}</Link>{n != null && kapali ? <Durum ton={n <= 1 ? "late" : n <= 7 ? "warn" : "yan"}>{n < 0 ? `${-n} Gün Geçti` : n === 0 ? "Montaj Bugün" : n === 1 ? "Montaj Yarın" : `${n} Gün Kaldı`}</Durum> : d ? <Durum ton={d === "kapandi" ? "yan" : "done"}>{SAHA_AD[d]}</Durum> : null}</p><h2 className="t-bolum mt-0.5">{v.yer}</h2><p className="t-yan">{[v.is, v.ekip ?? "Ekip Atanmadı"].join(", ")}</p></div>
      <ul className="border-t border-border">{v.belgeler.map((b) => { const im = v.ekler.some((e) => e.tip === "imza" && e.kod === b.kod), ek = v.ekler.some((e) => e.tip === b.kod); return <SatirCizgi key={b.kod} sol={<BelgeAdi><Link href={`/saha/${v.sid}?b=${b.kod}`} className="underline decoration-border underline-offset-4 hover:decoration-foreground">{b.ad}</Link></BelgeAdi>} alt={b.no ? <span className="sayi pl-6">{b.no}</span> : undefined}
        sag={b.tur === "ek" ? <Durum ton={ek ? "done" : "late"}>{ek ? "Yüklendi" : "Yok"}</Durum> : b.imza && im ? <Durum ton="done">İmzalı</Durum> : b.kod === "yontem" ? <Durum ton={v.c.yontem ? "done" : "late"}>{v.c.yontem ? "Bağlı" : "Seçilmedi"}</Durum> : <Durum ton={v.yuzde === 100 ? (d && !kapali ? "warn" : "done") : "warn"}>{v.yuzde === 100 ? (b.imza && d && !kapali ? "İmza Bekliyor" : "Hazır") : "Dolduruluyor"}</Durum>} />; })}
        <SatirCizgi sol="Ekip Belgeleri" sag={v.kisiler.length ? <Durum ton={kotu ? "late" : "done"}>{kotu ? `${kotu} Kişi Eksik` : `${v.kisiler.length} Kişi Uygun`}</Durum> : <Durum ton="yan">Personel Girilmedi</Durum>} /></ul>
      {v.d?.geri_sebep ? <p className="rounded-xl bg-warn-soft px-3 py-2.5 text-sm"><b className={cn("block font-semibold", YAZI.warn)}>Geri Geldi</b>{v.d.geri_sebep}</p> : null}
      {kapali ? <p className="rounded-xl bg-late-soft px-3 py-2.5 text-sm"><b className="block font-semibold text-late">Ekip Sahaya Çıkamaz</b>İK müdürü onaylayınca montaj panosundaki kilit açılır.</p> : null}
      <div className="grid gap-2">{(!d || d === "taslak") && yazar ? <Link href={`/saha/${v.sid}/form`} className={KOYU}><Pencil aria-hidden />{d ? "Forma Devam Et" : "Formu Doldur"}</Link> : d === "onayli" || d === "sahada" ? <Link href={`/saha/${v.sid}/telefon`} className={KOYU}><Smartphone aria-hidden />Saha Adımları</Link> : null}{d ? <Link href={`/saha/${v.sid}`} className={ACIK}><FolderOpen aria-hidden />Dosyayı Aç</Link> : null}</div>
    </div>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

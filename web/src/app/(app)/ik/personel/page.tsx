// Personel: kişi × belge tablosu. Göze basınca sağda o belge açılır. SEÇ-G yetkilisi yalnız SEÇ-G belgelerini görür.
import Link from "next/link";
import { CalendarPlus, Download, Expand, Lock, Plus, Search, Users, CircleAlert } from "lucide-react";
import { DosyaAc } from "@/components/eys-dugme";
import { ACIK, GozSimge, Ikili, ListeBasi, GozAciklama, SatirCizgi, Sekmeler, UST } from "@/components/eys";
import { BelgeGir } from "@/components/ik-belge";
import { BasHarf, Bekleme, BelgeDurumu, Durum, KART, KisiAdi } from "@/components/ik";
import { MenuDugme } from "@/components/ik-dugme";
import { Islem } from "@/components/islem";
import { Acilir, AcilirSecenek, BosDurum, Sayfalama } from "@/components/parca";
import { ExcelDugme } from "@/components/rapor-arac";
import type { Goz } from "@/lib/eys";
import { egitimPlanla } from "@/lib/eys-islem";
import { BELGE_SUTUN, PERSONEL_SUTUN, TUR_SUTUN, belgeOzet, belgeler, ggaayyyy, gunEkle, kalanIzin, sayiYaz, type Belge, type BelgeDurum, type BelgeTur, type Izin, type Personel } from "@/lib/ik";
import { kvkkTamam, personelEkle } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr, kisaAd, resimMi, tarih } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Personel · AtOlye 2.0" };
type Sorgu = Promise<{ k?: string; q?: string; s?: string; b?: string; y?: string; e?: string; sayfa?: string }>;
const BOY = 25, GRUP: Record<string, string> = { ozluk: "Özlük", secg: "SEÇ-G", meslek: "Meslek" };
const goz = (d: BelgeDurum["durum"]): Goz => (d === "tamam" ? "tamam" : d === "yakin" ? "kismi" : d === "yok" ? "yok" : "eksik");

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ik, yonetici } = await kapi("/ik/personel");
  const bugun = bugunTr();
  const [P, T, B, I, Y, A, YT] = await Promise.all([
    ik ? hepsi<Personel>((s) => s.from("ik_personel").select(PERSONEL_SUTUN).is("cikis", null).order("ad"), sb) : sb.rpc("ik_kisiler").then((r) => (r.data ?? []) as Personel[]),
    sb.from("ik_belge_tur").select(TUR_SUTUN).order("sira"), hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb),
    ik ? hepsi<Izin>((s) => s.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").eq("tur", "yillik").order("id"), sb) : Promise.resolve([] as Izin[]), yerler(sb), sb.from("ik_ayar").select("v").eq("k", "kvkk").maybeSingle(), sb.rpc("makine_yetkililer"),
  ]);
  const acik = A.data?.v === "tamam", turler = ((T.data ?? []) as BelgeTur[]).filter((t) => ik || t.grup === "secg"), yetki = (YT.data ?? []) as { personel_id: number; onayli: boolean }[];
  const S = P.map((x) => { const L = belgeler(x, turler, B, bugun); return { ...x, L, o: belgeOzet(L), oz: belgeOzet(L.filter((b) => b.tur.grup === "ozluk")), makine: yetki.filter((m) => m.personel_id === x.id && m.onayli).length, kaynak: L.some((b) => b.tur.kisa === "Kaynak" && b.durum !== "yok") }; });
  const uyar: Record<string, (x: (typeof S)[number]) => boolean> = { tumu: () => true, fabrika: (x) => x.yer === "fabrika", saha: (x) => x.yer === "saha", ofis: (x) => x.yer === "ofis", kaynakci: (x) => x.kaynak };
  const k = p.k && uyar[p.k] ? p.k : "tumu", q = (p.q ?? "").trim().toLocaleLowerCase("tr"), L = S.filter((x) => uyar[k](x) && (p.e !== "1" || x.o.eksik > 0) && (!p.y || yerAnahtar(x) === p.y) && (!q || x.ad.toLocaleLowerCase("tr").includes(q)));
  const sayfa = Math.min(Math.max(1, +(p.sayfa ?? 1) || 1), Math.max(1, Math.ceil(L.length / BOY))), G = L.slice((sayfa - 1) * BOY, sayfa * BOY), sec = L.find((x) => x.id === +(p.s ?? 0)) ?? G[0];
  const git = (d: Record<string, string | undefined>) => adres("/ik/personel", { k: p.k, q: p.q, y: p.y, e: p.e, sayfa: p.sayfa, s: p.s, b: p.b, ...d });
  const kol = turler.filter((t) => t.kisa), gr = ["ozluk", "secg", "meslek"].map((g) => ({ g, L: kol.filter((t) => t.sutun === g) })).filter((g) => g.L.length);
  const onem = { bitti: 0, eksik: 1, yakin: 2, tamam: 3, yok: 4 }, belge = sec ? (sec.L.find((b) => b.tur.id === +(p.b ?? 0)) ?? [...sec.L].sort((a, b) => onem[a.durum] - onem[b.durum])[0]) : undefined;
  const [url, MJ, E] = sec && belge ? await Promise.all([
    belge.belge?.yol ? sb.storage.from("ozluk").createSignedUrl(belge.belge.yol, 900).then((r) => r.data?.signedUrl ?? null) : null,
    sec.ekip_id && belge.tur.grup === "secg" ? sb.from("montaj_isi").select("siparis_id,randevu,siparis(no,bayi(ad))").eq("ekip_id", sec.ekip_id).neq("durum", "kapandi").gte("randevu", bugun).order("randevu").limit(1) : Promise.resolve({ data: [] }),
    sb.from("ik_belge_eski").select("id", { count: "exact", head: true }).eq("personel_id", sec.id).eq("tur_id", belge.tur.id),
  ]) : [null, { data: [] }, { count: 0 }];
  const montaj = (MJ.data?.[0] ?? null) as unknown as { siparis_id: number; randevu: string; siparis: { no: string; bayi: { ad: string } | null } | null } | null;
  const ekle = ik && acik ? <Islem gorunum="birincil" className={UST} baslik="Yeni Personel" aciklama="T.C. kimlik no, maaş ve sağlık bilgisi yazılmaz." onay="Personeli Ekle" islem={personelEkle}
    alanlar={[{ k: "ad", etiket: "Ad Soyad", zorunlu: true }, { k: "gorev", etiket: "Görev" }, { k: "yer", etiket: "Bölüm ya da Montaj Ekibi", tip: "select", zorunlu: true, secenek: [["", "Seç"], ...Y.secenek] }, { k: "giris", etiket: "İşe Giriş Tarihi", tip: "date", zorunlu: true, ilk: bugun }, { k: "izin", etiket: "Bugünkü Kalan Yıllık İzin (Gün)", zorunlu: true, ilk: "0" }, { k: "liste", etiket: "İşe Giriş Yapılacaklar Listesi", tip: "select", zorunlu: true, ilk: "evet", secenek: [["evet", "Aç (yeni işe giren)"], ["hayir", "Açma (zaten çalışıyor)"]] }]}><Plus aria-hidden />Yeni Personel</Islem> : null;
  if (!P.length) return (
    <><MenuDugme yol="/ik/personel">{ekle}</MenuDugme><h1 className="t-sayfa mb-3">Personel</h1>
      {acik || !ik ? <BosDurum baslik="Henüz Personel Yok">{ik ? "Yeni Personel düğmesiyle ilk kişiyi ekle." : "İnsan Kaynakları personeli girince belgeler burada görünür."}</BosDurum> : (
        <section className={cn(KART, "mx-auto mt-6 grid max-w-xl justify-items-center gap-3 p-8 text-center")}><span className="grid size-12 place-items-center rounded-2xl bg-warn-soft text-warn"><Lock className="size-6" aria-hidden /></span><h2 className="t-bolum">Personel Girişi KVKK Adımını Bekliyor</h2><p className="t-yan">Personel bilgisi yurt dışındaki sunucuda duracak. Avukat sözleşme ve bildirim adımını onaylayınca yönetici bu kilidi açar.</p>
          {yonetici ? <Islem gorunum="birincil" baslik="KVKK Adımı Tamam mı?" aciklama="Avukat onayı alındıysa personel girişini aç. Kimin ne zaman açtığı kaydedilir." onay="Evet, Girişi Aç" islem={kvkkTamam}>KVKK Adımı Tamam</Islem> : <Durum ton="warn">Yönetici onayı bekleniyor</Durum>}</section>)}</>
  );
  const durumAd = { tamam: "Tamam", yakin: "Yaklaşıyor", bitti: "Doldu", eksik: "Eksik", yok: "" };
  const excel = <ExcelDugme koyu ad="Personel Belgeleri" sutunlar={[{ k: "ad", ad: "Personel" }, { k: "yer", ad: "Bölüm" }, ...turler.map((t) => ({ k: "t" + t.id, ad: t.ad }))] as never} satirlar={L.map((x) => ({ h: { ad: x.ad, yer: Y.ad(x), ...Object.fromEntries(x.L.map((b) => ["t" + b.tur.id, b.belge?.bitis && b.durum !== "eksik" ? ggaayyyy(b.belge.bitis) : durumAd[b.durum]])) } })) as never} />;
  return (
    <><MenuDugme yol="/ik/personel">{excel}{ekle}</MenuDugme><h1 className="t-sayfa mb-3">Personel</h1>
      <Ikili genis secildi={!!p.s} sol={<>
        <ListeBasi sag={<><form role="search" className="relative max-sm:flex-1">{[["k", p.k], ["y", p.y], ["e", p.e]].map(([n, v]) => (v ? <input key={n} type="hidden" name={n} value={v} /> : null))}<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input name="q" defaultValue={p.q} aria-label="İsim ara" placeholder="İsim Ara" className="h-9 w-full rounded-[10px] border border-input bg-card pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy sm:w-36 md:text-sm" /></form>
          <Link href={git({ e: p.e === "1" ? undefined : "1", s: undefined, b: undefined, sayfa: undefined })} aria-pressed={p.e === "1"} role="button" className={cn("inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-sm font-medium ring-1 ring-border ring-inset", p.e === "1" ? "bg-navy text-white" : "bg-card hover:bg-tile")}><CircleAlert className="size-4" aria-hidden />Yalnız Eksikler</Link>
          <Acilir ikon={Users} etiket={p.y ? (Y.secenek.find(([v]) => v === p.y)?.[1] ?? "Bölüm") : "Bölüm"}>{[["", "Bütün Bölümler"] as [string, string], ...Y.secenek.filter(([v]) => P.some((x) => yerAnahtar(x) === v))].map(([v, a]) => <AcilirSecenek key={v} href={git({ y: v || undefined, s: undefined, sayfa: undefined })} secili={(p.y ?? "") === v}>{a}</AcilirSecenek>)}</Acilir></>}>
          <Sekmeler ad="Süzgeç" L={([["tumu", "Tümü"], ["fabrika", "Fabrika"], ["saha", "Montaj"], ["ofis", "Ofis"], ["kaynakci", "Kaynakçı"]] as const).map(([v, a]) => ({ href: git({ k: v === "tumu" ? undefined : v, s: undefined, b: undefined, sayfa: undefined }), ad: a, secili: k === v, sayi: S.filter(uyar[v]).length }))} /></ListeBasi>
        <div className="overflow-x-auto"><table className="w-full border-collapse text-sm" style={{ minWidth: 255 + kol.length * 41 + (ik ? 128 : 44) }}><caption className="sr-only">Personel ve belgeleri</caption>
          <thead className="t-kucuk"><tr><th colSpan={2} />{gr.map((g) => <th key={g.g} colSpan={g.L.length + (g.g === "ozluk" ? 1 : g.g === "meslek" ? 1 : 0)} scope="colgroup" className="border-l border-border pt-1 text-center font-medium">{GRUP[g.g]}</th>)}{ik ? <th className="border-l border-border" /> : null}</tr>
            <tr className="border-b border-border"><th scope="col" className="px-3 pb-2 text-left font-normal">Personel</th><th scope="col" className="pb-2 text-left font-normal">Bölüm</th>{gr.map((g) => [...g.L.map((t, i) => <th key={t.id} scope="col" title={t.ad} className={cn("px-0.5 pb-2 text-center text-xs font-normal", i === 0 && "border-l border-border")}>{t.kisa}</th>), g.g === "ozluk" ? <th key="oz" scope="col" className="px-1 pb-2 text-center text-xs font-normal">Dosya</th> : g.g === "meslek" ? <th key="mk" scope="col" className="px-1 pb-2 text-center text-xs font-normal">Makine</th> : null])}{ik ? <th scope="col" className="border-l border-border px-2 pb-2 text-right text-xs font-normal">İzin</th> : null}</tr></thead>
          <tbody>{G.map((x) => { const s = x.id === sec?.id; return <tr key={x.id} className={cn("border-b border-border last:border-b-0", s ? "bg-satir-secili" : "hover:bg-tile")}>
            <th scope="row" className="max-w-[190px] py-1 pr-2 pl-3 text-left font-normal"><Link href={git({ s: String(x.id), b: undefined })} scroll={false} className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-navy"><KisiAdi ad={x.ad} /></Link></th><td className="max-w-[110px] truncate pr-2 text-muted-foreground">{Y.ad(x)}</td>
            {gr.map((g) => [...g.L.map((t, i) => { const b = x.L.find((d) => d.tur.id === t.id)!; return <td key={t.id} className={cn("p-0 text-center", i === 0 && "border-l border-border")}><Link href={git({ s: String(x.id), b: String(t.id) })} scroll={false} className="inline-grid size-9 place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-navy"><GozSimge g={goz(b.durum)} ad={`${x.ad}, ${t.ad}`} secili={s && belge?.tur.id === t.id && !!p.b} /></Link></td>; }), g.g === "ozluk" ? <td key="oz" className={cn("sayi text-center text-xs", x.oz.eksik ? "text-late" : "text-muted-foreground")}>{x.oz.tamam}/{x.oz.toplam}</td> : g.g === "meslek" ? <td key="mk" className="sayi text-center text-[13px]">{x.makine || "–"}</td> : null])}
            {ik ? <td className="sayi border-l border-border pr-3 text-right text-[13px]">{sayiYaz(kalanIzin(x, I))}</td> : null}</tr>; })}</tbody></table></div>
        {!L.length ? <p className="px-5 py-10 text-center t-yan">Uyan personel yok.</p> : null}{L.length > BOY ? <div className="px-3 pb-3"><Sayfalama sayfa={sayfa} toplam={L.length} boy={BOY} git={(n) => git({ sayfa: String(n), s: undefined, b: undefined })} /></div> : null}<GozAciklama /></>}
        sag={sec && belge ? <>
          <header className="flex items-center gap-3 p-4"><BasHarf ad={sec.ad} boy={40} /><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{sec.ad}</b><span className="block truncate t-kucuk">{[sec.gorev, Y.ad(sec)].filter(Boolean).join(", ")}</span></span>{ik ? <Link href={`/ik/personel/${sec.id}`} className={cn(ACIK, "h-9 px-3")}>Kartı Aç</Link> : null}</header>
          <div className="grid h-[230px] place-items-center overflow-hidden bg-cubuk p-3">{url && belge.belge?.yol ? resimMi(belge.belge.yol) ? <img src={url} alt={`${sec.ad}, ${belge.tur.ad}`} className="max-h-full max-w-full rounded-md bg-white shadow-kabarik" /> : <iframe src={`${url}#toolbar=0&navpanes=0`} title={`${sec.ad}, ${belge.tur.ad}`} className="size-full rounded-md bg-white" /> : <p className="max-w-[210px] text-center t-yan">{!belge.tur.dosya ? "Bu belgenin dosyası sisteme yüklenmez, yalnız tarihi yazılır." : belge.belge ? "Tarihi yazılı, dosyası yüklenmemiş." : "Bu belge henüz girilmedi."}</p>}</div>
          <div className="p-4"><div className="mb-1 flex items-center justify-between gap-2"><h2 className="text-[15px] font-semibold">{belge.tur.ad}</h2><BelgeDurumu x={belge} /></div>
            <ul><SatirCizgi sol="Belge Tarihi" sag={<span className="sayi">{ggaayyyy(belge.belge?.alindi) || "–"}</span>} />{belge.tur.sureli ? <SatirCizgi sol="Son Geçerlilik" sag={<span className="sayi">{ggaayyyy(belge.belge?.bitis) || "–"}</span>} /> : null}{montaj ? <SatirCizgi sol="Sıradaki Montaj" alt={`${kisaAd(montaj.siparis?.bayi?.ad ?? "")}, ${tarih(montaj.randevu)}`} sag={<Link href={`/saha?s=${montaj.siparis_id}`} className="sayi text-primary hover:underline">{montaj.siparis?.no}</Link>} /> : null}{E.count ? <SatirCizgi sol="Önceki Belgeler" sag={ik ? <Link href={`/ik/personel/${sec.id}#gecmis`} className="sayi underline">{E.count}</Link> : <span className="sayi">{E.count}</span>} /> : null}</ul>
            <div className="mt-3 grid grid-cols-2 gap-2"><BelgeGir yazi key={`${sec.id}-${belge.tur.id}`} pid={sec.id} kisi={sec.ad} tur={belge.tur} bugun={bugun} alindi={belge.belge ? undefined : bugun} var={!!belge.belge} />
              {belge.belge?.yol ? <><DosyaAc kova="ozluk" yol={belge.belge.yol} className={ACIK}><Expand aria-hidden />Tam Ekran</DosyaAc><DosyaAc kova="ozluk" yol={belge.belge.yol} indir={`${sec.ad} ${belge.tur.ad}${belge.belge.yol.slice(belge.belge.yol.lastIndexOf("."))}`} className={ACIK}><Download aria-hidden />İndir</DosyaAc></> : null}
              {belge.tur.sureli ? <Islem className="px-2" baslik={`${belge.tur.ad} Planla`} aciklama={`${sec.ad} için yenileme işi Bugün listesine düşer.`} islem={egitimPlanla.bind(null, sec.id, belge.tur.ad)} alanlar={[{ k: "son", etiket: "Gün", tip: "date", zorunlu: true, ilk: belge.belge?.bitis && belge.belge.bitis > gunEkle(bugun, 7) ? gunEkle(belge.belge.bitis, -7) : gunEkle(bugun, 7) }, { k: "konu", etiket: "Yer, Eğitici" }, { k: "sorumlu", etiket: "Sorumlu" }]}><CalendarPlus aria-hidden />Planla</Islem> : null}</div></div>
        </> : null} />
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

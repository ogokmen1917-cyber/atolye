// Dokümanlar: liste solda, seçilen dokümanın kendisi sağda. Politika, talimat ve çalışma yöntemini herkes okur; kayıtları yalnız İK ve SEÇ-G görür.
import { ModulIzi } from "@/components/modul-izi";
import Link from "next/link";
import { CircleAlert, Download, Expand, Pencil, Plus, Search, Upload } from "lucide-react";
import { DosyaAc, EysYukle } from "@/components/eys-dugme";
import { OkumaGir } from "@/components/okuma-gir";
import { ACIK, Bolum, Dizi, Ikili, KOYU, ListeBasi, SatirCizgi, Sekmeler, UST, type Kolon } from "@/components/eys";
import { MenuDugme } from "@/components/ik-dugme";
import { Bekleme, Cubuk, Durum } from "@/components/ik";
import { Islem, type Alan } from "@/components/islem";
import { dokumanDosya } from "@/lib/eys-islem";
import { ggaayyyy, type KisaKisi } from "@/lib/ik";
import { dokumanYaz } from "@/lib/ik-islem";
import { kapi } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr, resimMi } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dokümanlar · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; q?: string; s?: string }>;
type Dok = { id: number; kod: string | null; ad: string; tur: string; durum: string; yayin: string | null; oncelik: number | null; aciklama: string | null; yol: string | null; rev: string | null; herkes: boolean };
const DURUM: [string, string][] = [["yururlukte", "Yürürlükte"], ["eksik", "Eksik"], ["hazirlaniyor", "Hazırlanıyor"], ["gereksiz", "Gerek Yok"]], ONCELIK: Record<number, string> = { 1: "Önce", 2: "Sonra", 3: "Bekleyebilir" };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, secg } = await kapi("/ik/dokuman");
  const [D, OK, K] = await Promise.all([hepsi<Dok>((s) => s.from("ik_dokuman").select("id,kod,ad,tur,durum,yayin,oncelik,aciklama,yol,rev,herkes").order("id"), sb), secg ? hepsi<{ dokuman_id: number; personel_id: number }>((s) => s.from("ik_okuma").select("dokuman_id,personel_id").order("dokuman_id").order("personel_id"), sb) : Promise.resolve([]), secg ? sb.rpc("ik_kisiler") : Promise.resolve({ data: [] })]);
  const P = (K.data ?? []) as KisaKisi[], var_ = D.filter((d) => d.durum === "yururlukte"), acik = D.filter((d) => d.durum === "eksik" || d.durum === "hazirlaniyor"), turler = [...new Set(var_.map((d) => d.tur))].map((t) => [t, var_.filter((d) => d.tur === t).length] as const).sort((a, b) => b[1] - a[1]);
  const ana = turler.slice(0, 5).map(([t]) => t), g = p.g === "eksik" && secg ? "eksik" : p.g === "diger" || ana.includes(p.g ?? "") ? p.g! : "tumu", q = (p.q ?? "").trim().toLocaleLowerCase("tr"), okuyan = (id: number) => OK.filter((o) => o.dokuman_id === id && P.some((k) => k.id === o.personel_id)).length;
  const L = (g === "eksik" ? [...acik].sort((a, b) => (a.oncelik ?? 9) - (b.oncelik ?? 9) || a.id - b.id) : var_.filter((d) => g === "tumu" || (g === "diger" ? !ana.includes(d.tur) : d.tur === g))).filter((x) => !q || `${x.kod ?? ""} ${x.ad} ${x.tur}`.toLocaleLowerCase("tr").includes(q));
  const git = (d: Record<string, string | undefined>) => adres("/ik/dokuman", { g: p.g, q: p.q, ...d }), sec = L.find((x) => x.id === +(p.s ?? 0)) ?? D.find((x) => x.id === +(p.s ?? 0)) ?? L[0];
  const url = sec?.yol ? (await sb.storage.from("eys").createSignedUrl(sec.yol, 900)).data?.signedUrl : null, onizle = !!sec?.yol && /\.(pdf|jpe?g|png)$/i.test(sec.yol), okumayan = sec ? P.filter((k) => !OK.some((o) => o.dokuman_id === sec.id && o.personel_id === k.id)) : [];
  const alan = (x?: Dok): Alan[] => [{ k: "ad", etiket: "Doküman", zorunlu: true, ilk: x?.ad }, { k: "kod", etiket: "Kod", ilk: x?.kod ?? "" }, { k: "rev", etiket: "Revizyon", ilk: x?.rev ?? "", ipucu: "ör. 00" }, { k: "tur", etiket: "Tür", zorunlu: true, ilk: x?.tur, ipucu: "ör. Talimat" }, { k: "durum", etiket: "Durum", tip: "select", zorunlu: true, ilk: x?.durum ?? "yururlukte", secenek: DURUM }, { k: "yayin", etiket: "Yayın Tarihi", tip: "date", ilk: x?.yayin ?? (x ? "" : bugunTr()) }, { k: "herkes", etiket: "Kim Görür", tip: "select", zorunlu: true, ilk: x?.herkes ? "evet" : "hayir", secenek: [["hayir", "Yalnız İK ve SEÇ-G"], ["evet", "Bütün AtOlye kullanıcıları"]] }, { k: "oncelik", etiket: "Öncelik (Eksikse)", tip: "select", ilk: String(x?.oncelik ?? 2), secenek: Object.entries(ONCELIK) }, { k: "aciklama", etiket: "Not", ilk: x?.aciklama ?? "" }];
  const kolon: Kolon<Dok>[] = [
    { k: "kod", ad: "Kod", en: "116px", hucre: (x) => <span className="sayi truncate text-xs text-muted-foreground">{x.kod ?? "Kodsuz"}</span> }, { k: "ad", ad: "Doküman", en: "minmax(200px,1.8fr)", hucre: (x) => <span className="font-medium leading-snug">{x.ad}</span> }, { k: "tur", ad: "Tür", en: "minmax(100px,.7fr)", hucre: (x) => <span className="truncate text-muted-foreground">{x.tur}</span> },
    ...(g === "eksik" ? [{ k: "o", ad: "Öncelik", en: "110px", hucre: (x) => (x.durum === "hazirlaniyor" ? <Durum ton="warn">Hazırlanıyor</Durum> : x.oncelik === 1 ? <Durum ton="late">Önce</Durum> : <span className="text-muted-foreground">{ONCELIK[x.oncelik ?? 0]}</span>) } as Kolon<Dok>]
      : [{ k: "y", ad: "Yayın", en: "88px", hucre: (x) => (x.yayin ? <span className="sayi text-sm">{ggaayyyy(x.yayin)}</span> : <span className="t-kucuk">Tarih Yok</span>) }, { k: "f", ad: "Dosya", en: "78px", hucre: (x) => (x.yol ? <Durum ton="done">Var</Durum> : <Durum ton="late">Yok</Durum>) },
        ...(secg ? [{ k: "r", ad: "Okuyan", en: "104px", hucre: (x: Dok) => (x.herkes && P.length ? <span className="flex w-full items-center gap-2"><Cubuk dolu={okuyan(x.id)} toplam={P.length} ton={okuyan(x.id) === P.length ? "done" : "warn"} className="flex-1" /><span className="sayi text-xs text-muted-foreground">{okuyan(x.id)}/{P.length}</span></span> : <span className="text-muted-foreground">–</span>) }] : [])] as Kolon<Dok>[]),
  ];
  return (
    <><MenuDugme yol="/ik/dokuman">{secg ? <Islem gorunum="birincil" className={UST} baslik="Yeni Doküman" aciklama="Kaydettikten sonra sağdaki karttan dosyasını yükle." islem={dokumanYaz.bind(null, null)} alanlar={alan()}><Plus aria-hidden />Yeni Doküman</Islem> : null}</MenuDugme><div className="mb-3"><ModulIzi /><h1 className="t-sayfa">Dokümanlar</h1></div>
      <Ikili secildi={!!p.s} sol={<>
        <ListeBasi sag={<><form role="search" className="relative max-sm:flex-1">{p.g ? <input type="hidden" name="g" value={p.g} /> : null}<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input name="q" defaultValue={p.q} aria-label="Doküman ara" placeholder="Kod ya da Ad" className="h-9 w-full rounded-md border border-input bg-card pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy sm:w-36 md:text-sm" /></form>
          {secg ? <Link href={git({ g: g === "eksik" ? undefined : "eksik", s: undefined })} aria-current={g === "eksik" ? "true" : undefined} className={cn("inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium ring-1 ring-border ring-inset", g === "eksik" ? "bg-navy text-white" : "bg-card hover:bg-tile")}><CircleAlert className="size-4" aria-hidden />Eksikler <span className={cn("sayi", g !== "eksik" && "text-late")}>{acik.length}</span></Link> : null}</>}>
          <Sekmeler ad="Tür" L={[{ href: git({ g: undefined, s: undefined }), ad: "Tümü", secili: g === "tumu", sayi: var_.length }, ...ana.map((t) => ({ href: git({ g: t, s: undefined }), ad: t, secili: g === t })), ...(turler.length > 5 ? [{ href: git({ g: "diger", s: undefined }), ad: "Diğer", secili: g === "diger" }] : [])]} /></ListeBasi>
        <Dizi ad="Dokümanlar" kolon={kolon} satir={L} anahtar={(x) => x.id} secili={sec?.id} href={(x) => ({ yol: git({ s: String(x.id) }), ad: x.ad })} enAz={secg ? 760 : 620} bos={q ? "Aramaya uyan doküman yok." : "Bu bölümde doküman yok."} /></>}
        sag={sec ? <>
          <header className="flex items-start gap-2 p-4"><span className="min-w-0 flex-1"><h2 className="t-bolum">{sec.ad}</h2><span className="sayi text-xs text-muted-foreground">{[sec.kod, sec.rev ? `Rev. ${sec.rev}` : null, sec.yayin ? ggaayyyy(sec.yayin) : null].filter(Boolean).join(", ")}</span></span>{secg ? <Islem gorunum="ikon" className="ring-0" baslik="Dokümanı Düzenle" islem={dokumanYaz.bind(null, sec.id)} alanlar={alan(sec)}><Pencil aria-label="Düzenle" /></Islem> : null}</header>
          {sec.aciklama ? <p className="px-4 pb-3 text-sm">{sec.aciklama}</p> : null}
          {sec.durum === "yururlukte" || sec.yol ? <div className="grid h-[380px] place-items-center bg-cubuk p-3">{url && onizle ? resimMi(sec.yol!) ? <img src={url} alt={sec.ad} className="max-h-full max-w-full rounded-md bg-white" /> : <iframe src={`${url}#toolbar=0&navpanes=0`} title={sec.ad} className="size-full rounded-md bg-white" /> : <p className="max-w-[230px] text-center t-yan">{sec.yol ? "Word ve Excel dosyası burada gösterilmez, indirip aç." : secg ? "Dosyası henüz yüklenmedi. PDF olarak yüklersen burada açılır." : "Dosyası henüz yüklenmedi."}</p>}</div> : null}
          <div className="grid gap-2 p-4">{sec.yol ? <span className="grid grid-cols-2 gap-2"><DosyaAc yol={sec.yol} className={KOYU}><Expand aria-hidden />Tam Ekran</DosyaAc><DosyaAc yol={sec.yol} indir={`${[sec.kod, sec.ad].filter(Boolean).join(" ")}${sec.yol.slice(sec.yol.lastIndexOf("."))}`} className={ACIK}><Download aria-hidden />İndir</DosyaAc></span> : null}{secg ? <EysYukle yer={`dokuman/${sec.id}`} kabul=".pdf,.docx,.xlsx,image/*" kaydet={dokumanDosya.bind(null, sec.id)}><Upload aria-hidden />{sec.yol ? "Yeni Sürümünü Yükle" : "Dosyayı Yükle"}</EysYukle> : null}</div>
          {secg && sec.herkes && P.length ? <Bolum baslik="Okuyanlar" sag={<span className="sayi text-xs text-muted-foreground">{okuyan(sec.id)}/{P.length}</span>}>{okumayan.length ? <><ul className="max-h-40 overflow-y-auto">{okumayan.slice(0, 30).map((k) => <SatirCizgi key={k.id} sol={k.ad} sag={<Durum ton="warn">Okumadı</Durum>} />)}</ul><OkumaGir key={sec.id} id={sec.id} L={okumayan.map((k) => ({ id: k.id, ad: k.ad }))} /></> : <Durum ton="done">Herkes Okudu</Durum>}</Bolum> : null}
        </> : null} />
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

// Depo: hammadde ve sarf malzeme stoğu (giriş, çıkış, sayım) ile üretimi bitmiş, sevk bekleyen ürünler.
import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Boxes, ClipboardCheck, Factory, Package, Plus, Truck, TriangleAlert, Warehouse } from "lucide-react";
import { UrunStok, type DUrun } from "./urun-stok";
import { durumu } from "@/lib/depo";
import type { Urun } from "@/components/urun-sec";
import { Islem } from "@/components/islem";
import { Etiket, SayfaBasi, Sayfalama } from "@/components/parca";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { malzemeEkle, malzemeIslem } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { MIKTAR, sayidan, yaz } from "@/lib/para";
import { baslik, kisaAd } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Depo · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; goster?: string; sira?: string; sayfa?: string }>;
type Malzeme = { malzeme_id: number; kod: string; ad: string; grup: string; birim: string; eldeki: number; min_stok: number | null; kritik: boolean; yolda_veya_talep: number | null };
type Bekleyen = { parca_id: number; siparis_id: number; siparis_no: string; kod: string; ad: string };
type UHareket = { id: number; tip: string; miktar: number; fark: number | null; at: string; urun: { kod: string; ad: string; birim: string } | null; kisi: { ad: string } | null };
type Hareket = { id: number; tip: string; miktar: number; sonra: number | null; aciklama: string | null; at: string; malzeme: { kod: string; ad: string; birim: string } | null; kisi: { ad: string } | null };
type SiparisSatir = { siparis_id: number; no: string; bayi: string; parca: number; kalem: number; ornek: string };
const SAYFA = 20;
const m = (v: number | null | undefined) => yaz(sayidan(v ?? 0, MIKTAR) ?? 0n, MIKTAR);
const HAP = "flex h-10 shrink-0 items-center gap-2 rounded-[10px] px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy";
const TIP: Record<string, string> = { giris: "Giriş", cikis: "Çıkış", sayim: "Sayım" };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const yazar = ["yonetici", "uretim_mudur", "sevkiyat"].includes(ben?.rol ?? "");
  const git = (d: Record<string, string | undefined>) => adres("/depo", { g: p.g, goster: p.goster, sira: p.sira, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const [M, BK] = await Promise.all([
    hepsi<Malzeme>((s) => s.from("malzeme_durum").select("malzeme_id,kod,ad,grup,birim,eldeki,min_stok,kritik,yolda_veya_talep").eq("aktif", true).order("kod"), sb),
    hepsi<Bekleyen>((s) => s.from("depo_bekleyen").select("parca_id,siparis_id,siparis_no,kod,ad").order("siparis_id").order("parca_id"), sb),
  ]);
  const DU = await hepsi<DUrun>((s) => s.from("depo_urun").select("urun_id,kod,ad,katalog,tur,birim,eldeki,ayrilan,uretimde,isler,takip,en_az,kullanim_90").order("kod"), sb);
  const g = ["stok", "urun", "hareket", "malzeme"].includes(p.g ?? "") ? p.g! : "stok";
  const kritik = M.filter((x) => x.kritik).length;
  const DK = DU.map((x) => durumu(x.eldeki - x.ayrilan, x.uretimde, x.en_az));
  const uKritik = DK.filter((d) => d.ad === "Kritik").length + kritik;
  const depoAdet = DU.reduce((t, x) => t + Number(x.eldeki), 0);
  const uretimde = DU.reduce((t, x) => t + Number(x.uretimde), 0);
  const sekmeler: [string, string, number | null, typeof Package][] = [["stok", "Ürün Stoğu", DU.length, Boxes], ["urun", "Sevk Bekleyen", BK.length, Package], ["malzeme", "Malzeme", M.length, Warehouse], ["hareket", "Hareketler", null, ClipboardCheck]];
  const kutu = (Ikon: typeof Package, ad: string, n: number, alt: string, ton?: string, href?: string) => {
    const ic = <><span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", ton ?? "bg-tile text-foreground")}><Ikon className="size-5" aria-hidden /></span><span className="min-w-0"><span className="block t-yan">{ad}</span><span className="sayi block text-[28px] leading-tight font-semibold">{n.toLocaleString("tr-TR")}</span><span className="block truncate t-kucuk">{alt}</span></span></>;
    const k = "flex items-center gap-3 rounded-2xl bg-card p-4 shadow-kabarik-kucuk outline-none focus-visible:ring-2 focus-visible:ring-navy";
    return href ? <Link href={href} className={cn(k, "hover:bg-tile")}>{ic}</Link> : <div className={k}>{ic}</div>;
  };
  const ust = (
    <>
      <SayfaBasi baslik="Depo" alt="Bitmiş ve stok için üretilmiş ürünler, sevk bekleyen parçalar ve malzeme">
        {yazar && g === "malzeme" ? <Islem gorunum="koyu" baslik="Yeni Malzeme Kartı" aciklama="Hammadde ya da sarf malzemesi. Eldeki miktar, kart açıldıktan sonra Giriş ya da Sayım ile yazılır."
          alanlar={[{ k: "kod", etiket: "Kod", zorunlu: true }, { k: "ad", etiket: "Malzeme Adı", zorunlu: true }, { k: "grup", etiket: "Grup", tip: "select", zorunlu: true, ilk: "hammadde", secenek: [["hammadde", "Hammadde"], ["sarf", "Sarf ve Bağlantı"]] },
            { k: "birim", etiket: "Birim", zorunlu: true, ipucu: "ör. adet, kg, m, plaka" }, { k: "min", etiket: "En Az Stok (İsteğe Bağlı)" }]} onay="Kartı Aç" islem={malzemeEkle}><Plus aria-hidden />Yeni Malzeme</Islem> : null}
      </SayfaBasi>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kutu(Boxes, "Depodaki Ürün", depoAdet, `${DU.filter((x) => x.eldeki > 0).length} çeşit`, undefined, "/depo?g=stok")}
        {kutu(TriangleAlert, "Kritik Stok", uKritik, uKritik ? "en az adedin altında" : "takipte sorun yok", uKritik ? "bg-late-soft text-late" : "bg-done-soft text-done", "/depo?g=stok")}
        {kutu(Factory, "Stok İçin Üretimde", uretimde, `${new Set(DU.flatMap((x) => (x.isler ? x.isler.split(", ") : []))).size} stok işi`, "bg-navy-soft text-navy", "/uretim/plan")}
        {kutu(Truck, "Sevk Bekleyen", BK.length, "parça, üretimi bitmiş", undefined, "/depo?g=urun")}
      </div>
      <nav aria-label="Görünüm" className="anahtar mb-4 max-w-full overflow-x-auto">
        {sekmeler.map(([k, ad, n, Ikon]) => (
          <Link key={k} href={adres("/depo", { g: k })} aria-current={g === k ? "true" : undefined} className="anahtar-oge">
            <Ikon className="size-4" aria-hidden />{ad}
            {n !== null ? <span className="sayi text-xs opacity-60">{n}</span> : null}
          </Link>
        ))}
      </nav>
    </>
  );

  if (g === "stok") {
    const sec = await hepsi<Urun>((s) => s.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).in("tur", ["hazir", "uretim"]).order("kod"), sb);
    const tm = M.filter((x) => x.min_stok != null).map((x) => ({ malzeme_id: x.malzeme_id, kod: x.kod, ad: x.ad, birim: x.birim, eldeki: Number(x.eldeki), min_stok: Number(x.min_stok) }));
    const stokIsi = ["yonetici", "uretim_mudur"].includes(ben?.rol ?? "");
    return <>{ust}<UrunStok urunler={DU.map((x) => ({ ...x, eldeki: Number(x.eldeki), ayrilan: Number(x.ayrilan), uretimde: Number(x.uretimde), en_az: x.en_az == null ? null : Number(x.en_az), kullanim_90: Number(x.kullanim_90) }))} malzemeler={tm} secilebilir={sec.map((u) => ({ ...u, katalog: u.katalog ?? "Diğer" }))} yazar={yazar} stokIsi={stokIsi} bugun={new Date().toISOString().slice(0, 10)} /></>;
  }

  if (g === "urun") {
    const S = [...Map.groupBy(BK, (b) => b.siparis_id).values()];
    const bayi = new Map(((S.length ? (await sb.from("satis_liste").select("siparis_id,bayi").in("siparis_id", S.map((x) => x[0].siparis_id))).data : []) ?? []).map((x) => [x.siparis_id as number, x.bayi as string]));
    const L: SiparisSatir[] = S.map((P) => ({ siparis_id: P[0].siparis_id, no: P[0].siparis_no, bayi: bayi.get(P[0].siparis_id) ?? "", parca: P.length, kalem: new Set(P.map((x) => x.kod)).size, ornek: [...new Set(P.map((x) => x.ad))].slice(0, 3).join(", ") })).sort((a, b) => b.parca - a.parca);
    const sut: Sutun<SiparisSatir>[] = [
      { k: "no", ad: "Sip No", en: "104px", tip: "sip", sirala: (x) => x.no, hucre: (x) => x.no },
      { k: "ad", ad: "Sipariş Adı", en: "minmax(200px,1fr)", sirala: (x) => kisaAd(x.bayi), hucre: (x) => <span className="block truncate font-medium">{kisaAd(x.bayi)}</span> },
      { k: "parca", ad: "Bekleyen Parça", en: "140px", tip: "sayi", sirala: (x) => x.parca, hucre: (x) => <span className="font-semibold">{x.parca}</span> },
      { k: "kalem", ad: "Ürün Çeşidi", en: "120px", tip: "sayi", sirala: (x) => x.kalem, hucre: (x) => x.kalem },
      { k: "ornek", ad: "Ürünler", en: "minmax(280px,2fr)", hucre: (x) => <span className="block truncate text-sm text-muted-foreground" title={x.ornek}>{x.ornek}{x.kalem > 3 ? "…" : ""}</span> },
    ];
    return <>{ust}<Tablo ad="Sevk bekleyen ürünler" sutunlar={sut} satirlar={sirali(L, sut, p.sira).slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={940} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} href={(x) => ({ yol: `/sevk`, ad: `Sevkiyat ekranı, ${x.no}` })} bos="Üretimi bitmiş, sevk bekleyen parça yok." /><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  if (g === "hareket") {
    const [HM, HU] = await Promise.all([
      sb.from("malzeme_hareket").select("id,tip,miktar,sonra,aciklama,at,malzeme(kod,ad,birim),kisi(ad)").order("at", { ascending: false }).limit(60),
      sb.from("stok_hareket").select("id,tip,miktar,fark,at,urun(kod,ad,birim),kisi(ad)").order("at", { ascending: false }).limit(60),
    ]);
    const H = [...((HM.data ?? []) as unknown as Hareket[]), ...((HU.data ?? []) as unknown as UHareket[]).map((x) => ({ id: -x.id, tip: x.tip, miktar: x.tip === "sayim" ? x.miktar : Math.abs(Number(x.fark ?? x.miktar)), sonra: null, aciklama: "Ürün stoğu", at: x.at, malzeme: x.urun, kisi: x.kisi }))]
      .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100);
    const sut: Sutun<Hareket>[] = [
      { k: "at", ad: "Tarih", en: "150px", sirala: (x) => x.at, hucre: (x) => <span className="sayi text-sm">{new Date(x.at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</span> },
      { k: "malzeme", ad: "Ürün ya da Malzeme", en: "minmax(220px,1.4fr)", hucre: (x) => <span className="block truncate"><span className="sayi mr-2 text-sm font-medium">{x.malzeme?.kod}</span>{x.malzeme?.ad}</span> },
      { k: "tip", ad: "İşlem", en: "100px", sirala: (x) => x.tip, hucre: (x) => <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium", x.tip === "giris" ? "bg-done-soft text-done" : x.tip === "cikis" ? "bg-warn-soft text-warn" : "bg-navy-soft text-foreground")}>{TIP[x.tip] ?? x.tip}</span> },
      { k: "miktar", ad: "Miktar", en: "120px", tip: "sayi", sirala: (x) => Number(x.miktar), hucre: (x) => <>{m(x.miktar)} <span className="font-sans text-sm text-muted-foreground">{x.malzeme?.birim}</span></> },
      { k: "sonra", ad: "Sonra Eldeki", en: "120px", tip: "sayi", hucre: (x) => (x.sonra == null ? "—" : m(x.sonra)) },
      { k: "kisi", ad: "Kişi", en: "minmax(120px,1fr)", sirala: (x) => x.kisi?.ad, hucre: (x) => <span className="block truncate text-sm">{baslik(x.kisi?.ad ?? null) || "—"}</span> },
      { k: "aciklama", ad: "Açıklama", en: "minmax(140px,1fr)", hucre: (x) => <span className="block truncate text-sm text-muted-foreground">{x.aciklama ?? ""}</span> },
    ];
    return <>{ust}<Tablo ad="Son hareketler" sutunlar={sut} satirlar={sirali(H, sut, p.sira).slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={1040} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} bos="Henüz depo hareketi yok." /><Sayfalama sayfa={sayfa} toplam={H.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  const L = M.filter((x) => p.goster !== "kritik" || x.kritik).sort((a, b) => Number(b.kritik) - Number(a.kritik) || a.kod.localeCompare(b.kod, "tr"));
  const islem = (x: Malzeme, tip: "giris" | "cikis" | "sayim", Ikon: typeof Package, ad: string, aciklama: string) => (
    <Islem gorunum="ikincil" className="size-9 rounded-xl px-0 shadow-none" baslik={`${ad} · ${x.kod}`} aciklama={`${x.ad}. Eldeki ${m(x.eldeki)} ${x.birim}. ${aciklama}`}
      alanlar={[{ k: "miktar", etiket: tip === "sayim" ? `Sayılan Miktar (${x.birim})` : `Miktar (${x.birim})`, zorunlu: true }, { k: "aciklama", etiket: "Açıklama" }]} onay="Kaydet" islem={malzemeIslem.bind(null, x.malzeme_id, tip)}><Ikon aria-hidden /><span className="sr-only">{x.kod} {ad.toLocaleLowerCase("tr")}</span></Islem>
  );
  const sut: Sutun<Malzeme>[] = [
    { k: "kod", ad: "Kod", en: "110px", sirala: (x) => x.kod, hucre: (x) => <span className="sayi text-sm font-semibold">{x.kod}</span> },
    { k: "ad", ad: "Malzeme", en: "minmax(220px,1.5fr)", sirala: (x) => x.ad, hucre: (x) => <span className="block truncate font-medium">{x.ad}</span> },
    { k: "grup", ad: "Grup", en: "130px", sirala: (x) => x.grup, hucre: (x) => <span className="text-sm">{x.grup === "sarf" ? "Sarf ve Bağlantı" : "Hammadde"}</span> },
    { k: "eldeki", ad: "Eldeki", en: "130px", tip: "sayi", sirala: (x) => Number(x.eldeki), hucre: (x) => <span className={cn("text-base", x.kritik && "text-late")}>{m(x.eldeki)} <span className="font-sans text-sm text-muted-foreground">{x.birim}</span></span> },
    { k: "min", ad: "En Az Stok", en: "120px", tip: "sayi", sirala: (x) => (x.min_stok == null ? null : Number(x.min_stok)), hucre: (x) => (x.min_stok == null ? <span className="text-muted-foreground">—</span> : m(x.min_stok)) },
    { k: "yolda", ad: "Yolda ya da Talepte", en: "150px", tip: "sayi", hucre: (x) => (Number(x.yolda_veya_talep ?? 0) > 0 ? m(x.yolda_veya_talep) : <span className="text-muted-foreground">—</span>) },
    { k: "durum", ad: "Durum", en: "164px", sirala: (x) => (x.kritik ? 0 : 1), hucre: (x) => x.kritik ? <Etiket ton="kirmizi" ikon={TriangleAlert}>En Azın Altında</Etiket> : <Etiket ton="yesil">Yeterli</Etiket> },
    { k: "islem", ad: "", en: "132px", hucre: (x) => yazar ? <span className="flex justify-end gap-1.5">{islem(x, "giris", ArrowDownToLine, "Giriş", "Gelen miktar eldekine eklenir.")}{islem(x, "cikis", ArrowUpFromLine, "Çıkış", "Üretime verilen miktar eldekinden düşer.")}{islem(x, "sayim", ClipboardCheck, "Sayım", "Yazdığın miktar eldeki miktarın yerine geçer; fark kayda düşer.")}</span> : null },
  ];
  return (
    <>
      {ust}
      {kritik ? <div className="mb-3"><Link href={git({ goster: p.goster === "kritik" ? undefined : "kritik" })} aria-pressed={p.goster === "kritik"} className={cn("inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", p.goster === "kritik" ? "bg-late-soft text-late" : "bg-yuz text-muted-foreground shadow-gomuk")}><TriangleAlert className="size-4" aria-hidden />Yalnız En Azın Altındakiler <span className="sayi">{kritik}</span></Link></div> : null}
      {M.length ? <><Tablo ad="Malzemeler" sutunlar={sut} satirlar={sirali(L, sut, p.sira).slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.malzeme_id} enAz={1140} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} bos="Bu süzgece uyan malzeme yok." /><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>
        : <div className="rounded-2xl bg-yuz px-6 py-14 text-center shadow-kabarik"><p className="t-bolum">Malzeme kartı yok</p><p className="mx-auto mt-1 max-w-md t-yan">{yazar ? "Yeni Malzeme ile ilk kartı aç. Sonra giriş, çıkış ve sayım buradan yapılır." : "Malzeme kartlarını üretim müdürü, sevkiyat ya da yönetici açar."}</p></div>}
    </>
  );
}

export default function Depo({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

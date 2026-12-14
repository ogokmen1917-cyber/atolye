// Depo: hammadde ve sarf malzeme stoğu (giriş, çıkış, sayım) ile üretimi bitmiş, sevk bekleyen ürünler.
import { Suspense } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, Package, Plus, TriangleAlert, Warehouse } from "lucide-react";
import { Islem } from "@/components/islem";
import { SayfaBasi, Sayfalama } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { malzemeEkle, malzemeIslem } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { MIKTAR, sayidan, yaz } from "@/lib/para";
import { baslik, kisaAd } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Depo · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; goster?: string; sayfa?: string }>;
type Malzeme = { malzeme_id: number; kod: string; ad: string; grup: string; birim: string; eldeki: number; min_stok: number | null; kritik: boolean; yolda_veya_talep: number | null };
type Bekleyen = { parca_id: number; siparis_id: number; siparis_no: string; kod: string; ad: string };
type Hareket = { id: number; tip: string; miktar: number; sonra: number | null; aciklama: string | null; at: string; malzeme: { kod: string; ad: string; birim: string } | null; kisi: { ad: string } | null };
type SiparisSatir = { siparis_id: number; no: string; bayi: string; parca: number; kalem: number; ornek: string };
const SAYFA = 20;
const m = (v: number | null | undefined) => yaz(sayidan(v ?? 0, MIKTAR) ?? 0n, MIKTAR);
const HAP = "flex h-10 shrink-0 items-center gap-2 rounded-[20px] px-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy";
const TIP: Record<string, string> = { giris: "Giriş", cikis: "Çıkış", sayim: "Sayım" };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const yazar = ["yonetici", "uretim_mudur", "sevkiyat"].includes(ben?.rol ?? "");
  const git = (d: Record<string, string | undefined>) => adres("/depo", { g: p.g, goster: p.goster, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const [M, BK] = await Promise.all([
    hepsi<Malzeme>((s) => s.from("malzeme_durum").select("malzeme_id,kod,ad,grup,birim,eldeki,min_stok,kritik,yolda_veya_talep").eq("aktif", true).order("kod"), sb),
    hepsi<Bekleyen>((s) => s.from("depo_bekleyen").select("parca_id,siparis_id,siparis_no,kod,ad").order("siparis_id").order("parca_id"), sb),
  ]);
  // Sekme seçilmediyse dolu olan açılır: malzeme kartı yoksa sevk bekleyen ürünler.
  const g = p.g === "urun" || p.g === "hareket" || p.g === "malzeme" ? p.g : !M.length && BK.length ? "urun" : "malzeme";
  const kritik = M.filter((x) => x.kritik).length;
  const sekmeler: [string, string, number | null, typeof Package][] = [["malzeme", "Malzeme", M.length, Warehouse], ["urun", "Sevk Bekleyen Ürün", BK.length, Package], ["hareket", "Son Hareketler", null, ClipboardCheck]];
  const ust = (
    <>
      <SayfaBasi baslik="Depo" alt={<><span className="sayi">{M.length}</span> malzeme{kritik ? <span className="text-late"> · <span className="sayi">{kritik}</span> malzeme en az stoğun altında</span> : null} · <span className="sayi">{BK.length}</span> parça sevk bekliyor</>}>
        {yazar && g === "malzeme" ? <Islem gorunum="koyu" baslik="Yeni Malzeme Kartı" aciklama="Hammadde ya da sarf malzemesi. Eldeki miktar, kart açıldıktan sonra Giriş ya da Sayım ile yazılır."
          alanlar={[{ k: "kod", etiket: "Kod", zorunlu: true }, { k: "ad", etiket: "Malzeme Adı", zorunlu: true }, { k: "grup", etiket: "Grup", tip: "select", zorunlu: true, ilk: "hammadde", secenek: [["hammadde", "Hammadde"], ["sarf", "Sarf ve Bağlantı"]] },
            { k: "birim", etiket: "Birim", zorunlu: true, ipucu: "ör. adet, kg, m, plaka" }, { k: "min", etiket: "En Az Stok (İsteğe Bağlı)" }]} onay="Kartı Aç" islem={malzemeEkle}><Plus aria-hidden />Yeni Malzeme</Islem> : null}
      </SayfaBasi>
      <nav aria-label="Görünüm" className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {sekmeler.map(([k, ad, n, Ikon]) => (
          <Link key={k} href={adres("/depo", { g: k })} aria-current={g === k ? "true" : undefined} className={cn(HAP, n !== null && "pr-1.5", g === k ? "bg-navy text-white shadow-kabarik-kucuk" : "bg-yuz shadow-kabarik-kucuk hover:bg-navy-soft")}>
            <Ikon className={cn("size-4", g === k ? "text-white" : "text-navy")} aria-hidden />{ad}
            {n !== null ? <span className={cn("sayi grid h-7 min-w-7 place-items-center rounded-full px-1.5", g === k ? "bg-white/20" : "bg-navy-soft text-[#2A2A26]")}>{n}</span> : null}
          </Link>
        ))}
      </nav>
    </>
  );

  if (g === "urun") {
    const S = [...Map.groupBy(BK, (b) => b.siparis_id).values()];
    const bayi = new Map(((S.length ? (await sb.from("satis_liste").select("siparis_id,bayi").in("siparis_id", S.map((x) => x[0].siparis_id))).data : []) ?? []).map((x) => [x.siparis_id as number, x.bayi as string]));
    const L: SiparisSatir[] = S.map((P) => ({ siparis_id: P[0].siparis_id, no: P[0].siparis_no, bayi: bayi.get(P[0].siparis_id) ?? "", parca: P.length, kalem: new Set(P.map((x) => x.kod)).size, ornek: [...new Set(P.map((x) => x.ad))].slice(0, 3).join(", ") })).sort((a, b) => b.parca - a.parca);
    const sut: Sutun<SiparisSatir>[] = [
      { k: "no", ad: "Sip No", en: "104px", tip: "sip", hucre: (x) => x.no },
      { k: "ad", ad: "Sipariş Adı", en: "minmax(200px,1fr)", hucre: (x) => <span className="block truncate font-medium">{kisaAd(x.bayi)}</span> },
      { k: "parca", ad: "Bekleyen Parça", en: "130px", tip: "sayi", hucre: (x) => <span className="font-semibold">{x.parca}</span> },
      { k: "kalem", ad: "Ürün Çeşidi", en: "110px", tip: "sayi", hucre: (x) => x.kalem },
      { k: "ornek", ad: "Ürünler", en: "minmax(280px,2fr)", hucre: (x) => <span className="block truncate text-sm text-muted-foreground" title={x.ornek}>{x.ornek}{x.kalem > 3 ? "…" : ""}</span> },
    ];
    return <>{ust}<Tablo ad="Sevk bekleyen ürünler" sutunlar={sut} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={920} href={(x) => ({ yol: `/sevk`, ad: `Sevkiyat ekranı, ${x.no}` })} bos="Üretimi bitmiş, sevk bekleyen parça yok." /><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  if (g === "hareket") {
    const H = ((await sb.from("malzeme_hareket").select("id,tip,miktar,sonra,aciklama,at,malzeme(kod,ad,birim),kisi(ad)").order("at", { ascending: false }).limit(60)).data ?? []) as unknown as Hareket[];
    const sut: Sutun<Hareket>[] = [
      { k: "at", ad: "Tarih", en: "150px", hucre: (x) => <span className="sayi text-sm">{new Date(x.at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</span> },
      { k: "malzeme", ad: "Malzeme", en: "minmax(220px,1.4fr)", hucre: (x) => <span className="block truncate"><span className="sayi mr-2 text-sm font-medium">{x.malzeme?.kod}</span>{x.malzeme?.ad}</span> },
      { k: "tip", ad: "İşlem", en: "90px", hucre: (x) => <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium", x.tip === "giris" ? "bg-done-soft text-[#14633A]" : x.tip === "cikis" ? "bg-[#FFE9E0] text-[#B93A0C]" : "bg-navy-soft text-[#2A2A26]")}>{TIP[x.tip] ?? x.tip}</span> },
      { k: "miktar", ad: "Miktar", en: "120px", tip: "sayi", hucre: (x) => <>{m(x.miktar)} <span className="font-sans text-sm text-muted-foreground">{x.malzeme?.birim}</span></> },
      { k: "sonra", ad: "Sonra Eldeki", en: "120px", tip: "sayi", hucre: (x) => (x.sonra == null ? "—" : m(x.sonra)) },
      { k: "kisi", ad: "Kişi", en: "minmax(120px,1fr)", hucre: (x) => <span className="block truncate text-sm">{baslik(x.kisi?.ad ?? null) || "—"}</span> },
      { k: "aciklama", ad: "Açıklama", en: "minmax(140px,1fr)", hucre: (x) => <span className="block truncate text-sm text-muted-foreground">{x.aciklama ?? ""}</span> },
    ];
    return <>{ust}<Tablo ad="Son hareketler" sutunlar={sut} satirlar={H.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={1040} bos="Henüz malzeme hareketi yok." /><Sayfalama sayfa={sayfa} toplam={H.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  const L = M.filter((x) => p.goster !== "kritik" || x.kritik).sort((a, b) => Number(b.kritik) - Number(a.kritik) || a.kod.localeCompare(b.kod, "tr"));
  const islem = (x: Malzeme, tip: "giris" | "cikis" | "sayim", Ikon: typeof Package, ad: string, aciklama: string) => (
    <Islem gorunum="ikincil" className="size-9 rounded-xl px-0 shadow-none" baslik={`${ad} · ${x.kod}`} aciklama={`${x.ad}. Eldeki ${m(x.eldeki)} ${x.birim}. ${aciklama}`}
      alanlar={[{ k: "miktar", etiket: tip === "sayim" ? `Sayılan Miktar (${x.birim})` : `Miktar (${x.birim})`, zorunlu: true }, { k: "aciklama", etiket: "Açıklama" }]} onay="Kaydet" islem={malzemeIslem.bind(null, x.malzeme_id, tip)}><Ikon aria-hidden /><span className="sr-only">{x.kod} {ad.toLocaleLowerCase("tr")}</span></Islem>
  );
  const sut: Sutun<Malzeme>[] = [
    { k: "kod", ad: "Kod", en: "110px", hucre: (x) => <span className="sayi text-sm font-semibold">{x.kod}</span> },
    { k: "ad", ad: "Malzeme", en: "minmax(220px,1.5fr)", hucre: (x) => <span className="block truncate font-medium">{x.ad}</span> },
    { k: "grup", ad: "Grup", en: "130px", hucre: (x) => <span className="text-sm">{x.grup === "sarf" ? "Sarf ve Bağlantı" : "Hammadde"}</span> },
    { k: "eldeki", ad: "Eldeki", en: "130px", tip: "sayi", hucre: (x) => <span className={cn("text-base", x.kritik && "text-late")}>{m(x.eldeki)} <span className="font-sans text-sm text-muted-foreground">{x.birim}</span></span> },
    { k: "min", ad: "En Az Stok", en: "110px", tip: "sayi", hucre: (x) => (x.min_stok == null ? <span className="text-muted-foreground">—</span> : m(x.min_stok)) },
    { k: "yolda", ad: "Yolda ya da Talepte", en: "150px", tip: "sayi", hucre: (x) => (Number(x.yolda_veya_talep ?? 0) > 0 ? m(x.yolda_veya_talep) : <span className="text-muted-foreground">—</span>) },
    { k: "durum", ad: "Durum", en: "164px", hucre: (x) => x.kritik ? <span className="inline-flex h-7 items-center gap-1 rounded-[14px] bg-late-soft px-2.5 text-sm font-medium whitespace-nowrap text-late"><TriangleAlert className="size-3.5" aria-hidden />En Azın Altında</span> : <span className="inline-flex h-7 items-center rounded-[14px] bg-done-soft px-2.5 text-sm font-medium text-[#14633A]">Yeterli</span> },
    { k: "islem", ad: "", en: "132px", hucre: (x) => yazar ? <span className="flex justify-end gap-1.5">{islem(x, "giris", ArrowDownToLine, "Giriş", "Gelen miktar eldekine eklenir.")}{islem(x, "cikis", ArrowUpFromLine, "Çıkış", "Üretime verilen miktar eldekinden düşer.")}{islem(x, "sayim", ClipboardCheck, "Sayım", "Yazdığın miktar eldeki miktarın yerine geçer; fark kayda düşer.")}</span> : null },
  ];
  return (
    <>
      {ust}
      {kritik ? <div className="mb-3"><Link href={git({ goster: p.goster === "kritik" ? undefined : "kritik" })} aria-pressed={p.goster === "kritik"} className={cn("inline-flex h-9 items-center gap-1.5 rounded-[18px] px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", p.goster === "kritik" ? "bg-late-soft text-late" : "bg-yuz text-muted-foreground shadow-gomuk")}><TriangleAlert className="size-4" aria-hidden />Yalnız En Azın Altındakiler <span className="sayi">{kritik}</span></Link></div> : null}
      {M.length ? <><Tablo ad="Malzemeler" sutunlar={sut} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.malzeme_id} enAz={1120} bos="Bu süzgece uyan malzeme yok." /><Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>
        : <div className="rounded-2xl bg-yuz px-6 py-14 text-center shadow-kabarik"><p className="t-bolum">Malzeme kartı yok</p><p className="mx-auto mt-1 max-w-md t-yan">{yazar ? "Yeni Malzeme ile ilk kartı aç. Sonra giriş, çıkış ve sayım buradan yapılır." : "Malzeme kartlarını üretim müdürü, sevkiyat ya da yönetici açar."}</p></div>}
    </>
  );
}

export default function Depo({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

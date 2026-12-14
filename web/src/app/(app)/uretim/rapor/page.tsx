// Üretim Raporu: ustalarla toplantıda bakılan tek sayfa. Geciken, bu hafta termini olan, yeni gelen ve devam eden işler;
// altında bölümlerin bu hafta ve geçen hafta bitirdiği adımlar. Yazdırılabilir.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft, Printer } from "lucide-react";
import { KatIkon } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Üretim Raporu · AtOlye 2.0" };
type Satir = Is & { ic: string | null; onay: string | null; yer: string };
type BSatir = { id: number; kod: string; ad: string; bu: number; gecen: number; acik: number; siparis: number };
const gunEkle = (d: string, n: number) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);

async function Icerik() {
  const sb = await sunucuSb();
  const bugun = bugunTr();
  const pzt = gunEkle(bugun, -((new Date(bugun + "T00:00:00Z").getUTCDay() + 6) % 7)), oncekiPzt = gunEkle(pzt, -7), pazar = gunEkle(pzt, 6);
  const [tum, acik, ic, SP, B, Y, A] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; bolum_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    hepsi<{ id: number; onay_at: string | null }>((s) => s.from("siparis").select("id,onay_at").eq("durum", "onayli").order("id"), sb),
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_yuk").select("bolum_id,acik_adim"),
    hepsi<{ bolum_id: number; bitis_at: string }>((s) => s.from("adim").select("bolum_id,bitis_at").eq("durum", "bitti").gte("bitis_at", oncekiPzt + "T00:00:00+03:00").order("id"), sb),
  ]);
  const icT = new Map(ic.map((t) => [t.siparis_id, t.ic_termin])), onay = new Map(SP.map((s) => [s.id, s.onay_at?.slice(0, 10) ?? null]));
  const L: Satir[] = tum.map((x) => {
    const C = acik.filter((a) => a.siparis_id === x.siparis_id).sort((a, b) => b.adim - a.adim);
    return { ...x, ic: icT.get(x.siparis_id) ?? null, onay: onay.get(x.siparis_id) ?? null, yer: C.map((c) => `${baslik(c.ad)} ${c.adim}`).join(" · ") };
  }).sort((a, b) => (a.ic ?? "9999").localeCompare(b.ic ?? "9999"));
  const geciken = L.filter((x) => x.ic && x.ic < bugun), hafta = L.filter((x) => x.ic && x.ic >= bugun && x.ic <= pazar);
  const yeni = L.filter((x) => x.onay && x.onay >= gunEkle(bugun, -7)), kalan = L.filter((x) => !geciken.includes(x) && !hafta.includes(x));
  const gun = (t: string) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const acikAdim = new Map(((Y.data ?? []) as { bolum_id: number; acik_adim: number }[]).map((y) => [y.bolum_id, Number(y.acik_adim)]));
  const BL: BSatir[] = ((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => {
    const D = A.filter((a) => a.bolum_id === b.id && a.bitis_at).map((a) => gun(a.bitis_at));
    return { ...b, bu: D.filter((d) => d >= pzt).length, gecen: D.filter((d) => d >= oncekiPzt && d < pzt).length, acik: acikAdim.get(b.id) ?? 0, siparis: new Set(acik.filter((a) => a.bolum_id === b.id).map((a) => a.siparis_id)).size };
  });
  const t = (k: "bu" | "gecen" | "acik") => BL.reduce((a, x) => a + x[k], 0);

  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "24px", hucre: (x) => <KatIkon kat={x.kategori} kucuk /> },
    { k: "ad", ad: "Sipariş", en: "minmax(200px,1.1fr)", hucre: (x) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></> },
    { k: "ic", ad: "İç Termin", en: "132px", hucre: (x) => { const g = kalanGun(x.ic, bugun); return x.ic ? <span className={cn("text-sm whitespace-nowrap", g !== null && g < 0 && "text-late")}><span className="sayi font-medium">{tarih(x.ic)}</span> {g === null ? "" : g < 0 ? `· ${-g} gün gecikti` : g === 0 ? "· bugün" : `· ${g} gün`}</span> : <span className="t-yan">yok</span>; } },
    { k: "hazir", ad: "Hazır Parça", en: "104px", tip: "sayi", hucre: (x) => <>{x.parca_hazir ?? 0} / {x.parca_toplam ?? 0}</> },
    { k: "yer", ad: "Bekleyen Bölümler ve Adım Sayısı", en: "minmax(260px,2fr)", hucre: (x) => <span className="block text-sm leading-snug">{x.yer || <span className="text-muted-foreground">Yapılabilir adım yok</span>}</span> },
  ];
  const bSutun: Sutun<BSatir>[] = [
    { k: "kod", ad: "", en: "40px", hucre: (x) => <span className="sayi grid h-7 min-w-9 place-items-center rounded-lg bg-navy-soft text-xs font-medium text-[#2A2A26]">{x.kod}</span> },
    { k: "ad", ad: "Bölüm", en: "minmax(180px,1fr)", ayak: "Toplam", hucre: (x) => <span className="block truncate font-medium">{baslik(x.ad)}</span> },
    { k: "sip", ad: "Bekleyen Sipariş", en: "140px", tip: "sayi", hucre: (x) => x.siparis },
    { k: "acik", ad: "Açık Adım", en: "110px", tip: "sayi", ayak: t("acik"), hucre: (x) => x.acik },
    { k: "bu", ad: "Bu Hafta Biten", en: "130px", tip: "sayi", ayak: t("bu"), hucre: (x) => <span className="font-semibold">{x.bu}</span> },
    { k: "gecen", ad: "Geçen Hafta", en: "120px", tip: "sayi", ayak: t("gecen"), hucre: (x) => x.gecen },
  ];
  const BOLUM: [string, string, Satir[], string][] = [
    ["İç Termini Geçenler", "En eski en üstte", geciken, "Geciken sipariş yok."],
    ["Bu Hafta Termini Olanlar", bugun === pazar ? `bugün, ${tarih(bugun)}` : `${tarih(bugun)} – ${tarih(pazar)}`, hafta, "Bu hafta termini olan sipariş yok."],
    ["Son 7 Günde Gelenler", "Müşteri onayı yeni kaydedilenler", yeni, "Son 7 günde yeni sipariş gelmedi."],
    ["Devam Edenler", "İç termini gelecek haftadan sonra olanlar", kalan, "Başka sipariş yok."],
  ];

  return (
    <>
      <Link href="/uretim" className="inline-flex items-center gap-1 t-yan hover:text-foreground print:hidden"><ChevronLeft className="size-4" aria-hidden /> Üretim</Link>
      <header className="mt-1 mb-4 flex flex-wrap items-end gap-3">
        <div><h1 className="t-sayfa">Üretim Raporu</h1><p className="t-yan"><span className="sayi">{tarih(bugun, true)}</span> · <span className="sayi">{L.length}</span> sipariş üretimde · <span className="sayi">{geciken.length}</span> gecikti · <span className="sayi">{t("bu")}</span> adım bu hafta bitti</p></div>
        <span className="ml-auto flex items-center gap-2 rounded-2xl bg-yuz px-3 py-2 text-sm shadow-kabarik-kucuk print:hidden"><Printer className="size-4" aria-hidden />Yazdırmak için Ctrl P</span>
      </header>
      {BOLUM.map(([ad, alt, S, bos]) => (
        <section key={ad} aria-label={ad} className="mb-5 break-inside-avoid">
          <h2 className="mb-2 flex items-baseline gap-2 t-bolum">{ad} <span className="sayi text-base text-muted-foreground">{S.length}</span><span className="t-yan">{alt}</span></h2>
          <Tablo ad={ad} sutunlar={sutunlar} satirlar={S} anahtar={(x) => x.siparis_id} enAz={900} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${x.no} iş kartı` })} bos={bos} />
        </section>
      ))}
      <section aria-label="Bölümler" className="break-inside-avoid">
        <h2 className="mb-2 flex items-baseline gap-2 t-bolum">Bölümler <span className="t-yan">Ürün süreleri girilmediği için saat değil adım sayılır</span></h2>
        <Tablo ad="Bölümler" sutunlar={bSutun} satirlar={BL} anahtar={(x) => x.id} enAz={760} href={(x) => ({ yol: `/uretim/bolum/${x.id}`, ad: `${baslik(x.ad)} usta ekranı` })} bos="Tanımlı bölüm yok." />
      </section>
    </>
  );
}

export default function Rapor() {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik /></Suspense>;
}

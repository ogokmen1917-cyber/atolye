// Montaj: montajlı işlerin ekip ataması, sahaya çıkış ve kapanış. Ekiplere Göre görünümü her ekibin arkasındaki iş listesini gösterir.
import { Suspense } from "react";
import Link from "next/link";
import { Camera, CheckCheck, Receipt, Truck, UserPlus, Users } from "lucide-react";
import { Islem, type Alan } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { montajEkipAta, montajKapat, montajMasraf, montajSahaya } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Montaj · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; sayfa?: string }>;
type MIs = { id: number; siparis_id: number; ekip_id: number | null; randevu: string | null; sahada_bas: string | null; arac: string | null; durum: string };
type Satir = Is & { m: MIs | null; ekip: string | null; foto: number };
const SAYFA = 20;
const HAP = "flex h-10 shrink-0 items-center gap-2 rounded-[20px] pr-1.5 pl-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy";
const MASRAF: [string, string][] = ["Yakıt", "Konaklama", "Yemek", "Malzeme", "Diğer"].map((x) => [x, x]);

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [tum, M, E, F] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "montaj"]).eq("teslim", "montajli").order("siparis_id"), sb),
    hepsi<MIs>((s) => s.from("montaj_isi").select("id,siparis_id,ekip_id,randevu,sahada_bas,arac,durum").order("siparis_id"), sb),
    sb.from("ekip").select("id,ad,il").order("ad"),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("dosya").select("id,siparis_id").eq("tip", "montaj_foto").order("id"), sb),
  ]);
  const ekipler = (E.data ?? []) as { id: number; ad: string; il: string | null }[];
  const ekipAd = new Map(ekipler.map((e) => [e.id, e.ad])), mi = new Map(M.map((m) => [m.siparis_id, m]));
  const foto = new Map<number, number>(); for (const f of F) foto.set(f.siparis_id, (foto.get(f.siparis_id) ?? 0) + 1);
  const bugun = bugunTr();
  const planlar = ben?.rol === "montaj" || ben?.rol === "yonetici", kapatir = planlar || ben?.rol === "saha";
  const L: Satir[] = tum.map((x) => { const m = mi.get(x.siparis_id) ?? null; return { ...x, m, ekip: m?.ekip_id ? ekipAd.get(m.ekip_id) ?? null : null, foto: foto.get(x.siparis_id) ?? 0 }; });
  const sira = (a: Satir, b: Satir) => (a.m?.randevu ?? a.termin ?? "9999").localeCompare(b.m?.randevu ?? b.termin ?? "9999");
  const ekipsiz = L.filter((x) => !x.ekip).sort((a, b) => (a.asama === "uretim" ? 1 : 0) - (b.asama === "uretim" ? 1 : 0) || sira(a, b));
  const planli = L.filter((x) => x.ekip && !x.m?.sahada_bas).sort(sira), sahada = L.filter((x) => x.ekip && x.m?.sahada_bas).sort(sira);
  const g = ["planli", "sahada", "ekip"].includes(p.g ?? "") ? p.g! : "ekipsiz";
  const git = (d: Record<string, string | undefined>) => adres("/montaj", { g: p.g, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const ekipAlan = (x: Satir): Alan[] => [
    { k: "ekip", etiket: "Ekip", tip: "select", zorunlu: true, ilk: x.m?.ekip_id ? String(x.m.ekip_id) : "", secenek: ekipler.map((e) => [String(e.id), baslik(e.ad) + (e.il ? ` · ${baslik(e.il)}` : "")]) },
    { k: "randevu", etiket: "Randevu Günü", tip: "date", ilk: x.m?.randevu ?? "" }, { k: "arac", etiket: "Araç (İsteğe Bağlı)", ilk: x.m?.arac ?? "" },
  ];
  const DURUM: Record<string, [string, string]> = { uretim: ["Üretimde", "bg-yuz text-muted-foreground shadow-gomuk"], sevk: ["Sevk Bekliyor", "bg-[#FFE9E0] text-[#B93A0C]"], montaj: ["Sahaya Hazır", "bg-done-soft text-[#14633A]"] };
  const islemler = (x: Satir) => (
    <span className="relative z-10 flex justify-end gap-1.5">
      {planlar && x.m ? <Islem gorunum={x.ekip ? "ikincil" : "koyu"} className={cn("h-9", x.ekip ? "size-9 rounded-xl px-0 shadow-none" : "px-3.5")} baslik="Montaj Ekibi" aciklama={`${x.no} · ${kisaAd(x.bayi)} için ekip ve randevu günü.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.siparis_id)}><UserPlus aria-hidden />{x.ekip ? <span className="sr-only">{x.no} ekibini değiştir</span> : "Ekip Ata"}</Islem> : null}
      <Link href={`/siparis/${x.siparis_id}#foto`} title="Fotoğraf ve tutanak" aria-label={`${x.no} fotoğraf ve tutanak`} className="grid size-9 place-items-center rounded-xl bg-navy-soft text-navy outline-none hover:bg-navy-soft/70 focus-visible:ring-2 focus-visible:ring-navy"><Camera className="size-[18px]" aria-hidden /></Link>
      {planlar && x.m && x.ekip ? <Islem gorunum="ikincil" className="size-9 rounded-xl px-0 shadow-none" baslik="Montaj Masrafı" aciklama={`${x.no} · işe bağlı masraf. Yalnız yönetici ve montaj sorumlusu görür.`}
        alanlar={[{ k: "tur", etiket: "Masraf Türü", tip: "select", zorunlu: true, secenek: MASRAF }, { k: "tutar", etiket: "Tutar (TL)", zorunlu: true }, { k: "tarih", etiket: "Tarih", tip: "date", ilk: bugun }, { k: "aciklama", etiket: "Açıklama" }]} islem={montajMasraf.bind(null, x.m.id)}><Receipt aria-hidden /><span className="sr-only">{x.no} masraf ekle</span></Islem> : null}
      {kapatir && x.ekip && x.asama === "montaj" && !x.m?.sahada_bas ? <Islem gorunum="koyu" className="h-9 px-3.5" baslik="Sahaya Çıkar" aciklama={`${x.no} · ${baslik(x.ekip)} montaja başlıyor olarak işaretlenir.`} alanlar={[{ k: "gun", etiket: "Sahaya Çıkış Günü", tip: "date", ilk: bugun }]} onay="Sahaya Çıkar" islem={montajSahaya.bind(null, x.siparis_id)}><Truck aria-hidden />Sahaya Çıkar</Islem> : null}
      {kapatir && x.asama === "montaj" && x.m?.sahada_bas ? <Islem gorunum="yesil" className="h-9 px-3.5" baslik="Montajı Bitir" aciklama={`${x.no} teslim edildi olarak kapanır ve hakedişe düşer. Teslim tutanağı kapanışı engellemez; fotoğraf düğmesinden yüklenir.`} alanlar={[{ k: "ta", etiket: "Teslim Alan Kişi", zorunlu: true }]} onay="Montajı Kapat" islem={montajKapat.bind(null, x.siparis_id)}><CheckCheck aria-hidden />Montajı Bitir</Islem> : null}
    </span>
  );
  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "sip", ad: "Sipariş", en: "minmax(220px,1.3fr)", hucre: (x) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}{x.yetkili ? ` · ${baslik(x.yetkili)}` : ""}</span></> },
    { k: "durum", ad: "Malzeme", en: "190px", hucre: (x) => <span className="flex items-center whitespace-nowrap"><span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", DURUM[x.asama]?.[1])}>{DURUM[x.asama]?.[0] ?? x.asama}</span><span className="sayi ml-2 t-kucuk">{x.parca_sevk ?? 0}/{x.parca_toplam ?? 0}</span></span> },
    { k: "ekip", ad: "Ekip", en: "minmax(140px,1fr)", hucre: (x) => x.ekip ? <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium"><Users className="size-4 shrink-0 text-navy" aria-hidden /><span className="truncate">{baslik(x.ekip)}</span></span> : <span className="text-sm text-late">Atanmadı</span> },
    { k: "randevu", ad: "Randevu", en: "110px", hucre: (x) => x.m?.sahada_bas ? <><span className="sayi block text-sm font-medium">{tarih(x.m.sahada_bas)}</span><span className="t-kucuk">sahada {Math.max(1, (kalanGun(x.m.sahada_bas, bugun) ?? 0) * -1 + 1)}. gün</span></> : <span className="sayi text-sm">{tarih(x.m?.randevu ?? null) ?? "—"}</span> },
    { k: "termin", ad: "Müşteri Termini", en: "130px", hucre: (x) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className={cn("text-sm whitespace-nowrap", k !== null && k < 0 && "text-late")}><span className="sayi font-medium">{tarih(x.termin)}</span>{k !== null && k < 0 ? ` · ${-k} gün` : ""}</span> : <span className="t-yan">Yok</span>; } },
    { k: "foto", ad: "Foto", en: "56px", tip: "sayi", hucre: (x) => x.foto || <span className="text-muted-foreground">0</span> },
    { k: "islem", ad: "", en: "minmax(210px,auto)", hucre: islemler },
  ];
  const sekmeler: [string, string, number][] = [["ekipsiz", "Ekip Bekleyen", ekipsiz.length], ["planli", "Planlı", planli.length], ["sahada", "Sahada", sahada.length]];
  const secili = g === "planli" ? planli : g === "sahada" ? sahada : ekipsiz;

  return (
    <>
      <SayfaBasi baslik="Montaj" alt={<><span className="sayi">{L.length}</span> montajlı iş · <span className="sayi">{ekipler.length}</span> ekip{ekipsiz.filter((x) => x.asama !== "uretim").length ? <span className="text-late"> · <span className="sayi">{ekipsiz.filter((x) => x.asama !== "uretim").length}</span> iş ekip bekliyor, ekipsiz sevk edilemez</span> : null}</>} />
      <nav aria-label="Görünüm" className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {sekmeler.map(([k, ad, n]) => (
          <Link key={k} href={git({ g: k === "ekipsiz" ? undefined : k })} aria-current={g === k ? "true" : undefined} className={cn(HAP, g === k ? "bg-navy text-white shadow-kabarik-kucuk" : "bg-yuz shadow-kabarik-kucuk hover:bg-navy-soft")}>
            {ad}<span className={cn("sayi grid h-7 min-w-7 place-items-center rounded-full px-1.5", g === k ? "bg-white/20" : "bg-navy-soft text-[#2A2A26]")}>{n}</span>
          </Link>
        ))}
        <Link href={git({ g: "ekip" })} aria-current={g === "ekip" ? "true" : undefined} className={cn(HAP, "pr-3.5", g === "ekip" ? "bg-navy text-white shadow-kabarik-kucuk" : "bg-yuz shadow-kabarik-kucuk hover:bg-navy-soft")}><Users className={cn("size-4", g === "ekip" ? "text-white" : "text-navy")} aria-hidden />Ekiplere Göre</Link>
      </nav>
      {g === "ekip" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {ekipler.map((e) => {
            const I = L.filter((x) => x.m?.ekip_id === e.id).sort(sira);
            return (
              <section key={e.id} aria-label={baslik(e.ad)} className="rounded-2xl bg-yuz shadow-kabarik">
                <h2 className="flex items-center gap-2.5 px-5 py-3"><span aria-hidden className="grid size-9 place-items-center rounded-xl bg-navy text-white"><Users className="size-[18px]" /></span><span className="min-w-0 flex-1 truncate font-semibold">{baslik(e.ad)}</span><span className="sayi t-yan">{I.length} iş</span></h2>
                <ol className="border-t border-background">
                  {I.map((x, i) => (
                    <li key={x.siparis_id} className="border-b border-background last:border-b-0">
                      <Link href={`/siparis/${x.siparis_id}`} className="flex items-center gap-3 px-5 py-2 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
                        <span className="sayi w-4 text-sm text-muted-foreground">{i + 1}</span>
                        <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-sm font-medium">{kisaAd(x.bayi)}</b><span className="t-kucuk"><span className="sayi">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></span>
                        <span className="text-right leading-tight"><span className="sayi block text-sm">{tarih(x.m?.sahada_bas ?? x.m?.randevu ?? null) ?? "gün yok"}</span><span className={cn("t-kucuk", x.m?.sahada_bas && "text-done")}>{x.m?.sahada_bas ? "sahada" : DURUM[x.asama]?.[0]}</span></span>
                      </Link>
                    </li>
                  ))}
                  {!I.length ? <li className="px-5 py-4 t-yan">Bu ekibe atanmış iş yok.</li> : null}
                </ol>
              </section>
            );
          })}
        </div>
      ) : (
        <>
          <Tablo ad={sekmeler.find(([k]) => k === g)?.[1] ?? "Montaj işleri"} sutunlar={sutunlar} satirlar={secili.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1180}
            href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })}
            bos={g === "ekipsiz" ? "Ekip bekleyen iş yok." : g === "planli" ? "Ekibi atanmış, sahaya çıkmamış iş yok." : "Sahada ekip yok."} />
          <Sayfalama sayfa={sayfa} toplam={secili.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
        </>
      )}
    </>
  );
}

export default function Montaj({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

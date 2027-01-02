// Sevkiyat: sevke hazır parçası olan işler (parçalı sevk dahil), kargoya verilecekler ve gidenler.
import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, PackageCheck } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { isOzeti } from "@/lib/is-ozet";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { SevkPano, type PlanYuku, type SevkIs } from "./pano";

export const metadata = { title: "Sevkiyat · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; il?: string; ilce?: string; sira?: string; sayfa?: string }>;
/** Günü yazılmış ama henüz onaylanmamış plan: listede görünür, etiketi gerçek programla karışmasın diye taşır. */
const ONAYSIZ: Record<string, string> = { taslak: "Plan taslak", onay_bekliyor: "Plan onay bekliyor", geri_cevrildi: "Plan geri çevrildi" };
type Giden = { id: number; at: string; siparis_id: number; arac: string | null; plaka: string | null; kisi: { ad: string } | null; sevk_parca: { parca_id: number }[] };
const SAYFA = 20;
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const g = p.g === "kargo" || p.g === "giden" ? p.g : "bekleyen";
  const [tum, M] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).order("siparis_id"), sb),
    hepsi<{ siparis_id: number; durum: string; randevu: string | null; sevk_plan: string | null; plan_durum: string | null; ekip: { id: number; ad: string } | null }>((s) => s.from("montaj_isi").select("siparis_id,durum,randevu,sevk_plan,plan_durum,ekip(id,ad)").order("siparis_id"), sb),
  ]);
  const montaj = new Map(M.map((m) => [m.siparis_id, m]));
  const bugun = bugunTr();
  const sevkEder = ben?.rol === "sevkiyat" || ben?.rol === "yonetici", kargoKapatir = ben?.rol === "satis" || ben?.rol === "yonetici" || ben?.rol === "sevkiyat";
  const kargo = tum.filter((x) => x.asama === "kargo").sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const git = (d: Record<string, string | undefined>) => adres("/sevk", { g: p.g, il: p.il, ilce: p.ilce, sira: p.sira, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const siparisH = (x: Is) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></>;
  const terminH = (x: Is) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 ? "text-late" : k <= 3 ? "text-warn" : "")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; };

  const ust = (
    <>
      <SayfaBasi baslik={g === "kargo" ? "Kargoya Verilecekler" : "Son Gidenler"} />
      <nav aria-label="Görünüm" className="anahtar mb-3">
        {([["", "Sevkiyat", null], ["kargo", "Kargo", kargo.length], ["giden", "Son Gidenler", null]] as const).map(([k, ad, n]) => (
          <Link key={k} href={git({ g: k || undefined, il: undefined, ilce: undefined, sira: undefined })} aria-current={g === k ? "true" : undefined} className="anahtar-oge">{ad}{n !== null ? <span className="sayi text-xs opacity-60">{n}</span> : null}</Link>
        ))}
      </nav>
    </>
  );

  if (g === "giden") {
    const G = ((await sb.from("sevk").select("id,at,siparis_id,arac,plaka,kisi:kisi!sevk_kisi_id_fkey(ad),sevk_parca(parca_id)").order("at", { ascending: false }).limit(60)).data ?? []) as unknown as Giden[];
    const no = new Map(((await sb.from("satis_liste").select("siparis_id,no,bayi,il,kategori").in("siparis_id", [...new Set(G.map((x) => x.siparis_id))])).data ?? [] as { siparis_id: number; no: string; bayi: string; il: string | null; kategori: string | null }[]).map((x) => [x.siparis_id as number, x as { siparis_id: number; no: string; bayi: string; il: string | null; kategori: string | null }]));
    const sut: Sutun<Giden>[] = [
      { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={no.get(x.siparis_id)?.kategori ?? null} /> },
      { k: "at", ad: "Sevk Tarihi", en: "150px", hucre: (x) => <span className="sayi text-sm">{new Date(x.at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</span> },
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", hucre: (x) => { const s = no.get(x.siparis_id); return <><span className="block truncate font-medium">{kisaAd(s?.bayi ?? null)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{s?.no}</span>{s?.il ? ` · ${baslik(s.il)}` : ""}</span></>; } },
      { k: "parca", ad: "Giden Parça", en: "120px", tip: "sayi", hucre: (x) => x.sevk_parca.length },
      { k: "arac", ad: "Araç", en: "minmax(120px,1fr)", hucre: (x) => <span className="text-sm">{[x.arac, x.plaka].filter(Boolean).join(" · ") || <span className="text-muted-foreground">—</span>}</span> },
      { k: "kisi", ad: "Sevk Eden", en: "minmax(140px,1fr)", hucre: (x) => <span className="block truncate text-sm">{baslik(x.kisi?.ad ?? null) || "—"}</span> },
      { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
    ];
    return <>{ust}<Tablo ad="Son gidenler" sutunlar={sut} satirlar={G.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.id} enAz={920} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${no.get(x.siparis_id)?.no ?? ""} iş kartı` })} bos="Henüz sevk kaydı yok." /><Sayfalama sayfa={sayfa} toplam={G.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  if (g === "kargo") {
    const sut: Sutun<Is>[] = [
      { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", sirala: (x) => kisaAd(x.bayi), hucre: siparisH },
      { k: "il", ad: "İl / İlçe", en: "140px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
      { k: "teslim", ad: "Teslim", en: "130px", sirala: (x) => TESLIM[x.teslim ?? ""], hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
      { k: "parca", ad: "Parça", en: "100px", tip: "sayi", sirala: (x) => x.parca_toplam ?? 0, hucre: (x) => <>{x.parca_sevk ?? 0} / {x.parca_toplam ?? 0}</> },
      { k: "termin", ad: "Termin", en: "124px", sirala: (x) => x.termin, hucre: terminH },
      { k: "islem", ad: "", en: "170px", hucre: (x) => kargoKapatir ? (
        <span className="relative z-10 flex justify-end"><Islem gorunum="koyu" className="h-9 px-3.5" baslik="Kargo Girişi" aciklama={`${x.no} · ${kisaAd(x.bayi)}. Kayıttan sonra sipariş kapanır ve hakedişe düşer.`}
          alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, x.siparis_id)}><PackageCheck aria-hidden />Kargoyu Kapat</Islem></span>
      ) : null },
    ];
    const KL = sirali(ilSuz(kargo, p), sut, p.sira);
    return <>{ust}<IlSuzgec yol="/sevk" satirlar={kargo} p={p} sakla={{ g: "kargo", sira: p.sira }} className="mb-3" /><Tablo ad="Kargoya verilecekler" sutunlar={sut} satirlar={KL.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1040} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} sipariş sayfası` })} bos="Kargo numarası bekleyen iş yok." /><Sayfalama sayfa={sayfa} toplam={KL.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} /></>;
  }

  // ── Ana ekran: yüklenecekler, gün verilecekler ve üretimde olanlar. Günler Sevk Planı'ndan gelir ve oraya yazılır.
  const sidler = tum.map((x) => x.siparis_id);
  const [AC, KL, E, PO] = await Promise.all([
    sidler.length ? hepsi<{ id: number; aciklama: string | null }>((s) => s.from("siparis").select("id,aciklama").in("id", sidler).order("id"), sb) : [],
    sidler.length ? hepsi<{ id: number; siparis_id: number; urun: { ad: string } | null }>((s) => s.from("kalem").select("id,siparis_id,urun(ad)").in("siparis_id", sidler).order("id"), sb) : [],
    hepsi<{ id: number; ad: string }>((s) => s.from("ekip").select("id,ad").order("ad"), sb),
    // Üretim planı onaylanmış işlerin hazır olacağı gün.
    sb.rpc("plan_onay_liste").then((r) => (Array.isArray(r.data) ? r.data : []) as { siparis_id: number; hazir_gun: string }[]),
  ]);
  const aciklama = new Map(AC.map((a) => [a.id, a.aciklama])), urunler = Map.groupBy(KL, (k) => k.siparis_id), hazirGun = new Map(PO.map((x) => [x.siparis_id, x.hazir_gun]));
  const L: SevkIs[] = tum.filter((x) => x.asama !== "kargo").map((x) => {
    const m = montaj.get(x.siparis_id), toplam = x.parca_toplam ?? 0, hazir = x.parca_hazir ?? 0;
    return { sid: x.siparis_id, no: x.no, bayi: kisaAd(x.bayi), il: baslik(x.il), ne: isOzeti(x.kategori, aciklama.get(x.siparis_id) ?? null, (urunler.get(x.siparis_id) ?? []).flatMap((k) => (k.urun?.ad ? [k.urun.ad] : []))),
      teslim: TESLIM[x.teslim ?? ""] ?? "Teslim şekli yok", montajli: x.teslim === "montajli", yuk: Math.max(0, hazir - (x.parca_sevk ?? 0)), eksik: Math.max(0, toplam - hazir), toplam, hazir,
      ekip: m?.ekip?.id ?? null, ekipAd: baslik(m?.ekip?.ad ?? null), sevk: m?.sevk_plan ?? null, randevu: m?.randevu ?? null, termin: x.termin?.slice(0, 10) ?? null,
      onay: m && (m.sevk_plan || m.randevu) ? ONAYSIZ[m.plan_durum ?? ""] ?? null : null, hazirGun: hazirGun.get(x.siparis_id) ?? null };
  }).sort((a, b) => (a.sevk ?? "9999").localeCompare(b.sevk ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.sid - b.sid);
  // Günü verilmiş her iş ve montajsız hazır işler yüklenir; montajlı ve günsüz olanlara gün verilir.
  const yukle = L.filter((x) => (x.sevk && (x.yuk > 0 || x.sevk <= bugun)) || (!x.montajli && x.yuk > 0)), yukleS = new Set(yukle.map((x) => x.sid));
  const gunsuz = L.filter((x) => !yukleS.has(x.sid) && x.montajli && x.yuk > 0), uretim = L.filter((x) => !yukleS.has(x.sid) && !(x.montajli && x.yuk > 0));
  const bugunS = yukle.filter((x) => x.sevk === bugun).length, gec = yukle.filter((x) => x.sevk && x.sevk < bugun).length;
  // Ekibin o günkü öteki işleri: sevki ya da montajı o güne yazılmış, kapanmamış işler.
  const ad = new Map(L.map((x) => [x.sid, x.bayi]));
  const yukler: PlanYuku[] = M.flatMap((m) => { const e = m.ekip?.id; return e && m.durum !== "kapandi" ? [...new Set([m.sevk_plan, m.randevu].filter((d): d is string => !!d && d >= bugun))].map((gun) => ({ sid: m.siparis_id, ekip: e, gun, yer: ad.get(m.siparis_id) ?? "montaj" })) : []; });
  return (
    <>
      <SayfaBasi baslik="Sevkiyat" alt={[bugunS ? `Bugün ${bugunS} yükleme var.` : "Bugüne yazılmış yükleme yok.", gec ? `${gec} işin günü geçti.` : "", gunsuz.length ? `${gunsuz.length} hazır işin günü yok.` : ""].filter(Boolean).join(" ")} />
      <SevkPano yukle={yukle} gunsuz={gunsuz} uretim={uretim} ekipler={E.map((e) => ({ id: e.id, ad: baslik(e.ad) }))} yukler={yukler} bugun={bugun}
        ilkSekme={p.g === "gun" ? "gun" : p.g === "hazirlanan" ? "uretim" : !yukle.length && gunsuz.length ? "gun" : "yukle"}
        planlar={["yonetici", "sevkiyat", "montaj"].includes(ben?.rol ?? "")} sevkEder={sevkEder} onayGider={ben?.rol !== "yonetici"}
        baglar={[{ href: "/sevk/plan?v=tablo", ad: "Sevk Planı", n: null }, { href: "/sevk?g=kargo", ad: "Kargo", n: kargo.length }, { href: "/sevk?g=giden", ad: "Son gidenler", n: null }]} />
    </>
  );
}

export default function Sevk({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

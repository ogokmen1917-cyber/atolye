// Sevkiyat: sevke hazır parçası olan işler (parçalı sevk dahil), kargoya verilecekler ve gidenler.
import { Suspense } from "react";
import Link from "next/link";
import { CalendarDays, ChevronRight, History, PackageCheck, Truck, Users } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon, SayfaBasi, Sayfalama } from "@/components/parca";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { TelListe } from "@/components/tel-liste";
import { Tablo, sirali, type Sutun } from "@/components/tablo";
import { kargoKapat } from "@/lib/islem";
import { adres } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, kalanGun, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { ekipRengi } from "@/lib/plan-ortak";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Sevkiyat · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; kat?: string; t?: string; il?: string; ilce?: string; sira?: string; sayfa?: string; bol?: string; gr?: string }>;
type Satir = Is & { kacinci: number; yuk: number; ekip: string | null; ekipId: number | null; randevu: string | null; bitis: string | null; plan: string | null; onaysiz: string | null };
/** Günü yazılmış ama henüz onaylanmamış plan: listede görünür, etiketi gerçek programla karışmasın diye taşır. */
const ONAYSIZ: Record<string, string> = { taslak: "Plan taslak", onay_bekliyor: "Plan onay bekliyor", geri_cevrildi: "Plan geri çevrildi" };
type Giden = { id: number; at: string; siparis_id: number; arac: string | null; plaka: string | null; kisi: { ad: string } | null; sevk_parca: { parca_id: number }[] };
const SAYFA = 20;
const TESLIM: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const KARGO: [string, string][] = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((x) => [x, x]);

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const g = p.g === "kargo" || p.g === "giden" || p.g === "hazirlanan" ? p.g : "bekleyen";
  const [tum, M] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).in("asama", ["uretim", "sevk", "kargo"]).order("siparis_id"), sb),
    hepsi<{ siparis_id: number; randevu: string | null; plan_bitis: string | null; sevk_plan: string | null; plan_durum: string | null; ekip: { id: number; ad: string } | null }>((s) => s.from("montaj_isi").select("siparis_id,randevu,plan_bitis,sevk_plan,plan_durum,ekip(id,ad)").order("siparis_id"), sb),
  ]);
  const montaj = new Map(M.map((m) => [m.siparis_id, m]));
  // Kaçıncı sevkiyat: işin daha önce kaç sevki var, bu bir fazlası.
  const SV = await hepsi<{ siparis_id: number }>((s) => s.from("sevk").select("siparis_id").in("siparis_id", tum.map((x) => x.siparis_id)).order("id"), sb);
  const sevkSay = new Map<number, number>(); for (const x of SV) sevkSay.set(x.siparis_id, (sevkSay.get(x.siparis_id) ?? 0) + 1);
  const bugun = bugunTr();
  const sevkEder = ben?.rol === "sevkiyat" || ben?.rol === "yonetici", kargoKapatir = ben?.rol === "satis" || ben?.rol === "yonetici" || ben?.rol === "sevkiyat";
  const bekleyen: Satir[] = tum.filter((x) => x.asama !== "kargo").map((x) => { const m = montaj.get(x.siparis_id); return { ...x, kacinci: (sevkSay.get(x.siparis_id) ?? 0) + 1, yuk: (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0), ekip: m?.ekip?.ad ?? null, ekipId: m?.ekip?.id ?? null, randevu: m?.randevu ?? null, bitis: m?.plan_bitis ?? null, plan: m?.sevk_plan ?? null, onaysiz: m && (m.sevk_plan || m.randevu) ? ONAYSIZ[m.plan_durum ?? ""] ?? null : null }; })
    .filter((x) => x.yuk > 0 || x.asama === "sevk").sort((a, b) => (a.plan ?? "9999").localeCompare(b.plan ?? "9999") || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const kargo = tum.filter((x) => x.asama === "kargo").sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const ekipsiz = bekleyen.filter((x) => x.teslim === "montajli" && !x.ekip).length;
  const git = (d: Record<string, string | undefined>) => adres("/sevk", { g: p.g, kat: p.kat, t: p.t, il: p.il, ilce: p.ilce, sira: p.sira, bol: p.bol, gr: p.gr, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const siparisH = (x: Is) => <><span className="block truncate font-medium">{kisaAd(x.bayi)}</span><span className="block truncate t-kucuk"><span className="sayi font-semibold text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span></>;
  const terminH = (x: Is) => { const k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{k !== null ? <span className={cn("block t-kucuk", k < 0 ? "text-late" : k <= 3 ? "text-warn" : "")}>{k < 0 ? `${-k} gün gecikti` : k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>; };

  // Planı onaylanmış, üretimi süren işler: hazır olacağı gün belli, sevk ona göre planlanır.
  const PO = ((await sb.rpc("plan_onay_liste")).data ?? []) as { siparis_id: number; hazir_gun: string; gercek_gun: string | null; kaydi: boolean }[];
  const poMap = new Map((Array.isArray(PO) ? PO : []).map((x) => [x.siparis_id, x]));
  const hazirlanan = tum.filter((x) => poMap.has(x.siparis_id)).map((x) => ({ ...x, po: poMap.get(x.siparis_id)!, plan: montaj.get(x.siparis_id)?.sevk_plan ?? null, randevu: montaj.get(x.siparis_id)?.randevu ?? null }))
    .sort((a, b) => a.po.hazir_gun.localeCompare(b.po.hazir_gun) || a.siparis_id - b.siparis_id);
  const sekmeler: [string, string, number | null, typeof Truck][] = [["bekleyen", "Sevk Bekleyen", bekleyen.length, Truck], ["hazirlanan", "Sevke Hazır Olacak", hazirlanan.length, CalendarDays], ["kargo", "Kargoya Verilecek", kargo.length, PackageCheck], ["giden", "Son Gidenler", null, History]];
  const ust = (
    <>
      <SayfaBasi baslik="Sevkiyat" alt={<><span className="sayi">{bekleyen.reduce((a, x) => a + x.yuk, 0)}</span> parça yüklenmeyi bekliyor{ekipsiz ? <span className="text-late"> · <span className="sayi">{ekipsiz}</span> montajlı işte ekip atanmamış</span> : null}</>} />
      <nav aria-label="Görünüm" className="anahtar mb-3">
        {sekmeler.map(([k, ad, n, Ikon]) => (
          <Link key={k} href={git({ g: k === "bekleyen" ? undefined : k, il: undefined, ilce: undefined, sira: undefined })} aria-current={g === k ? "true" : undefined} className="anahtar-oge">
            <Ikon className="size-4" aria-hidden />{ad}
            {n !== null ? <span className="sayi text-xs opacity-60">{n}</span> : null}
          </Link>
        ))}
      </nav>
    </>
  );

  if (g === "hazirlanan") {
    type H = (typeof hazirlanan)[number];
    const sut: Sutun<H>[] = [
      { k: "kat", ad: "", en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
      { k: "hazir", ad: "Hazır Olacağı Gün", en: "170px", hucre: (x) => <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.po.hazir_gun)}</span>{x.po.kaydi ? <span className="block t-kucuk text-warn">plan değişti, yeni gün bekleniyor</span> : <span className="block t-kucuk text-done">plan onaylı</span>}</span> },
      { k: "sip", ad: "Sipariş", en: "minmax(220px,1.4fr)", hucre: siparisH },
      { k: "parca", ad: "Parça", en: "110px", tip: "sayi", hucre: (x) => <><span className="sayi">{x.parca_hazir ?? 0}</span><span className="t-kucuk"> / {x.parca_toplam ?? 0} hazır</span></> },
      { k: "teslim", ad: "Gidiş", en: "120px", hucre: (x) => <span className="text-sm">{TESLIM[x.teslim ?? ""] ?? "—"}</span> },
      { k: "plan", ad: "Sevk Planı", en: "150px", hucre: (x) => x.plan ? <span className={cn("sayi text-sm", x.plan < x.po.hazir_gun && "text-late")}>{tarih(x.plan)}{x.plan < x.po.hazir_gun ? <span className="block t-kucuk text-late">hazır gününden önce</span> : null}</span> : <span className="t-yan">Planlanmadı</span> },
      { k: "termin", ad: "Termin", en: "130px", hucre: terminH },
      { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
    ];
    return <>{ust}<p className="mb-3 t-yan">Üretim planı onaylanan işler. Sevk günü, hazır olacağı günden önceye verilemez; parçalar bitince iş Sevk Bekleyen listesine geçer.</p>
      <Tablo ad="Sevke hazır olacaklar" sutunlar={sut} satirlar={hazirlanan.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={980} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${x.bayi ?? ""}` })} bos="Planı onaylanmış, üretimi süren iş yok." />
      <Sayfalama sayfa={sayfa} toplam={hazirlanan.length} boy={SAYFA} git={(n) => git({ sayfa: n > 1 ? String(n) : undefined })} /></>;
  }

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

  // ── Sevk bekleyenler: güne göre gruplu. Günler Sevk ve Montaj Planı'ndan gelir.
    const yarin = new Date(Date.parse(bugun) + 86400000).toISOString().slice(0, 10);
  const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "Europe/Istanbul" });
  /** Satırın grubu ve grubun sırası: önce günü geçenler, sonra gün gün plan, sonra günü verilmemiş hazır işler, en sonda parçalı sevk. */
  const grubu = (x: Satir): [string, string] => {
    if (x.plan && x.plan < bugun) return ["0", "Sevk Günü Geçti, Gitmedi"];
    if (x.plan === bugun) return ["1" + x.plan, `Bugün · ${gunAd(x.plan)}`];
    if (x.plan === yarin) return ["1" + x.plan, `Yarın · ${gunAd(x.plan)}`];
    if (x.plan) return ["1" + x.plan, gunAd(x.plan)];
    return x.asama === "sevk" ? ["2", "Hazır, Sevk Günü Bekliyor"] : ["3", "Parçalı Sevk · Üretim Sürüyor, Hazır Parçası Var"];
  };
  const T0 = ilSuz(bekleyen, p).filter((x) => !p.t || (p.t === "montajli" ? x.teslim === "montajli" : x.teslim !== "montajli"))
    .sort((a, b) => grubu(a)[0].localeCompare(grubu(b)[0]) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id);
  // Telefondaki "Hazır Değil" listesi: üretimi süren, henüz yüklenecek parçası olmayan işler.
  const hazirDegil = tum.filter((x) => x.asama === "uretim" && (x.parca_toplam ?? 0) > 0 && (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0) <= 0).sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const eksikP = (x: Satir) => Math.max(0, (x.parca_toplam ?? 0) - (x.parca_hazir ?? 0));
  const sayiH = (n: number, ad: string, renk: string) => <span className="block text-center leading-tight"><b className={cn("sayi block text-lg font-medium", renk)}>{n}</b><span className="t-kucuk">{ad}</span></span>;
  const sut: Sutun<Satir>[] = [
    { k: "kat", ad: "", en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
    { k: "sip", ad: "Sipariş", en: "minmax(180px,1.5fr)", sirala: (x) => x.no, hucre: (x) => <><span className="block truncate font-medium"><span className="sayi font-semibold text-primary">{x.no}</span> · {kisaAd(x.bayi)}</span><span className="block truncate t-yan">{[baslik(x.il), TESLIM[x.teslim ?? ""], `${x.kacinci}. sevkiyat`].filter(Boolean).join(" · ")}</span>{x.onaysiz ? <span className="rozet mt-0.5 bg-warn-soft px-1.5 py-0.5 text-warn">{x.onaysiz}</span> : null}</> },
    { k: "il", ad: "İl / İlçe", en: "140px", sirala: (x) => x.il ? `${x.il} ${x.ilce ?? ""}` : null, hucre: (x) => <span className="block truncate text-sm">{[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / ") || "—"}</span> },
    { k: "ekip", ad: "Montaj Ekibi", en: "minmax(112px,1fr)", sirala: (x) => x.ekip, hucre: (x) => x.teslim !== "montajli" ? <span className="t-yan">Montaj yok</span> : x.ekip
      ? <span className="flex min-w-0 items-center gap-2 text-sm"><i aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: ekipRengi(x.ekipId ?? 1) }} /><span className="min-w-0"><span className="block truncate">{baslik(x.ekip)}</span>{x.randevu ? <span className="block t-kucuk"><span className="sayi">{tarih(x.randevu)}</span> sahada</span> : null}</span></span>
      : <Link href="/montaj" className="relative z-10 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"><Users className="size-4 text-warn" aria-hidden />Ekip Atanmadı</Link> },
    { k: "hazir", ad: "Hazır", en: "62px", sirala: (x) => x.yuk, hucre: (x) => sayiH(x.yuk, "hazır", x.yuk ? "" : "text-muted-foreground") },
    { k: "eksik", ad: "Eksik", en: "62px", sirala: (x) => eksikP(x), hucre: (x) => sayiH(eksikP(x), "eksik", eksikP(x) ? "text-late" : "text-muted-foreground") },
    { k: "gitti", ad: "Gitti", en: "62px", sirala: (x) => x.parca_sevk ?? 0, hucre: (x) => sayiH(x.parca_sevk ?? 0, "gitti", x.parca_sevk ? "text-done" : "text-muted-foreground") },
    { k: "yuk", ad: "İlerleme", en: "minmax(104px,1fr)", hucre: (x) => { const t = x.parca_toplam ?? 0, sv = x.parca_sevk ?? 0; return (
      <span className="block max-w-48">
        <span aria-hidden className="flex h-2 overflow-hidden rounded-full bg-cubuk"><i className="h-full bg-done" style={{ width: `${t ? (sv / t) * 100 : 0}%` }} /><i className="h-full bg-[#9AA3AD]" style={{ width: `${t ? (x.yuk / t) * 100 : 0}%` }} /></span>
        <span className="mt-1 block t-kucuk"><span className="sayi">{sv} / {t}</span> parça gitti</span>
      </span>
    ); } },
    { k: "islem", ad: "", en: "124px", hucre: (x) => x.teslim === "montajli" && !x.ekip
      ? <span className="flex justify-end"><Link href="/montaj" className="relative z-10 inline-flex h-9 w-[118px] items-center justify-center gap-1.5 rounded-md bg-card text-sm font-medium ring-1 ring-border hover:bg-tile"><Users className="size-4" aria-hidden />Ekip Ata<span className="sr-only">: {x.no}</span></Link></span>
      : x.yuk > 0 && sevkEder ? <span className="flex justify-end"><Link href={`/sevk/yukle/${x.siparis_id}`} aria-label={`Yükle: ${x.no} ${kisaAd(x.bayi)}`} className="relative z-10 inline-flex h-9 w-[118px] items-center justify-center gap-1.5 rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-navy/85"><Truck className="size-4" aria-hidden />Yükle</Link></span>
      : x.yuk > 0 ? null : <span className="t-kucuk">Hazır parça yok</span> },
  ];
  // Başlıktan sıralanınca gün grupları kalkar; sıralama kaldırılınca gün gün plana dönülür.
  // Uzun liste yerine gruplar: solda grup seçilir, sağda yalnız o grubun işleri görünür. Gruplar güne, ile ya da ekibe göre kurulur.
  const bol = p.bol === "il" || p.bol === "ekip" ? p.bol : "gun";
  const ekipG = (x: Satir) => (x.teslim !== "montajli" ? "Montajsız · Kargo ve Fabrika Teslim" : x.ekip ? baslik(x.ekip) : "Ekip Atanmadı");
  const grupF = (x: Satir): [string, string] => bol === "il" ? [x.il ? baslik(x.il) : "~", x.il ? baslik(x.il) : "İl Yazılmamış"] : bol === "ekip" ? [(x.teslim !== "montajli" ? "~1" : x.ekip ? "0" : "~0") + ekipG(x), ekipG(x)] : grubu(x);
  const GR = [...new Map(T0.map((x) => grupF(x))).entries()].sort(([a], [b]) => a.localeCompare(b, "tr"));
  const secG = GR.some(([k]) => k === p.gr) ? p.gr! : (bol === "gun" ? GR.find(([k]) => k === "1" + bugun)?.[0] : undefined) ?? GR[0]?.[0];
  const altG = (x: Satir) => (bol === "gun" ? ekipG(x) : grubu(x)[1]), sut2 = sut.filter((c) => c.k !== "il");
  const TS0 = T0.filter((x) => grupF(x)[0] === secG).sort((a, b) => (bol === "gun" ? altG(a).localeCompare(altG(b), "tr") : grubu(a)[0].localeCompare(grubu(b)[0])) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999"));
  const T = sirali(TS0, sut2, p.sira), secAd = GR.find(([k]) => k === secG)?.[1] ?? "";
  const grupAlt = (k: string) => { const L = T0.filter((x) => grupF(x)[0] === k); return { n: L.length, parca: L.reduce((a, x) => a + x.yuk, 0), ekip: new Set(L.map((x) => x.ekip).filter(Boolean)).size }; };
  const sekmeT: [string, string, number][] = [["", "Tümü", bekleyen.length], ["montajli", "Montajlı", bekleyen.filter((x) => x.teslim === "montajli").length], ["diger", "Kargo ve Fabrika Teslim", bekleyen.filter((x) => x.teslim !== "montajli").length]];
  return (
    <>
      {ust}
      <TelListe gruplar={[
        { baslik: "Yüklenecek · Hazır", ton: "hazir", bos: "Yüklenecek hazır parça yok.", satirlar: bekleyen.filter((x) => x.yuk > 0).map((x) => ({ id: x.siparis_id, href: `/uretim/is/${x.siparis_id}`, no: x.no, ad: kisaAd(x.bayi),
          alt: [baslik(x.il), x.ekip ? baslik(x.ekip) : x.teslim === "montajli" ? null : TESLIM[x.teslim ?? ""], x.plan ? `sevk ${tarih(x.plan)}` : null].filter(Boolean).join(" · "),
          uyari: x.teslim === "montajli" && !x.ekip ? "Ekip atanmadı, sevk edilemez" : eksikP(x) ? `${eksikP(x)} parça üretimde, kısmi gider` : undefined,
          sayi: String(x.yuk), sayiAd: "parça hazır", eylem: sevkEder && !(x.teslim === "montajli" && !x.ekip) ? { href: `/sevk/yukle/${x.siparis_id}`, ad: "Yükle" } : undefined })) },
        { baslik: "Hazır Değil · Üretimde", ton: "degil", bos: "Üretimde bekleyen iş yok.", satirlar: hazirDegil.map((x) => ({ id: x.siparis_id, href: `/uretim/is/${x.siparis_id}`, no: x.no, ad: kisaAd(x.bayi),
          alt: [baslik(x.il), x.termin ? `termin ${tarih(x.termin)}` : null].filter(Boolean).join(" · "), sayi: `${x.parca_hazir ?? 0} / ${x.parca_toplam ?? 0}`, sayiAd: "parça hazır" })) },
      ]} />
      <div className="max-md:hidden">
      <p className="-mt-1 mb-3 t-yan">Soldan bir grup seç, sağda yalnız o grubun işleri görünür. Yükle&apos;ye bas, yükleme ekranı açılır; eksik kalan parça sonraki sevkiyatta gider. Günler <Link href="/sevk/plan" className="text-foreground underline-offset-4 hover:underline">Sevk Planı</Link>&apos;ndan gelir.</p>
      <nav aria-label="Teslim şekli" className="anahtar mb-3">
        {sekmeT.map(([k, ad, n]) => { const sec = (p.t ?? "") === k; return (
          <Link key={k} href={git({ t: k || undefined })} aria-current={sec ? "true" : undefined} className="anahtar-oge">{ad}<span className="sayi text-xs opacity-60">{n}</span></Link>
        ); })}
      </nav>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[262px_minmax(0,1fr)]">
        <nav aria-label="Gruplar" className="overflow-hidden rounded-[9px] border border-border bg-card">
          <div className="anahtar m-2.5 flex [&_.anahtar-oge]:px-2">{([["gun", "Güne Göre"], ["il", "İle Göre"], ["ekip", "Ekibe Göre"]] as const).map(([k, a]) => <Link key={k} href={git({ bol: k === "gun" ? undefined : k, gr: undefined, sira: undefined })} scroll={false} aria-current={bol === k ? "true" : undefined} className="anahtar-oge flex-1 justify-center">{a}</Link>)}</div>
          <ul className="max-h-[70dvh] overflow-y-auto">{GR.map(([k, a]) => { const z = grupAlt(k), sec = k === secG, gec = bol === "gun" && k === "0"; return (
            <li key={k} className="border-t border-(--satir-cizgi)"><Link href={git({ gr: k, sira: undefined })} scroll={false} aria-current={sec ? "true" : undefined} className={cn("flex min-h-[46px] items-center gap-2.5 px-3.5 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset", sec ? "bg-navy text-white" : "hover:bg-tile")}>
              {gec ? <i aria-hidden className="size-2 shrink-0 rounded-full bg-late" /> : null}
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{a}</span><span className={cn("block text-xs", sec ? "text-white/70" : "text-muted-foreground")}><span className="sayi">{z.parca}</span> parça hazır{z.ekip ? <> · <span className="sayi">{z.ekip}</span> ekip</> : null}</span></span>
              <b className="sayi text-base font-medium">{z.n}</b></Link></li>); })}</ul>
          {!GR.length ? <p className="border-t border-(--satir-cizgi) px-3.5 py-6 text-center t-yan">Sevk bekleyen iş yok.</p> : null}
        </nav>
        <div className="min-w-0">
          {secAd ? <h2 className="mb-2 flex flex-wrap items-baseline gap-x-2 t-bolum">{secAd}<span className="sayi text-xs font-normal tracking-normal text-muted-foreground normal-case">{T.length} sipariş · {T.reduce((a, x) => a + x.yuk, 0)} parça</span></h2> : null}
          <Tablo ad="Sevk bekleyenler" sutunlar={sut2} satirlar={T.slice((sayfa - 1) * 40, sayfa * 40)} anahtar={(x) => x.siparis_id} enAz={840} href={(x) => ({ yol: `/uretim/is/${x.siparis_id}`, ad: `${x.no} iş kartı` })} sira={p.sira} siraGit={(x) => git({ sira: x, sayfa: undefined })}
            grup={p.sira ? undefined : altG} grupSayi={(g) => { const L = T.filter((x) => altG(x) === g); return <><span className="sayi">{L.length}</span> sipariş · <span className="sayi">{L.reduce((a, x) => a + x.yuk, 0)}</span> parça</>; }}
            bos="Sevke hazır parça yok. Üretimde parça hazır oldukça burada görünür." />
          <Sayfalama sayfa={sayfa} toplam={T.length} boy={40} git={(n) => git({ sayfa: String(n) })} />
        </div>
      </div>
      <p className="mt-3 t-yan">Çubukta yeşil giden, gri yüklenmeyi bekleyen parçadır. Üretimi süren işin hazır parçaları da kısmi sevk edilebilir.</p>
      </div>
    </>
  );
}

export default function Sevk({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik sp={searchParams} /></Suspense>;
}

// Satış ana sayfası: önce satıştan bir adım bekleyen işler, sonra dünden beri olanlar, altında bütün açık işler.
// Satışçı kendi işleriyle açar; "Herkes" ile hepsini görür.
import Link from "next/link";
import { ChevronRight, Funnel, Search, TriangleAlert, X } from "lucide-react";
import { OtoSec } from "@/components/oto-sec";
import { Acilir, SayfaBasi, Sayfalama, SiraBasligi, SuzgecEtiketi, SuzgecGrubu } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { durumMetni, neredeYazi, type DurumIs } from "@/lib/durum-metni";
import { isOzeti } from "@/lib/is-ozet";
import { adres } from "@/lib/liste";
import { gunAdi, gunAy, gunEkle } from "@/lib/plan-ortak";
import { ASAMALAR, ASAMA_AD, ASAMA_RENK, IS_SUTUN, TESLIM_AD, baslik, bugunTr, kalanGun, katHex, kisaAd, sendenMi, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { HizliDugme, type HizliIs } from "./pencere";
import type { Sorgu } from "./liste";

const SAYFA = 20;
type Satir = Is & { bayi_id: number | null; survey_tarih: string | null; kim: string; tarih: string | null; kalem: number; sevkPlan: string | null };
const SIRA = {
  termin: (x: Satir) => x.termin ?? "9999", no: (x: Satir) => x.no, ad: (x: Satir) => kisaAd(x.bayi), kalem: (x: Satir) => String(x.kalem).padStart(6, "0"),
  asama: (x: Satir) => String(ASAMALAR.findIndex(([k]) => k === x.asama)),
} as const;
type SiraK = keyof typeof SIRA;
/** 1.0'dan geçiş 1 Ocak 2027 gecesi bitti; o geceki toplu kayıtlar "dünden beri" haberi sayılmaz. */
const GECIS = "2027-01-01T23:00:00Z";
const KUTU = "overflow-hidden rounded-lg border border-border bg-card", DUGME = "dugme relative z-10 inline-flex shrink-0 items-center justify-center rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11";

export async function AcikSiparisler({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb(), bugun = bugunTr();
  // Pazartesi günü Cumadan, öteki günler dünden beri olanlar.
  const pzt = new Date(bugun + "T00:00:00Z").getUTCDay() === 1, once = gunEkle(bugun, pzt ? -3 : -1), since = `${once}T00:00:00+03:00`;
  const [ben, isler, S, B, K, M, O] = await Promise.all([
    benKimim(),
    hepsi<Is & { bayi_id: number | null; survey_tarih: string | null }>((s) => s.from("satis_liste").select(`${IS_SUTUN},bayi_id,survey_tarih`).not("asama", "in", "(tamam,iptal)").order("siparis_id"), sb),
    hepsi<{ id: number; siparis_tarihi: string | null; olusturma: string | null; aciklama: string | null; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,siparis_tarihi,olusturma,aciklama,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").order("id"), sb),
    hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("kalem").select("id,siparis_id").order("id"), sb),
    hepsi<{ siparis_id: number; sevk_plan: string | null }>((s) => s.from("montaj_isi").select("siparis_id,sevk_plan").neq("durum", "kapandi").order("siparis_id"), sb),
    sb.from("olay").select("siparis_id,tip,kisi_id,at,veri").in("tip", ["sevk", "kapanis", "montaj_kapat", "plan", "miktar", "survey_tamam", "termin"]).gte("at", since > GECIS ? since : GECIS).not("siparis_id", "is", null).order("at", { ascending: false }).limit(1000)
      .then((r) => (r.data ?? []) as { siparis_id: number; tip: string; kisi_id: number | null; at: string; veri: { alan?: string; yeni?: string | null } | null }[]),
  ]);
  const bolum = new Map<number, { ad: string; adim: number }>();
  for (const b of B) { const o = bolum.get(b.siparis_id); if (!o || b.adim > o.adim) bolum.set(b.siparis_id, b); }
  const kalem = new Map<number, number>(); for (const k of K) kalem.set(k.siparis_id, (kalem.get(k.siparis_id) ?? 0) + 1);
  const sip = new Map(S.map((x) => [x.id, x])), sevkP = new Map(M.map((m) => [m.siparis_id, m.sevk_plan]));
  const tum: Satir[] = isler.map((x) => { const s = sip.get(x.siparis_id); return { ...x, kim: s?.sorumlu?.ad ?? "", tarih: s?.siparis_tarihi ?? s?.olusturma?.slice(0, 10) ?? null, kalem: kalem.get(x.siparis_id) ?? 0, sevkPlan: sevkP.get(x.siparis_id) ?? null }; });

  // Kimin işleri: satışçı hiçbir süzgeç seçmeden girince kendi işlerini görür. "hepsi" herkes, "-" sorumlusu olmayanlar.
  const suzgecli = !!(p.q || p.asama || p.gecik || p.senden || p.ekip || p.kat || p.il || p.teslim || p.yil || p.eksik);
  const benimVar = !!ben && tum.some((x) => x.kim === ben.ad);
  const sor = p.sor ? (p.sor === "hepsi" ? "" : p.sor) : !suzgecli && ben?.rol === "satis" && benimVar ? ben.ad : "";
  const alan = tum.filter((x) => !sor || (sor === "-" ? !x.kim : x.kim === sor));
  const git = (d: Record<string, string | undefined>) => adres("/satis", { asama: p.asama, gecik: p.gecik, senden: p.senden, eksik: p.eksik, ekip: p.ekip, kat: p.kat, sor: sor || (p.sor === "hepsi" || (ben?.rol === "satis" && benimVar) ? "hepsi" : undefined), q: p.q, il: p.il, ilce: p.il ? p.ilce : undefined, teslim: p.teslim, yil: p.yil, sira: p.sira, yon: p.yon, ...d, sayfa: d.sayfa });
  const degistirir = ben?.rol === "satis" || ben?.rol === "yonetici";

  const gec = (x: Is) => { const g = kalanGun(x.termin, bugun); return x.asama !== "hakedis" && g !== null && g < 0; };
  const terminsiz = (x: Is) => !x.termin && x.asama !== "hakedis" && x.asama !== "kargo";
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const kat = alan.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (p.ekip !== "yok" || !x.montaj_ekip) && (!p.il || (x.il === p.il && (!p.ilce || x.ilce === p.ilce))) && (!p.teslim || x.teslim === p.teslim) && (!p.yil || x.tarih?.startsWith(p.yil))
    && (p.eksik !== "termin" || terminsiz(x)) && (!q || `${x.no} ${baslik(x.bayi)} ${x.bayi} ${baslik(x.il)}`.toLocaleLowerCase("tr").includes(q)));
  const sira: SiraK = p.sira && p.sira in SIRA ? (p.sira as SiraK) : "termin", azalan = p.yon === "azalan";
  const L = kat.filter((x) => (!p.asama || x.asama === p.asama) && (p.gecik !== "1" || gec(x)) && (p.senden !== "1" || sendenMi(x)))
    .sort((a, b) => SIRA[sira](a).localeCompare(SIRA[sira](b), "tr", { numeric: true }) * (azalan ? -1 : 1) || (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || a.siparis_id - b.siparis_id);
  const sayfa = Math.max(1, Math.min(+(p.sayfa ?? 1) || 1, Math.ceil(L.length / SAYFA) || 1)), gorunen = L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA);

  // ── Senden bekleyen: satışın atacağı adımlar. Tek iş varsa düğme doğrudan o işe gider.
  const hk = alan.filter((x) => x.asama === "hakedis" && x.hakedis_durum !== "gonderildi");
  const adimlar = ([
    { L: alan.filter((x) => x.asama === "onay"), ad: "Müşteri onayı bekliyor", dugme: "Onayla", href: git({ asama: "onay" }), tek: "/siparis/" },
    { L: alan.filter((x) => x.asama === "survey" && x.survey_durum !== "planlandi"), ad: "Survey günü yok", dugme: "Gün ver", href: "/survey", tek: "/siparis/" },
    { L: hk, ad: "Hakediş hazırlanacak", dugme: "Hazırla", href: "/hakedis", tek: "/hakedis/" },
    { L: alan.filter((x) => x.asama === "kargo" && !x.kargo_no), ad: "Kargo numarası yok", dugme: "Numara gir", href: "/kargo", tek: "/siparis/" },
    { L: alan.filter(terminsiz), ad: "Termini yazılmamış", dugme: "Termin yaz", href: git({ eksik: "termin" }), tek: "/siparis/" },
  ]).filter((a) => a.L.length);
  const adimN = new Set(adimlar.flatMap((a) => a.L.map((x) => x.siparis_id))).size;

  // ── Dünden beri: her iş için en önemli tek haber. Kişinin kendi yaptığı haber sayılmaz.
  const aMap = new Map(alan.map((x) => [x.siparis_id, x]));
  const ONEM: [number, (x: Satir, T: typeof O) => string | null][] = [
    [0, (x, T) => (T.some((o) => o.tip === "kapanis" || o.tip === "montaj_kapat") && x.asama === "hakedis" ? (x.teslim === "montajli" ? "montajı bitti, hakedişe düştü" : "teslim edildi, hakedişe düştü") : null)],
    [1, (x, T) => (T.some((o) => o.tip === "sevk") && x.parca_sevk ? ((x.parca_sevk ?? 0) < (x.parca_toplam ?? 0) ? `${x.parca_sevk} / ${x.parca_toplam} parçası yola çıktı` : "malzemesi yola çıktı") : null)],
    [2, (x, T) => (T.some((o) => o.tip === "miktar") && x.parca_toplam && x.parca_hazir === x.parca_toplam ? "bütün parçaları hazır oldu" : null)],
    [3, (x, T) => { const o = T.find((y) => y.tip === "plan" && (y.veri?.alan === "sevk_plan" || y.veri?.alan === "randevu") && y.veri?.yeni); return o ? `${o.veri!.alan === "sevk_plan" ? "sevk günü" : "montaj hedefi"} ${gunAy(o.veri!.yeni!)} oldu` : null; }],
    [4, (_, T) => (T.some((o) => o.tip === "survey_tamam") ? "surveyi yapıldı" : T.some((o) => o.tip === "termin") ? "termini değişti" : null)],
  ];
  const haber = [...Map.groupBy(O.filter((o) => o.kisi_id === null || o.kisi_id !== ben?.id), (o) => o.siparis_id)].flatMap(([sid, T]) => { const x = aMap.get(sid); if (!x) return []; for (const [n, f] of ONEM) { const y = f(x, T); if (y) return [{ x, n, yazi: y }]; } return []; }).sort((a, b) => a.n - b.n);

  // Pencere ve "ne" yazısı yalnız ekranda görünen işler için hazırlanır.
  const ekran = [...new Set([...gorunen, ...haber.map((h) => h.x)])];
  const U = ekran.length ? await hepsi<{ id: number; siparis_id: number; urun: { ad: string } | null }>((s) => s.from("kalem").select("id,siparis_id,urun(ad)").in("siparis_id", ekran.map((x) => x.siparis_id)).order("id"), sb) : [];
  const urunler = Map.groupBy(U, (k) => k.siparis_id);
  const durumIs = (x: Satir): DurumIs => ({ asama: x.asama, no: x.no, bayi: kisaAd(x.bayi), teslim: x.teslim, hazir: x.parca_hazir ?? 0, toplam: x.parca_toplam ?? 0, bolum: bolum.get(x.siparis_id) ? baslik(bolum.get(x.siparis_id)!.ad) : null, survey: x.survey_tarih?.slice(0, 10) ?? null, surveyDurum: x.survey_durum, sevk: x.sevkPlan, randevu: x.montaj_randevu, ekip: baslik(x.montaj_ekip ?? null), kargo: x.kargo_no, hakedis: x.hakedis_durum });
  const gunYaz = (g: string | null) => (g ? `${gunAy(g.slice(0, 10))} ${gunAdi(g.slice(0, 10))}` : null);
  const gecikme = (x: Is) => { const g = kalanGun(x.termin, bugun); return x.asama !== "hakedis" && g !== null && g < 0 ? `${-g} gün geçti` : null; };
  const asamaAd = (a: string) => (a === "onay" ? "Onay" : ASAMA_AD[a] ?? a);
  const hizli = (x: Satir): HizliIs => { const d = durumIs(x); return {
    sid: x.siparis_id, no: x.no, bayi: d.bayi, il: baslik(x.il), ne: isOzeti(x.kategori, sip.get(x.siparis_id)?.aciklama ?? null, (urunler.get(x.siparis_id) ?? []).flatMap((k) => (k.urun?.ad ? [k.urun.ad] : []))), asama: x.asama, asamaAd: asamaAd(x.asama), renk: ASAMA_RENK[x.asama] ?? "var(--border)",
    nerede: neredeYazi(d, bugun), metin: durumMetni(d, bugun), telefon: x.telefon, yetkili: x.yetkili, bayiId: x.bayi_id, sevk: gunYaz(x.asama === "montaj" ? null : x.sevkPlan), randevu: gunYaz(x.montaj_randevu), termin: gunYaz(x.termin), terminIso: x.termin?.slice(0, 10) ?? null, gecikme: gecikme(x), bugun, yarin: gunEkle(bugun, 1),
  }; };

  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr")), kisiler = [...new Set(tum.map((x) => x.kim).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const iller = [...new Set(tum.map((x) => x.il).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, "tr")), ilceler = p.il ? [...new Set(tum.filter((x) => x.il === p.il).map((x) => x.ilce).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, "tr")) : [];
  const yillar = [...new Set(tum.map((x) => x.tarih?.slice(0, 4)).filter((v): v is string => !!v))].sort().reverse();
  const bas = (k: SiraK, ad: string) => <SiraBasligi href={git({ sira: k === "termin" && sira === k && !azalan ? undefined : k, yon: sira === k && !azalan ? "azalan" : undefined })} yon={sira === k ? (azalan ? "azalan" : "artan") : null}>{ad}</SiraBasligi>;
  const harf = (ad: string) => ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
  const Termin = ({ x }: { x: Satir }) => { const g = gecikme(x), k = kalanGun(x.termin, bugun); return x.termin ? <span className="whitespace-nowrap"><span className="block">{tarih(x.termin)}</span>{g ? <span className="block text-late">{g}</span> : x.asama !== "hakedis" && k !== null && k <= 7 ? <span className="block text-muted-foreground">{k === 0 ? "bugün" : `${k} gün`}</span> : null}</span> : <span className="text-muted-foreground">Yok</span>; };
  const Nerede = ({ x }: { x: Satir }) => <span className="flex min-w-0 items-start gap-2"><i aria-hidden className="mt-[5px] size-2.5 shrink-0 rounded-[2px]" style={{ background: ASAMA_RENK[x.asama] }} /><span className="min-w-0"><span className="font-medium">{asamaAd(x.asama)}</span><span className="block text-muted-foreground">{neredeYazi(durumIs(x), bugun)}</span></span></span>;
  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
    { k: "no", ad: "Sip No", bas: bas("no", "Sip No"), en: "104px", tip: "sip", hucre: (x) => x.no },
    { k: "ad", ad: "İstasyon", bas: bas("ad", "İstasyon"), en: "minmax(190px,1.3fr)", hucre: (x) => <span className="block min-w-0"><span className="block truncate font-medium" title={baslik(x.bayi)}>{kisaAd(x.bayi)}</span><span className="block truncate t-yan">{baslik(x.il) || "İl yok"}</span></span> },
    { k: "asama", ad: "Nerede", bas: bas("asama", "Nerede"), en: "minmax(200px,1.2fr)", hucre: (x) => <Nerede x={x} /> },
    { k: "sor", ad: "Sorumlu", en: "72px", hucre: (x) => (x.kim ? <span title={baslik(x.kim)} className="grid size-8 place-items-center rounded-full bg-navy-soft text-xs font-semibold">{harf(x.kim)}</span> : <span className="t-yan">—</span>) },
    { k: "termin", ad: "Termin", bas: bas("termin", "Termin"), en: "110px", hucre: (x) => <Termin x={x} /> },
    { k: "is", ad: "", en: "116px", hucre: (x) => <span className="flex justify-end"><HizliDugme x={hizli(x)} degistirir={degistirir} /></span> },
  ];
  const suzSayi = [p.sor && p.sor !== "hepsi" && p.sor !== ben?.ad, p.teslim, p.yil, p.kat, p.il].filter(Boolean).length;
  const listeAd = p.eksik === "termin" ? "Termini yazılmamış işler" : p.asama ? `${asamaAd(p.asama)} aşamasındakiler` : p.gecik === "1" ? "Termini geçenler" : p.senden === "1" ? "Senden bekleyenler" : q ? "Arama sonucu" : sor && sor === ben?.ad ? "Bütün işlerin" : "Bütün açık işler";

  return (
    <>
      <SayfaBasi baslik="Satış" alt={adimN ? `${alan.length} açık iş var, ${adimN} tanesi satıştan bir adım bekliyor.` : `${alan.length} açık iş var. Satıştan bekleyen adım yok.`} />
      {p.kayit ? <p role="status" className="mb-3 rounded-lg bg-done-soft px-4 py-3 text-done"><b className="font-semibold">{p.kayit}</b> taslak olarak kaydedildi.{p.uyari ? ` Not: ${p.uyari}.` : ""}</p> : null}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form action="/satis" role="search" className="relative w-full md:w-80">
          {[["asama", p.asama], ["gecik", p.gecik], ["eksik", p.eksik], ["ekip", p.ekip], ["kat", p.kat], ["sor", p.sor], ["teslim", p.teslim], ["yil", p.yil], ["il", p.il], ["ilce", p.ilce]].map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input name="q" key={p.q} type="search" defaultValue={p.q ?? ""} aria-label="Listede ara" placeholder="İstasyon, sipariş no, il" className="h-11 w-full rounded-md border border-border bg-card pr-10 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:h-10 md:text-sm [&::-webkit-search-cancel-button]:hidden" />
          {p.q ? <Link href={git({ q: undefined })} aria-label="Aramayı temizle" className="absolute inset-y-0 right-0 grid w-10 place-items-center"><X className="size-4" aria-hidden /></Link> : null}
        </form>
        {benimVar ? <nav aria-label="Kimin işleri" className="anahtar max-md:flex-1"><Link href={git({ sor: ben!.ad })} aria-current={sor === ben!.ad ? "true" : undefined} className="anahtar-oge justify-center max-md:flex-1">Benim işlerim</Link><Link href={git({ sor: "hepsi" })} aria-current={!sor ? "true" : undefined} className="anahtar-oge justify-center max-md:flex-1">Herkes</Link></nav> : null}
        <Acilir ikon={Funnel} etiket="Süzgeç" sayi={suzSayi} genis>
          <form action="/satis" className="grid grid-cols-2 gap-2">
            {[["asama", p.asama], ["gecik", p.gecik], ["senden", p.senden], ["eksik", p.eksik], ["ekip", p.ekip], ["kat", p.kat], ["sor", p.sor], ["teslim", p.teslim], ["yil", p.yil], ["q", p.q]].map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
            {[["il", "İl", "Tüm iller", iller, p.il ?? ""], ["ilce", "İlçe", p.il ? "Tüm ilçeler" : "Önce il seç", ilceler, p.il ? p.ilce ?? "" : ""]].map(([k, ad, bos, V, d]) => (
              <OtoSec key={k as string} name={k as string} deger={d as string} etiket={ad as string} sifirla={k === "il" ? "ilce" : undefined} className="h-10 min-w-0 rounded-md border border-input bg-card px-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm"><option value="">{bos as string}</option>{(V as string[]).map((i) => <option key={i} value={i}>{baslik(i)}</option>)}</OtoSec>))}
          </form>
          <SuzgecGrubu ad="Kategori" secenek={[{ href: git({ kat: undefined }), ad: "Hepsi", secili: !p.kat }, ...kategoriler.map((k) => ({ href: git({ kat: k }), ad: k, secili: p.kat === k }))]} />
          <SuzgecGrubu ad="Teslim şekli" secenek={[{ href: git({ teslim: undefined }), ad: "Hepsi", secili: !p.teslim }, ...Object.entries(TESLIM_AD).map(([k, ad]) => ({ href: git({ teslim: k }), ad, secili: p.teslim === k }))]} />
          {kisiler.length ? <SuzgecGrubu ad="Sorumlu" secenek={[{ href: git({ sor: "hepsi" }), ad: "Herkes", secili: !sor }, ...kisiler.map((k) => ({ href: git({ sor: k }), ad: baslik(k), secili: sor === k })), { href: git({ sor: "-" }), ad: "Atanmamış", secili: sor === "-" }]} /> : null}
          {yillar.length > 1 ? <SuzgecGrubu ad="Sipariş yılı" secenek={[{ href: git({ yil: undefined }), ad: "Hepsi", secili: !p.yil }, ...yillar.map((y) => ({ href: git({ yil: y }), ad: y, secili: p.yil === y }))]} /> : null}
        </Acilir>
        {p.il ? <SuzgecEtiketi href={git({ il: undefined, ilce: undefined })}>{baslik(p.il)}{p.ilce ? ` / ${baslik(p.ilce)}` : ""}</SuzgecEtiketi> : null}
        {p.kat ? <SuzgecEtiketi href={git({ kat: undefined })}>{p.kat}</SuzgecEtiketi> : null}
        {p.teslim ? <SuzgecEtiketi href={git({ teslim: undefined })}>{TESLIM_AD[p.teslim] ?? p.teslim}</SuzgecEtiketi> : null}
        {p.yil ? <SuzgecEtiketi href={git({ yil: undefined })}>{p.yil}</SuzgecEtiketi> : null}
        {p.ekip === "yok" ? <SuzgecEtiketi href={git({ ekip: undefined })}>Ekibi olmayanlar</SuzgecEtiketi> : null}
        {p.eksik === "termin" ? <SuzgecEtiketi href={git({ eksik: undefined })}>Termini yazılmamış</SuzgecEtiketi> : null}
        {sor && sor !== ben?.ad ? <SuzgecEtiketi href={git({ sor: "hepsi" })}>Sorumlu: {sor === "-" ? "Atanmamış" : baslik(sor)}</SuzgecEtiketi> : null}
      </div>

      {!suzgecli && (adimlar.length || haber.length) ? (
        <div className={cn("mb-3 grid grid-cols-1 items-start gap-3", adimlar.length && haber.length && "lg:grid-cols-2")}>
          {adimlar.length ? (
            <section aria-label="Satıştan bekleyen" className={KUTU}><div className="flex items-baseline justify-between border-b border-border bg-tile px-3.5 py-2"><h2>{sor && sor === ben?.ad ? "Senden bekleyen" : "Satıştan bekleyen"}</h2><span className="t-kucuk">{adimN} iş</span></div>
              <ul className="divide-y divide-(--satir-cizgi)">{adimlar.map((a) => (
                <li key={a.ad} className="flex items-center gap-3 px-3.5 py-2.5"><b className="sayi min-w-9 text-2xl font-semibold">{a.L.length}</b><span className="min-w-0 flex-1"><span className="block font-medium">{a.ad}</span><span className="line-clamp-2 t-kucuk">{a.L.slice(0, 2).map((x) => kisaAd(x.bayi)).join(", ")}{a.L.length > 2 ? ` ve ${a.L.length - 2} iş daha` : ""}</span></span>
                  <Link href={a.L.length === 1 ? `${a.tek}${a.L[0].siparis_id}` : a.href} className={DUGME}>{a.dugme}<span className="sr-only">: {a.ad}</span></Link></li>))}</ul></section>) : null}
          {haber.length ? (
            <section aria-label="Yeni haberler" className={KUTU}><div className="flex items-baseline justify-between border-b border-border bg-tile px-3.5 py-2"><h2>{pzt ? "Cumadan beri" : "Dünden beri"}</h2><span className="t-kucuk">{haber.length} haber</span></div>
              <ul className="max-h-[420px] divide-y divide-(--satir-cizgi) overflow-y-auto">{haber.slice(0, 30).map(({ x, n, yazi }) => (
                <li key={x.siparis_id} className="flex items-center gap-3 px-3.5 py-2.5"><span className="min-w-0 flex-1"><Link href={`/siparis/${x.siparis_id}`} className="font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">{kisaAd(x.bayi)}</Link><span className="block text-muted-foreground">{yazi}</span></span>
                  {n === 0 ? <Link href={`/hakedis/${x.siparis_id}`} className={DUGME}>Hakediş<span className="sr-only">: {x.no}</span></Link> : <HizliDugme x={hizli(x)} degistirir={degistirir} className={DUGME}>Bayiye yaz<span className="sr-only">: {x.no}</span></HizliDugme>}</li>))}</ul></section>) : null}
        </div>
      ) : null}

      <nav aria-label="Aşama" className="mb-3 flex flex-wrap gap-2">
        {[["", "Tümü", kat.length] as const, ...ASAMALAR.map(([k]) => [k, asamaAd(k), kat.filter((x) => x.asama === k).length] as const).filter(([k, , n]) => n || p.asama === k)].map(([k, ad, n]) => { const s = (p.asama ?? "") === k && p.gecik !== "1" && p.senden !== "1"; return (
          <Link key={k} href={git({ asama: k || undefined, gecik: undefined, senden: undefined })} aria-current={s ? "true" : undefined} className={CIP}>{k ? <i aria-hidden className="size-2.5 rounded-[2px]" style={{ background: ASAMA_RENK[k] }} /> : null}{ad} <b className="sayi font-semibold">{n}</b></Link>); })}
        {kat.some(gec) || p.gecik === "1" ? <Link href={git({ gecik: p.gecik === "1" ? undefined : "1", senden: undefined })} aria-current={p.gecik === "1" ? "true" : undefined} className={cn(CIP, "text-late")}><TriangleAlert className="size-4" aria-hidden />Termini geçen <b className="sayi font-semibold">{kat.filter(gec).length}</b></Link> : null}
        {p.senden === "1" ? <Link href={git({ senden: undefined })} aria-current="true" className={CIP}>Senden bekleyen <b className="sayi font-semibold">{kat.filter(sendenMi).length}</b></Link> : null}
      </nav>

      <section aria-label={listeAd}>
        <div className="mb-2 flex items-baseline gap-2 px-0.5"><h2>{listeAd}</h2><span className="t-kucuk">{L.length} iş</span></div>
        <div className="max-md:hidden"><Tablo ad="Açık siparişler" sutunlar={sutunlar} satirlar={gorunen} anahtar={(x) => x.siparis_id} enAz={880} href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })}
          bos={p.gecik === "1" ? "Termini geçen iş yok." : q ? "Aramaya uyan iş yok." : p.asama ? `${asamaAd(p.asama)} aşamasında iş yok.` : "Açık iş yok. Yeni Kayıt ile iş aç."} /></div>
        {/* Telefon: satıra dokununca hızlı pencere açılır. */}
        <ul className={cn(KUTU, "divide-y divide-(--satir-cizgi) md:hidden")}>
          {gorunen.map((x) => (
            <li key={x.siparis_id}><HizliDugme x={hizli(x)} degistirir={degistirir} className="flex w-full items-start gap-3 px-3.5 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
              <span className="min-w-0 flex-1"><span className="block font-medium">{kisaAd(x.bayi)}</span><span className="block t-kucuk"><span className="sayi text-primary">{x.no}</span>{x.il ? ` · ${baslik(x.il)}` : ""}</span><span className="mt-1 block"><Nerede x={x} /></span></span>
              <span className="shrink-0 text-right"><Termin x={x} /></span><ChevronRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /></HizliDugme></li>))}
          {!gorunen.length ? <li className="px-4 py-10 text-center text-muted-foreground">Bu süzgece uyan iş yok.</li> : null}
        </ul>
        <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: n > 1 ? String(n) : undefined })} />
      </section>
    </>
  );
}
const CIP = "dugme inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy aria-[current]:border-foreground aria-[current]:shadow-[inset_0_0_0_1px_var(--foreground)] max-md:min-h-11";

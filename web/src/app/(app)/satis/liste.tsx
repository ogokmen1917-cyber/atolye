
import Link from "next/link";
import { OtoSec } from "@/components/oto-sec";
import { ArrowRight, ChevronRight, Funnel, Paperclip, Search, TriangleAlert, UserX, X } from "lucide-react";
import { ASAMA_IKON, nerede } from "@/components/is-satiri";
import { Acilir, Etiket, KatIkon, SayfaBasi, Sayfalama, SiraBasligi, SuzgecEtiketi, SuzgecGrubu } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { adres } from "@/lib/liste";
import { ASAMALAR, ASAMA_AD, ASAMA_RENK, IS_SUTUN, baslik, bugunTr, durum, kalanGun, katHex, kisaAd, sendenMi, tarih, type Is } from "@/lib/satis";
import { AsamaCizgi, KategoriKartlari } from "./kartlar";
import { PARA, paraYaz, sayidan } from "@/lib/para";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export type Sorgu = Promise<{ kayit?: string; uyari?: string; q?: string; il?: string; ilce?: string; teslim?: string; yil?: string; asama?: string; gecik?: string; senden?: string; ekip?: string; kat?: string; sor?: string; sira?: string; yon?: string; sayfa?: string }>;
const SAYFA = 20;
/** Kategoriye göre gruplu görünümde her kategoriden ilk kaç iş görünür; gerisi kategori seçilince gelir. */
const GRUP_ILK = 5;
/** Tablodaki bir satır: iş, yanında sipariş tarihi, kalem ve doküman sayısı. */
type Satir = Is & { tarih: string | null; kalem: number; dokuman: number; yer?: string };
/** Kapalı siparişte gösterilenler: hakedişin kapanışı, faturası ve müşterinin garanti süresi. */
type Kapanis = { siparis_id: number; tutar: number | null; fatura_no: string | null; gonderildi_at: string | null; odendi_at: string | null };
const TESLIM_AD: Record<string, string> = { montajli: "Montajlı", kargo: "Kargo", fabrika: "Fabrika Teslim" };
const SIRA = {
  termin: (x: Satir) => x.termin ?? "9999", no: (x: Satir) => x.no, ad: (x: Satir) => kisaAd(x.bayi), il: (x: Satir) => x.il ?? "",
  tarih: (x: Satir) => x.tarih ?? "", kalem: (x: Satir) => String(x.kalem).padStart(6, "0"),
} as const;
type SiraK = keyof typeof SIRA;

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
/** `kapali`: tamamlanan işler (Kapalı Siparişler); değilse devam edenler (Açık Siparişler). */
export async function SiparisListesi({ sp, kapali }: { sp: Sorgu; kapali?: boolean }) {
  const p = await sp;
  const taban = kapali ? "/kapali" : "/satis";
  const sb = await sunucuSb();
  const tamam = !!kapali;
  const [isler, S, B, K, D, H] = await Promise.all([
    hepsi<Is>((s) => (tamam ? s.from("satis_liste").select(IS_SUTUN).eq("asama", "tamam") : s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)")).order("siparis_id"), sb),
    hepsi<{ id: number; siparis_tarihi: string | null; olusturma: string | null; sorumlu: { ad: string } | null; musteri: { garanti_yil: number | null } | null }>((s) => s.from("siparis").select("id,siparis_tarihi,olusturma,sorumlu:kisi!siparis_sorumlu_id_fkey(ad),musteri:musteri!siparis_fatura_musteri_id_fkey(garanti_yil)").order("id"), sb),
    hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("kalem").select("id,siparis_id").order("id"), sb),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("dosya").select("id,siparis_id").order("id"), sb),
    // Hakediş yalnız yönetici ve satışa açık; diğer rollerde boş döner ve sütunlar "—" gösterir.
    tamam ? hepsi<Kapanis>((s) => s.from("hakedis").select("siparis_id,tutar,fatura_no,gonderildi_at,odendi_at").order("id"), sb) : Promise.resolve([] as Kapanis[]),
  ]);
  const hk = new Map(H.map((h) => [h.siparis_id, h]));
  /** Kapanış: hakedişin ödendiği gün, yoksa gönderildiği gün. */
  const kapanis = (sid: number) => { const h = hk.get(sid); return (h?.odendi_at ?? h?.gonderildi_at)?.slice(0, 10) ?? null; };
  // Üretimdeki işin en çok açık adımı olan bölümü; başka bölümler de varsa sayısı eklenir.
  const yer = new Map<number, string>();
  for (const [sid, L] of Map.groupBy(B, (b) => b.siparis_id)) {
    const ilk = [...L].sort((a, b) => b.adim - a.adim)[0];
    yer.set(sid, baslik(ilk.ad) + (L.length > 1 ? ` +${L.length - 1}` : ""));
  }
  const say = (L: { siparis_id: number }[]) => { const m = new Map<number, number>(); for (const x of L) m.set(x.siparis_id, (m.get(x.siparis_id) ?? 0) + 1); return m; };
  const kalem = say(K), dokuman = say(D), sip = new Map(S.map((x) => [x.id, x]));
  const tum: Satir[] = isler.map((x) => { const s = sip.get(x.siparis_id); return { ...x, tarih: s?.siparis_tarihi ?? s?.olusturma?.slice(0, 10) ?? null, kalem: kalem.get(x.siparis_id) ?? 0, dokuman: dokuman.get(x.siparis_id) ?? 0, yer: yer.get(x.siparis_id) }; });

  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  // Sorumlu süzgeci: "-" atanmamış işleri gösterir. Kimseye iş atanmadıysa süzgeç hiç görünmez.
  const kimde = (x: Is) => sip.get(x.siparis_id)?.sorumlu?.ad ?? "";
  const kisiler = [...new Set(tum.map(kimde).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const sira: SiraK = p.sira && p.sira in SIRA ? (p.sira as SiraK) : "termin";
  const azalan = p.yon === "azalan";
  const q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const iller = [...new Set(tum.map((x) => x.il).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, "tr"));
  const ilceler = p.il ? [...new Set(tum.filter((x) => x.il === p.il).map((x) => x.ilce).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, "tr")) : [];
  const yillar = [...new Set(tum.map((x) => x.tarih?.slice(0, 4)).filter((v): v is string => !!v))].sort().reverse();
  const kat = tum.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (!p.sor || (p.sor === "-" ? !kimde(x) : kimde(x) === p.sor))
    && (p.ekip !== "yok" || !x.montaj_ekip) && (!p.il || (x.il === p.il && (!p.ilce || x.ilce === p.ilce))) && (!p.teslim || x.teslim === p.teslim) && (!p.yil || x.tarih?.startsWith(p.yil)) && (!q || `${x.no} ${x.bayi} ${x.il ?? ""}`.toLocaleLowerCase("tr").includes(q)));
  // Açık siparişlerde kategori seçilmemişse liste kategoriye göre gruplanır; grubun içinde seçilen sıralama geçer.
  const grupla = !tamam && !p.kat && !p.sira;
  const katSayi = new Map(kategoriler.map((k) => [k, tum.filter((x) => (x.kategori ?? "Diğer") === k).length]));
  const katSira = (x: Is) => -(katSayi.get(x.kategori ?? "Diğer") ?? 0);
  const gec = (x: Is) => { const g = kalanGun(x.termin, bugunTr()); return x.asama !== "hakedis" && g !== null && g < 0; };
  const L = kat.filter((x) => (!p.asama || x.asama === p.asama) && (p.gecik !== "1" || gec(x)) && (p.senden !== "1" || sendenMi(x))).sort((a, b) => (grupla ? katSira(a) - katSira(b) : 0) || SIRA[sira](a).localeCompare(SIRA[sira](b), "tr", { numeric: true }) * (azalan ? -1 : 1) || a.siparis_id - b.siparis_id);
  // Gruplu görünüm: her kategoriden en yakın terminli ilk işler. Uzun liste yerine kategorinin tamamı başlıktaki bağlantıyla açılır.
  const ozetL = grupla ? [...new Set(L.map((x) => x.kategori ?? "Diğer"))].flatMap((k) => L.filter((x) => (x.kategori ?? "Diğer") === k).slice(0, GRUP_ILK)) : L;
  const git = (d: Record<string, string | undefined>) => adres(taban, { asama: p.asama, gecik: p.gecik, senden: p.senden, ekip: p.ekip, kat: p.kat, sor: p.sor, q: p.q, il: p.il, ilce: p.il ? p.ilce : undefined, teslim: p.teslim, yil: p.yil, sira: p.sira, yon: p.yon, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const bugun = bugunTr();
  const bas = (k: SiraK, ad: string) => <SiraBasligi href={git({ sira: k === "termin" && sira === k && !azalan ? undefined : k, yon: sira === k && !azalan ? "azalan" : undefined })} yon={sira === k ? (azalan ? "azalan" : "artan") : null}>{ad}</SiraBasligi>;

  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "no", ad: "Sip No", bas: bas("no", "Sip No"), en: "104px", tip: "sip", hucre: (x) => x.no },
    { k: "ad", ad: "Sipariş Adı", bas: bas("ad", "Sipariş Adı"), en: "minmax(180px,1.2fr)", hucre: (x) => <span className="block truncate font-medium" title={baslik(x.bayi)}>{kisaAd(x.bayi)}</span> },
    { k: "il", ad: "İl", bas: bas("il", "İl"), en: "112px", hucre: (x) => <span className="block truncate text-sm">{baslik(x.il) || "—"}</span> },
    { k: "kalem", ad: "Adet", bas: bas("kalem", "Adet"), en: "92px", hucre: (x) => <span className="text-sm whitespace-nowrap"><span className="sayi font-medium">{x.kalem}</span> kalem</span> },
    { k: "dok", ad: "Doküman", en: "84px", hucre: (x) => x.dokuman ? <span className="inline-flex items-center gap-1 text-sm"><Paperclip className="size-4 text-navy" aria-hidden /><span className="sayi">{x.dokuman}</span></span> : <span className="t-yan">Yok</span> },
    { k: "tarih", ad: "Sip. Tarihi", bas: bas("tarih", "Sip. Tarihi"), en: "104px", hucre: (x) => <span className="sayi text-sm">{tarih(x.tarih) ?? "—"}</span> },
    { k: "termin", ad: "Termin", bas: bas("termin", "Termin"), en: "124px", hucre: (x) => {
      const g = x.asama === "hakedis" || tamam ? null : kalanGun(x.termin, bugun);
      return x.termin ? <span className="whitespace-nowrap"><span className="sayi text-sm font-medium">{tarih(x.termin)}</span>{g !== null ? <span className={cn("block t-kucuk", g < 0 ? "text-late" : g <= 3 ? "text-warn" : "text-muted-foreground")}>{g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>;
    } },
    { k: "durum", ad: "Güncel Durum", en: "minmax(190px,auto)", hucre: (x) => { const e = durum(x), n = nerede(x, x.yer); return <span className="flex min-w-0 items-center gap-2"><Etiket ton={e.ton}>{e.ad}</Etiket>{n ? <span className="truncate t-yan" title={n}>{n}</span> : x.asama === "uretim" || x.asama === "sevk" ? <span className="sayi t-yan">{x.parca_hazir ?? 0}/{x.parca_toplam ?? 0}</span> : null}</span>; } },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];
  if (!tamam) {
    const harf = (ad: string) => ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
    sutunlar.splice(0, sutunlar.length,
      { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "4px", hucre: (x) => <i role="img" aria-label={x.kategori ?? "Diğer"} className="absolute inset-y-0 left-0 w-1" style={{ background: katHex(x.kategori) }} /> },
      { k: "no", ad: "Sip No", bas: bas("no", "Sip No"), en: "104px", tip: "sip", hucre: (x) => x.no },
      { k: "ad", ad: "Bayi", bas: bas("ad", "Bayi"), en: "minmax(200px,1.4fr)", hucre: (x) => <span className="block min-w-0"><span className="block truncate font-medium" title={baslik(x.bayi)}>{kisaAd(x.bayi)}</span><span className="block truncate t-yan">{baslik(x.il) || "İl yok"}</span></span> },
      { k: "kalem", ad: "Kalem", bas: bas("kalem", "Kalem"), en: "64px", tip: "sayi", hucre: (x) => x.kalem },
      { k: "asama", ad: "Aşama", en: "196px", hucre: (x) => <AsamaCizgi asama={x.asama} gecikti={gec(x)} /> },
      { k: "sor", ad: "Sorumlu", en: "72px", hucre: (x) => { const a = kimde(x); return a ? <span title={baslik(a)} className="grid size-8 place-items-center rounded-full bg-navy-soft text-xs font-semibold text-foreground">{harf(a)}</span> : <span className="t-yan">—</span>; } },
      sutunlar.find((c) => c.k === "termin")!,
      { ...sutunlar.find((c) => c.k === "durum")!, ad: "Durum" },
      sutunlar.find((c) => c.k === "ok")!,
    );
  }
  if (tamam) {
    const garanti = (x: Satir) => { const y = sip.get(x.siparis_id)?.musteri?.garanti_yil, k = kapanis(x.siparis_id); if (!y || !k) return null; const d = new Date(k + "T00:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + y); return { y, bitis: d.toISOString().slice(0, 10) }; };
    const yeni: Sutun<Satir>[] = [
      { k: "kapanis", ad: "Kapanış", en: "104px", hucre: (x) => <span className="sayi text-sm">{tarih(kapanis(x.siparis_id)) ?? "—"}</span> },
      { k: "fatura", ad: "Fatura", en: "minmax(150px,auto)", hucre: (x) => { const h = hk.get(x.siparis_id); const t = sayidan(h?.tutar, PARA); return h ? <span className="block min-w-0"><span className="block truncate text-sm">{h.fatura_no || "No girilmedi"}</span>{t ? <span className="sayi block t-kucuk">{paraYaz(t)}</span> : null}</span> : <span className="t-yan">—</span>; } },
      { k: "garanti", ad: "Garanti", en: "124px", hucre: (x) => { const g = garanti(x); if (!g) return <span className="t-yan">—</span>; const bitti = g.bitis < bugun; const kalan = Math.round((Date.parse(g.bitis) - Date.parse(bugun)) / 864e5); const yakin = !bitti && kalan <= 60; return <span className="whitespace-nowrap"><span className={cn("sayi text-sm", bitti && "text-muted-foreground")}>{tarih(g.bitis)}</span><span className={cn("block t-kucuk", yakin && "font-medium text-warn")}>{bitti ? "bitti" : yakin ? `${kalan} gün kaldı` : `${g.y} yıl`}</span></span>; } },
    ];
    sutunlar.splice(sutunlar.findIndex((c) => c.k === "termin"), 2, ...yeni);
  }

  return (
    <>
      <SayfaBasi baslik={tamam ? "Kapalı Siparişler" : "Açık Siparişler"} alt={tamam ? `${tum.length} tamamlanan iş${L.length !== tum.length ? ` · ${L.length} gösteriliyor` : ""}` : `${tum.length} aktif iş${L.length !== tum.length ? ` · ${L.length} gösteriliyor` : ""}`}>
        <form action={taban} role="search" className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">
          {[["asama", p.asama], ["gecik", p.gecik], ["ekip", p.ekip], ["kat", p.kat], ["sor", p.sor], ["teslim", p.teslim], ["yil", p.yil], ["sira", p.sira], ["yon", p.yon]].map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
          <div className="relative min-w-0 max-sm:basis-full">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input name="q" defaultValue={p.q ?? ""} aria-label="Listede ara" placeholder="Sip No, Sipariş Adı" className="h-10 w-full rounded-md bg-yuz pr-3 pl-10 sm:w-48 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
          </div>
          <OtoSec name="il" deger={p.il ?? ""} etiket="İl" sifirla="ilce" className="h-10 max-w-32 rounded-md bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy">
            <option value="">Tüm İller</option>{iller.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
          </OtoSec>
          <OtoSec name="ilce" deger={p.il ? p.ilce ?? "" : ""} etiket="İlçe" className={cn("h-10 max-w-36 rounded-md bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", !p.il && "text-muted-foreground")}>
            <option value="">{p.il ? "Tüm İlçeler" : "Önce il seç"}</option>{ilceler.map((i) => <option key={i} value={i}>{baslik(i)}</option>)}
          </OtoSec>
          <button type="submit" className="h-10 rounded-md bg-navy px-4 text-sm font-medium text-white">Ara</button>
        </form>
        <Acilir ikon={Funnel} etiket="Süzgeç" sayi={(p.sor ? 1 : 0) + (p.teslim ? 1 : 0) + (p.yil ? 1 : 0)} genis>
          <SuzgecGrubu ad="Teslim Şekli" secenek={[{ href: git({ teslim: undefined }), ad: "Hepsi", secili: !p.teslim }, ...Object.entries(TESLIM_AD).map(([k, ad]) => ({ href: git({ teslim: k }), ad, secili: p.teslim === k }))]} />
          {yillar.length > 1 ? <SuzgecGrubu ad="Sipariş Yılı" secenek={[{ href: git({ yil: undefined }), ad: "Hepsi", secili: !p.yil }, ...yillar.map((y) => ({ href: git({ yil: y }), ad: y, secili: p.yil === y }))]} /> : null}
          {kisiler.length ? <SuzgecGrubu ad="Sorumlu" secenek={[{ href: git({ sor: undefined }), ad: "Herkes", secili: !p.sor }, ...kisiler.map((k) => ({ href: git({ sor: k }), ad: baslik(k), secili: p.sor === k })), { href: git({ sor: "-" }), ad: "Atanmamış", secili: p.sor === "-" }]} /> : null}
        </Acilir>
      </SayfaBasi>
      {p.kayit ? (
        <p role="status" className="mb-4 rounded-xl bg-done-soft px-4 py-3 text-sm text-done">
          <b className="font-semibold">{p.kayit}</b> taslak olarak kaydedildi.{p.uyari ? ` Not: ${p.uyari}.` : ""}
        </p>
      ) : null}

      {!tamam ? <KategoriKartlari kartlar={kategoriler.map((k) => { const I = tum.filter((x) => (x.kategori ?? "Diğer") === k); return { ad: k, renk: katHex(k), href: git({ kat: p.kat === k ? undefined : k, sayfa: undefined }), secili: p.kat === k, sayi: I.length, gecikti: I.filter(gec).length, asama: ASAMALAR.map(([a, ad]) => ({ ad, renk: ASAMA_RENK[a], n: I.filter((x) => x.asama === a).length })) }; })}
        hepsi={{ href: git({ kat: undefined, sayfa: undefined }), secili: !p.kat, sayi: tum.length, gecikti: tum.filter(gec).length }} /> : null}
      {!tamam ? (
        <nav aria-label="Aşama" className="anahtar mb-3">
          {[["", "Tümü"] as [string, string], ...ASAMALAR].map(([k, ad]) => {
            const n = k ? kat.filter((x) => x.asama === k).length : kat.length, secili = (p.asama ?? "") === k, Ikon = ASAMA_IKON[k];
            return (
              <Link key={k} href={git({ asama: k || undefined })} aria-current={secili ? "true" : undefined}
                className={cn("anahtar-oge", !n && "opacity-50")}>
                {Ikon ? <Ikon className="size-4" aria-hidden /> : null}{ad}
                <span className="sayi text-xs opacity-60">{n}</span>
              </Link>
            );
          })}
          {kat.some(sendenMi) || p.senden === "1" ? (
            <Link href={git({ senden: p.senden === "1" ? undefined : "1" })} aria-current={p.senden === "1" ? "true" : undefined} className="anahtar-oge text-warn">
              Senden Bekleyen<span className="sayi text-xs opacity-60">{kat.filter(sendenMi).length}</span>
            </Link>
          ) : null}
          {kat.some(gec) || p.gecik === "1" ? (
            <Link href={git({ gecik: p.gecik === "1" ? undefined : "1" })} aria-current={p.gecik === "1" ? "true" : undefined} className="anahtar-oge text-late">
              <TriangleAlert className="size-4" aria-hidden />Geciken<span className="sayi text-xs opacity-60">{kat.filter(gec).length}</span>
            </Link>
          ) : null}
          {p.ekip === "yok" ? (
            <Link href={git({ ekip: undefined })} aria-label="Ekipsiz süzgecini kaldır" className="anahtar-oge text-late">
              <UserX className="size-4" aria-hidden />Ekipsiz<X className="size-3.5 opacity-70" aria-hidden />
            </Link>
          ) : null}
        </nav>
      ) : null}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Kategori" className={cn("flex flex-wrap items-center gap-1.5", !tamam && "hidden")}>
          {kategoriler.map((k) => (
            <Link key={k} href={git({ kat: p.kat === k ? undefined : k })} aria-current={p.kat === k ? "true" : undefined}
              className={cn("flex h-8 items-center gap-1.5 rounded-md py-1 pr-3 pl-1 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", p.kat === k ? "bg-navy-soft font-medium text-foreground" : "text-muted-foreground hover:bg-yuz")}>
              <KatIkon kat={k} kucuk />{k} <span className="sayi">{tum.filter((x) => (x.kategori ?? "Diğer") === k).length}</span>
            </Link>
          ))}
        </div>
        {p.q ? <SuzgecEtiketi href={git({ q: undefined })}>Arama: {p.q}</SuzgecEtiketi> : null}
        {p.il ? <SuzgecEtiketi href={git({ il: undefined, ilce: undefined })}>{baslik(p.il)}</SuzgecEtiketi> : null}
        {p.il && p.ilce ? <SuzgecEtiketi href={git({ ilce: undefined })}>{baslik(p.ilce)}</SuzgecEtiketi> : null}
        {p.teslim ? <SuzgecEtiketi href={git({ teslim: undefined })}>{TESLIM_AD[p.teslim] ?? p.teslim}</SuzgecEtiketi> : null}
        {p.yil ? <SuzgecEtiketi href={git({ yil: undefined })}>{p.yil}</SuzgecEtiketi> : null}
        {p.sor ? <SuzgecEtiketi href={git({ sor: undefined })}>Sorumlu: {p.sor === "-" ? "Atanmamış" : baslik(p.sor)}</SuzgecEtiketi> : null}
      </div>

      <Tablo ad={tamam ? "Kapalı siparişler" : "Açık siparişler"} sutunlar={sutunlar} satirlar={grupla ? ozetL : L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={tamam ? 1120 : 980}
        grup={grupla ? (x) => x.kategori ?? "Diğer" : undefined}
        grupSayi={(g) => { const I = L.filter((x) => (x.kategori ?? "Diğer") === g); const n = I.filter(gec).length; return <><span className="rozet bg-card px-1.5 py-0.5"><span className="sayi">{I.length}</span> sipariş</span>{n ? <span className="rozet bg-card px-1.5 py-0.5 text-late"><span className="sayi">{n}</span> gecikti</span> : null}</>; }}
        grupRenk={grupla ? (g) => katHex(g) : undefined}
        grupSag={grupla ? (g) => { const n = L.filter((x) => (x.kategori ?? "Diğer") === g).length; return n > GRUP_ILK
          ? <><span className="t-etiket max-md:hidden">İlk {GRUP_ILK} görünüyor</span><Link href={git({ kat: g, sayfa: undefined })} aria-label={`${g}: tümünü göster`} className="inline-flex h-8 items-center gap-1.5 bg-card px-3 text-xs font-medium tracking-[0.045em] uppercase ring-1 ring-border ring-inset outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-navy">Tümünü Göster <ArrowRight className="size-3.5" aria-hidden /></Link></>
          : <span className="t-etiket">Hepsi görünüyor</span>; } : undefined}
        grupAlt={grupla ? (g) => { const n = L.filter((x) => (x.kategori ?? "Diğer") === g).length - GRUP_ILK; return n > 0
          ? <><span><span className="sayi">{n}</span> sipariş daha var</span><Link href={git({ kat: g, sayfa: undefined })} className="relative z-10 inline-flex items-center gap-1.5 font-medium text-foreground underline underline-offset-4 outline-none hover:text-navy focus-visible:ring-2 focus-visible:ring-navy">{g}: tümünü göster <ArrowRight className="size-3.5" aria-hidden /></Link></>
          : null; } : undefined}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })}
        bos={p.gecik === "1" ? "Termini geçen iş yok." : p.asama ? `${ASAMA_AD[p.asama] ?? p.asama} aşamasında iş yok. Başka bir aşama seç.` : tamam ? "Tamamlanan iş yok. Hakedişi kapanan işler burada birikir." : "Aktif iş yok. Yeni Kayıt ile iş aç."} />
      {grupla ? null : <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />}
    </>
  );
}


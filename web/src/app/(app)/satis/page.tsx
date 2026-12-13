import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Funnel, Paperclip } from "lucide-react";
import { ASAMA_IKON, nerede } from "@/components/is-satiri";
import { Acilir, Etiket, KatIkon, SayfaBasi, Sayfalama, SiraBasligi, SuzgecEtiketi, SuzgecGrubu } from "@/components/parca";
import { Tablo, type Sutun } from "@/components/tablo";
import { adres } from "@/lib/liste";
import { ASAMALAR, ASAMA_AD, IS_SUTUN, baslik, bugunTr, durum, kalanGun, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Açık Siparişler · AtOlye 2.0" };
type Sorgu = Promise<{ kayit?: string; uyari?: string; durum?: string; asama?: string; kat?: string; sor?: string; sira?: string; yon?: string; sayfa?: string }>;
const SAYFA = 20;
/** Tablodaki bir satır: iş, yanında sipariş tarihi, kalem ve doküman sayısı. */
type Satir = Is & { tarih: string | null; aciklama: string | null; kalem: number; dokuman: number; yer?: string };
const SIRA = {
  termin: (x: Satir) => x.termin ?? "9999", no: (x: Satir) => x.no, ad: (x: Satir) => kisaAd(x.bayi), il: (x: Satir) => x.il ?? "",
  tarih: (x: Satir) => x.tarih ?? "", kalem: (x: Satir) => String(x.kalem).padStart(6, "0"),
} as const;
type SiraK = keyof typeof SIRA;

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
async function Liste({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const tamam = p.durum === "tamam";
  const [isler, S, B, K, D] = await Promise.all([
    hepsi<Is>((s) => (tamam ? s.from("satis_liste").select(IS_SUTUN).eq("asama", "tamam") : s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)")).order("siparis_id"), sb),
    hepsi<{ id: number; siparis_tarihi: string | null; olusturma: string | null; aciklama?: string | null; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,siparis_tarihi,olusturma,aciklama,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").order("id"), sb),
    hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("kalem").select("id,siparis_id").order("id"), sb),
    hepsi<{ id: number; siparis_id: number }>((s) => s.from("dosya").select("id,siparis_id").order("id"), sb),
  ]);
  // Üretimdeki işin en çok açık adımı olan bölümü; başka bölümler de varsa sayısı eklenir.
  const yer = new Map<number, string>();
  for (const [sid, L] of Map.groupBy(B, (b) => b.siparis_id)) {
    const ilk = [...L].sort((a, b) => b.adim - a.adim)[0];
    yer.set(sid, baslik(ilk.ad) + (L.length > 1 ? ` +${L.length - 1}` : ""));
  }
  const say = (L: { siparis_id: number }[]) => { const m = new Map<number, number>(); for (const x of L) m.set(x.siparis_id, (m.get(x.siparis_id) ?? 0) + 1); return m; };
  const kalem = say(K), dokuman = say(D), sip = new Map(S.map((x) => [x.id, x]));
  const tum: Satir[] = isler.map((x) => { const s = sip.get(x.siparis_id); return { ...x, tarih: s?.siparis_tarihi ?? s?.olusturma?.slice(0, 10) ?? null, aciklama: s?.aciklama ?? null, kalem: kalem.get(x.siparis_id) ?? 0, dokuman: dokuman.get(x.siparis_id) ?? 0, yer: yer.get(x.siparis_id) }; });

  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  // Sorumlu süzgeci: "-" atanmamış işleri gösterir. Kimseye iş atanmadıysa süzgeç hiç görünmez.
  const kimde = (x: Is) => sip.get(x.siparis_id)?.sorumlu?.ad ?? "";
  const kisiler = [...new Set(tum.map(kimde).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const sira: SiraK = p.sira && p.sira in SIRA ? (p.sira as SiraK) : "termin";
  const azalan = p.yon === "azalan";
  const kat = tum.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (!p.sor || (p.sor === "-" ? !kimde(x) : kimde(x) === p.sor)));
  const L = (p.asama ? kat.filter((x) => x.asama === p.asama) : kat).sort((a, b) => SIRA[sira](a).localeCompare(SIRA[sira](b), "tr", { numeric: true }) * (azalan ? -1 : 1) || a.siparis_id - b.siparis_id);
  const git = (d: Record<string, string | undefined>) => adres("/satis", { durum: p.durum, asama: p.asama, kat: p.kat, sor: p.sor, sira: p.sira, yon: p.yon, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);
  const bugun = bugunTr();
  const bas = (k: SiraK, ad: string) => <SiraBasligi href={git({ sira: k === "termin" && sira === k && !azalan ? undefined : k, yon: sira === k && !azalan ? "azalan" : undefined })} yon={sira === k ? (azalan ? "azalan" : "artan") : null}>{ad}</SiraBasligi>;

  const sutunlar: Sutun<Satir>[] = [
    { k: "kat", ad: "Kategori", bas: <span className="sr-only">Kategori</span>, en: "32px", hucre: (x) => <KatIkon kat={x.kategori} /> },
    { k: "no", ad: "Sip No", bas: bas("no", "Sip No"), en: "104px", tip: "sip", hucre: (x) => x.no },
    { k: "ad", ad: "Sipariş Adı", bas: bas("ad", "Sipariş Adı"), en: "minmax(180px,1.2fr)", hucre: (x) => <span className="block truncate font-medium" title={baslik(x.bayi)}>{kisaAd(x.bayi)}</span> },
    { k: "il", ad: "İl", bas: bas("il", "İl"), en: "112px", hucre: (x) => <span className="block truncate text-sm">{baslik(x.il) || "—"}</span> },
    { k: "aciklama", ad: "Açıklama", en: "minmax(140px,1fr)", hucre: (x) => x.aciklama ? <span className="block truncate text-sm" title={x.aciklama}>{x.aciklama}</span> : <span className="t-yan">—</span> },
    { k: "kalem", ad: "Adet", bas: bas("kalem", "Adet"), en: "92px", hucre: (x) => <span className="text-sm whitespace-nowrap"><span className="sayi font-medium">{x.kalem}</span> kalem</span> },
    { k: "dok", ad: "Doküman", en: "84px", hucre: (x) => x.dokuman ? <span className="inline-flex items-center gap-1 text-sm"><Paperclip className="size-4 text-navy" aria-hidden /><span className="sayi">{x.dokuman}</span></span> : <span className="t-yan">Yok</span> },
    { k: "tarih", ad: "Sip. Tarihi", bas: bas("tarih", "Sip. Tarihi"), en: "104px", hucre: (x) => <span className="sayi text-sm">{tarih(x.tarih) ?? "—"}</span> },
    { k: "termin", ad: "Termin", bas: bas("termin", "Termin"), en: "124px", hucre: (x) => {
      const g = x.asama === "hakedis" || tamam ? null : kalanGun(x.termin, bugun);
      return x.termin ? <span className="whitespace-nowrap"><span className={cn("sayi text-sm font-medium", g !== null && g < 0 && "text-late")}>{tarih(x.termin)}</span>{g !== null ? <span className={cn("block t-kucuk", g < 0 ? "text-late" : g <= 3 ? "text-[#B93A0C]" : "text-muted-foreground")}>{g < 0 ? `${-g} gün gecikti` : g === 0 ? "bugün" : `${g} gün`}</span> : null}</span> : <span className="t-yan">Yok</span>;
    } },
    { k: "durum", ad: "Güncel Durum", en: "minmax(190px,auto)", hucre: (x) => { const e = durum(x), n = nerede(x, x.yer); return <span className="flex min-w-0 items-center gap-2"><Etiket ton={e.ton}>{e.ad}</Etiket>{n ? <span className="truncate t-yan" title={n}>{n}</span> : x.asama === "uretim" || x.asama === "sevk" ? <span className="sayi t-yan">{x.parca_hazir ?? 0}/{x.parca_toplam ?? 0}</span> : null}</span>; } },
    { k: "ok", ad: "", en: "20px", hucre: () => <ChevronRight className="size-5 text-muted-foreground" aria-hidden /> },
  ];

  return (
    <>
      <SayfaBasi baslik={tamam ? "Kapalı Siparişler" : "Açık Siparişler"} alt={tamam ? `${tum.length} tamamlanan iş` : `${tum.length} aktif iş${L.length !== tum.length ? ` · ${L.length} gösteriliyor` : ""}`}>
        <Acilir ikon={Funnel} etiket="Süzgeç" sayi={(p.sor ? 1 : 0) + (p.kat ? 1 : 0) + (tamam ? 1 : 0)} genis>
          <SuzgecGrubu ad="Durum" secenek={[{ href: git({ durum: undefined, asama: undefined }), ad: "Devam Eden", secili: !tamam }, { href: git({ durum: "tamam", asama: undefined }), ad: "Tamamlanan", secili: tamam }]} />
          {kisiler.length ? <SuzgecGrubu ad="Sorumlu" secenek={[{ href: git({ sor: undefined }), ad: "Herkes", secili: !p.sor }, ...kisiler.map((k) => ({ href: git({ sor: k }), ad: baslik(k), secili: p.sor === k })), { href: git({ sor: "-" }), ad: "Atanmamış", secili: p.sor === "-" }]} /> : null}
        </Acilir>
      </SayfaBasi>
      {p.kayit ? (
        <p role="status" className="mb-4 rounded-xl bg-done-soft px-4 py-3 text-sm text-[#1F6B45]">
          <b className="font-semibold">{p.kayit}</b> taslak olarak kaydedildi.{p.uyari ? ` Not: ${p.uyari}.` : ""}
        </p>
      ) : null}

      {!tamam ? (
        <nav aria-label="Aşama" className="mb-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {[["", "Tümü"] as [string, string], ...ASAMALAR].map(([k, ad]) => {
            const n = k ? kat.filter((x) => x.asama === k).length : kat.length, secili = (p.asama ?? "") === k, Ikon = ASAMA_IKON[k];
            return (
              <Link key={k} href={git({ asama: k || undefined })} aria-current={secili ? "true" : undefined}
                className={cn("flex h-10 shrink-0 items-center gap-2 rounded-[20px] pr-1.5 pl-3.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", secili ? "bg-navy text-white shadow-kabarik-kucuk" : "bg-yuz text-foreground shadow-kabarik-kucuk hover:bg-navy-soft", !n && !secili && "text-muted-foreground")}>
                {Ikon ? <Ikon className={cn("size-4", secili ? "text-white" : "text-navy")} aria-hidden /> : null}{ad}
                <span className={cn("sayi grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-sm", secili ? "bg-white/20" : n ? "bg-navy-soft text-[#1F2A44]" : "bg-background")}>{n}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Kategori" className="flex flex-wrap items-center gap-1.5">
          {kategoriler.map((k) => (
            <Link key={k} href={git({ kat: p.kat === k ? undefined : k })} aria-current={p.kat === k ? "true" : undefined}
              className={cn("flex h-8 items-center gap-1.5 rounded-2xl py-1 pr-3 pl-1 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy", p.kat === k ? "bg-navy-soft font-medium text-[#1F2A44]" : "text-muted-foreground hover:bg-yuz")}>
              <KatIkon kat={k} kucuk />{k} <span className="sayi">{tum.filter((x) => (x.kategori ?? "Diğer") === k).length}</span>
            </Link>
          ))}
        </div>
        {tamam ? <SuzgecEtiketi href={git({ durum: undefined })}>Tamamlanan</SuzgecEtiketi> : null}
        {p.sor ? <SuzgecEtiketi href={git({ sor: undefined })}>Sorumlu: {p.sor === "-" ? "Atanmamış" : baslik(p.sor)}</SuzgecEtiketi> : null}
      </div>

      <Tablo ad={tamam ? "Kapalı siparişler" : "Açık siparişler"} sutunlar={sutunlar} satirlar={L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA)} anahtar={(x) => x.siparis_id} enAz={1240}
        href={(x) => ({ yol: `/siparis/${x.siparis_id}`, ad: `${x.no} ${kisaAd(x.bayi)} sipariş sayfası` })}
        bos={p.asama ? `${ASAMA_AD[p.asama] ?? p.asama} aşamasında iş yok. Başka bir aşama seç.` : tamam ? "Tamamlanan iş yok. Hakedişi kapanan işler burada birikir." : "Aktif iş yok. Yeni Kayıt ile iş aç."} />
      <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
    </>
  );
}

export default function Satis({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}>
      <Liste sp={searchParams} />
    </Suspense>
  );
}

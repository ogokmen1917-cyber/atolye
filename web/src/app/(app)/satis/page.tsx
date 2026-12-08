import { Suspense } from "react";
import Link from "next/link";
import { FolderOpen, Phone, Plus, Search } from "lucide-react";
import { SatisSekme } from "@/components/satis-sekme";
import { ASAMALAR, ASAMA_AD, HAP, TESLIM_AD, aciliyet, baslik, bugunTr, kalanGun, katRenk, siradaki, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "Satış · AtOlye 2.0" };

type Arama = Promise<{ kayit?: string; uyari?: string; asama?: string; q?: string; gecikti?: string; kat?: string; sor?: string }>;
const adres = (p: Record<string, string | undefined>) => {
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return q ? "/satis?" + q : "/satis";
};

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
async function Liste({ sp }: { sp: Arama }) {
  const { kayit, uyari, asama, q, gecikti, kat, sor: sorSec } = await sp;
  const sb = await sunucuSb();
  const [tum, S] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,kategori,teslim,asama,termin,yetkili,telefon,survey_durum,montaj_randevu,kargo_no,hakedis_durum,parca_toplam,parca_hazir,parca_sevk").not("asama", "in", "(tamam,iptal)").order("termin", { ascending: true, nullsFirst: false }), sb),
    hepsi<{ id: number; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").not("sorumlu_id", "is", null).order("id"), sb),
  ]);
  const sorumlu = new Map(S.map((x) => [x.id, x.sorumlu?.ad ?? ""]));
  const bugun = bugunTr();
  const ara = (q ?? "").trim().toLocaleLowerCase("tr");
  const eslesen = tum.filter((x) => !ara || [x.no, x.bayi, x.il, x.yetkili, x.kategori].join(" ").toLocaleLowerCase("tr").includes(ara));
  const geciken = eslesen.filter((x) => aciliyet(x, bugun) === "gecikti");
  const kimde = (x: Is) => sorumlu.get(x.siparis_id) || "";
  const L = (gecikti ? geciken : eslesen).filter((x) => (!asama || x.asama === asama) && (!kat || x.kategori === kat) && (!sorSec || (sorSec === "-" ? !kimde(x) : kimde(x) === sorSec)));
  const kisiler = [...new Set(tum.map(kimde).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const atanmamis = tum.filter((x) => !kimde(x)).length;
  const katlar = [...new Set(tum.map((x) => x.kategori).filter(Boolean))] as string[];
  const say = (k: string) => eslesen.filter((x) => x.asama === k).length;
  const seritler: [string, string, number][] = [["", "Tümü", eslesen.length], ...ASAMALAR.map(([k, ad]) => [k, ad, say(k)] as [string, string, number])];

  return (
    <>
      {kayit ? (
        <p role="status" className="mb-4 rounded-xl border border-done/30 bg-done-soft px-4 py-3 text-sm text-done">
          <b className="font-semibold">{kayit}</b> taslak olarak kaydedildi.{uyari ? ` Not: ${uyari}.` : ""}
        </p>
      ) : null}

      <nav aria-label="Aşamaya göre süz" className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
        {seritler.map(([k, ad, n], i) => {
          const acik = !gecikti && (asama ?? "") === k;
          return (
            <Link key={k} href={adres({ asama: k, q, kat, sor: sorSec })} aria-current={acik ? "true" : undefined}
              className={cn(
                "flex h-[68px] min-w-[104px] flex-1 shrink-0 flex-col justify-center bg-card px-5 text-sm hover:bg-accent",
                i === 0 ? "rounded-l-xl" : "[clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%,12px_50%)] -ml-2 pl-7",
                i === seritler.length - 1 && "rounded-r-xl",
                i === 0 && "[clip-path:polygon(0_0,calc(100%-12px)_0,100%_50%,calc(100%-12px)_100%,0_100%)]",
                acik && "bg-ink text-white hover:bg-ink",
              )}>
              <span className={cn("text-xs text-muted-foreground", acik && "text-white/70")}>{ad}</span>
              <b className="text-2xl leading-tight font-semibold">{n}</b>
            </Link>
          );
        })}
      </nav>

      <div className="mt-3 mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <p className="text-muted-foreground">{L.length} iş · termine göre sıralı</p>
        <Link href={gecikti ? adres({ q }) : adres({ gecikti: "1", q })} aria-pressed={!!gecikti}
          className={cn("inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium", gecikti ? "border-late bg-late text-white" : "border-late/30 bg-late-soft text-late")}>
          {geciken.length} Geciken{gecikti ? " · Kaldır" : ""}
        </Link>
        {ara ? <Link href={adres({ asama })} className="text-xs text-muted-foreground underline">Aramayı Temizle</Link> : null}
        <div role="group" aria-label="Sorumluya ve fiyat listesine göre süz" className="flex flex-wrap gap-1.5 md:ml-auto">
          {kisiler.map((k) => (
            <Link key={k} href={adres({ asama, q, kat, sor: sorSec === k ? undefined : k })} aria-pressed={sorSec === k}
              className={cn("inline-flex h-8 items-center rounded-full border bg-card px-3 text-xs font-medium", sorSec === k && "border-ink bg-ink text-white")}>
              {baslik(k)} <span className={cn("ml-1.5 text-muted-foreground", sorSec === k && "text-white/70")}>{tum.filter((x) => kimde(x) === k).length}</span>
            </Link>
          ))}
          {atanmamis ? (
            <Link href={adres({ asama, q, kat, sor: sorSec === "-" ? undefined : "-" })} aria-pressed={sorSec === "-"}
              className={cn("inline-flex h-8 items-center rounded-full border border-dashed bg-card px-3 text-xs font-medium", sorSec === "-" && "border-solid border-ink bg-ink text-white")}>
              Atanmamış <span className={cn("ml-1.5 text-muted-foreground", sorSec === "-" && "text-white/70")}>{atanmamis}</span>
            </Link>
          ) : null}
          <span className="mx-1 w-px self-stretch bg-border max-md:hidden" />
          {katlar.map((k) => (
            <Link key={k} href={adres({ asama, q, kat: kat === k ? undefined : k, sor: sorSec })} aria-pressed={kat === k}
              className={cn("inline-flex h-8 items-center rounded-full px-3 text-xs font-medium", katRenk(k), kat === k && "ring-2 ring-ink")}>
              {k}
            </Link>
          ))}
        </div>
      </div>

      <ul className="grid gap-2.5">
        {L.map((x) => {
          const a = aciliyet(x, bugun), g = kalanGun(x.termin, bugun), sor = sorumlu.get(x.siparis_id);
          const sure = a === "kapanis" ? "Montaj ya da Kargo Kapandı" : g === null ? "Termin Girilmedi" : g < 0 ? `${-g} Gün Gecikti` : g === 0 ? "Termin Bugün" : `${g} Gün Kaldı`;
          return (
            <li key={x.siparis_id} className="grid grid-cols-[1fr_auto] overflow-hidden rounded-2xl border bg-card md:grid-cols-[200px_minmax(0,1.8fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_auto]">
              <div className={cn("flex flex-col justify-center gap-1 px-4 py-3 max-md:col-span-2", katRenk(x.kategori))}>
                <span className="text-xs text-foreground/70">{x.kategori}</span>
                <Link href={`/siparis/${x.siparis_id}`} className="text-lg leading-tight font-semibold hover:underline">{x.no}</Link>
              </div>
              <div className="min-w-0 px-4 py-3 max-md:col-span-2">
                <p className="truncate text-base font-semibold">{baslik(x.bayi)}</p>
                <p className="truncate text-xs text-muted-foreground">{baslik(x.il) || "il girilmedi"}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">{siradaki(x)}</span>
                  <span className={cn("inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium", HAP[a])}>{sure}</span>
                </p>
              </div>
              <dl className="grid content-center gap-0.5 px-4 py-3 text-sm max-md:hidden">
                <div><dt className="text-xs text-muted-foreground">Aşama</dt><dd className="font-medium">{ASAMA_AD[x.asama] ?? x.asama}</dd></div>
                <div><dt className="sr-only">Teslim</dt><dd className="text-xs text-muted-foreground">{TESLIM_AD[x.teslim ?? ""] ?? "Teslim Girilmedi"}</dd></div>
              </dl>
              <dl className="grid content-center gap-0.5 px-4 py-3 text-sm max-md:border-t">
                <div><dt className="text-xs text-muted-foreground">Sorumlu</dt><dd className="font-medium">{sor ? baslik(sor) : <span className="font-normal text-muted-foreground">atanmadı</span>}</dd></div>
                <div><dt className="sr-only">Termin</dt><dd className="text-xs text-muted-foreground">{x.termin ? new Date(x.termin).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "termin yok"}</dd></div>
              </dl>
              <div className="flex items-center gap-1.5 px-3 py-2 max-md:border-t">
                {x.telefon ? (
                  <a href={`tel:${x.telefon.replace(/[^\d+]/g, "")}`} aria-label={`${baslik(x.yetkili) || "Yetkili"} ara`} title={`${baslik(x.yetkili) || "Yetkili"} · ${x.telefon}`}
                    className="grid size-10 place-items-center rounded-lg border bg-card hover:bg-accent"><Phone className="size-4" aria-hidden /></a>
                ) : (
                  <span title="Telefon girilmedi" className="grid size-10 place-items-center rounded-lg border border-dashed text-muted-foreground/50"><Phone className="size-4" aria-hidden /></span>
                )}
                <Link href={`/siparis/${x.siparis_id}#dosyalar`} aria-label={`${x.no} dosya ve fotoğrafları`} title="Dosya ve Fotoğraflar"
                  className="grid size-10 place-items-center rounded-lg border bg-card hover:bg-accent"><FolderOpen className="size-4" aria-hidden /></Link>
                <Link href={`/siparis/${x.siparis_id}`} className="inline-flex h-10 items-center rounded-lg bg-ink px-4 text-sm font-medium text-white hover:bg-ink/85 max-md:ml-auto">Aç</Link>
              </div>
            </li>
          );
        })}
        {!L.length ? (
          <li className="rounded-2xl border bg-card px-5 py-12 text-center text-sm text-muted-foreground">
            {ara ? "Bu aramaya uyan iş yok. Yazımı kontrol et ya da aramayı temizle." : "Bu aşamada bekleyen iş yok."}
          </li>
        ) : null}
      </ul>
    </>
  );
}

async function AramaKutusu({ sp }: { sp: Arama }) {
  const { q, asama } = await sp;
  return (
    <form action="/satis" role="search" className="relative mb-4">
      {asama ? <input type="hidden" name="asama" value={asama} /> : null}
      <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input name="q" defaultValue={q ?? ""} aria-label="Sipariş ara" placeholder="Sipariş no, istasyon, il ya da yetkili ara"
        className="h-13 w-full rounded-xl border border-input bg-card pr-24 pl-12 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40" />
      <button type="submit" className="absolute top-1.5 right-1.5 h-10 rounded-lg bg-ink px-4 text-sm font-medium text-white">Ara</button>
    </form>
  );
}

export default function Satis({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <SatisSekme />
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-5xl font-semibold tracking-tight">Satış</h1>
          <p className="mt-1 text-sm text-muted-foreground">Devam eden işler ve her birinde sıradaki adım</p>
        </div>
        <div className="flex gap-2 max-sm:w-full">
          <Link href="/yeni" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85 max-sm:flex-1 max-sm:justify-center">
            <Plus className="size-4" aria-hidden /> Yeni Kayıt
          </Link>
        </div>
      </div>
      <Suspense fallback={<div aria-busy="true" className="h-[60dvh] animate-pulse rounded-2xl border bg-card" />}>
        <AramaKutusu sp={searchParams} />
        <Liste sp={searchParams} />
      </Suspense>
    </>
  );
}

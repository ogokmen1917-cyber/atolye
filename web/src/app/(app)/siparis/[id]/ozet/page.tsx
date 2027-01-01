// İş Özeti: montajı kapanan işin tek sayfalık dökümü. İşin yolculuğu, ziyaretler, ürünler, aksamalar. Yazdırılır.
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Clock, Images, TriangleAlert, Truck, Users } from "lucide-react";
import { Yazdir } from "@/components/eys-dugme";
import { TESLIM_AD, baslik, kisaAd, tarih } from "@/lib/satis";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata = { title: "İş Özeti · AtOlye 2.0" };
type Z = { id: number; gun: string; notu: string | null; kisi_sayisi: number | null; cikis: string | null; baslama: string | null; bitis: string | null; donus: string | null;
  ekip: { ad: string } | null; arac: { plaka: string; model: string | null } | null; kisi: { ad: string } | null; montaj_ziyaret_kalem: { kalem_id: number; takilan: number; hasarli: number; gelmeyen: number }[] };

const dk = (s: string | null) => (s ? +s.slice(0, 2) * 60 + +s.slice(3, 5) : null);
const fark = (a: string | null, b: string | null) => { const x = dk(a), y = dk(b); return x !== null && y !== null && y >= x ? y - x : null; };
const sure = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} sa${m % 60 ? ` ${m % 60} dk` : ""}` : `${m} dk`);
const gunSay = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86400000));
const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" });
const kisaGun = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const HAP = "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium";
/** Gün çizelgesi 06:00 ile 20:00 arasını gösterir. */
const BAS = 360, SON = 1200, yuzde = (m: number) => Math.max(0, Math.min(100, ((m - BAS) / (SON - BAS)) * 100));

function Kutu({ ikon: Ikon, deger, alt, uyari }: { ikon: typeof Clock; deger: string; alt: string; uyari?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl border border-border px-4 py-3", uyari && "border-late/30 bg-late-soft/40")}>
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-xl", uyari ? "bg-late-soft text-late" : "bg-navy-soft text-navy")}><Ikon className="size-5" /></span>
      <p className="min-w-0"><b className={cn("block text-lg leading-tight font-semibold whitespace-nowrap tabular-nums", uyari && "text-late")}>{deger}</b><span className="block t-kucuk">{alt}</span></p>
    </div>
  );
}

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sb = await sunucuSb();
  const [S, SP, MI, ZR, K, SV, F] = await Promise.all([
    sb.from("satis_liste").select("siparis_id,no,bayi,il,ilce,kategori,teslim,termin,durum,asama,montaj_ekip").eq("siparis_id", id).maybeSingle(),
    sb.from("siparis").select("onay_at,olusturma,siparis_tarihi").eq("id", id).maybeSingle(),
    sb.from("montaj_isi").select("kapandi_at,teslim_alan").eq("siparis_id", id).maybeSingle(),
    sb.from("montaj_ziyaret").select("id,gun,notu,kisi_sayisi,cikis,baslama,bitis,donus,ekip(ad),arac(plaka,model),kisi(ad),montaj_ziyaret_kalem(kalem_id,takilan,hasarli,gelmeyen)").eq("siparis_id", id).order("gun").order("id"),
    sb.from("kalem_durum").select("kalem_id,kod,ad,tur,miktar").eq("siparis_id", id).order("kalem_id"),
    sb.from("sevk").select("at").eq("siparis_id", id).order("at"),
    sb.from("dosya").select("id", { count: "exact", head: true }).eq("siparis_id", id).eq("tip", "montaj_foto"),
  ]);
  const x = S.data as { siparis_id: number; no: string; bayi: string | null; il: string | null; ilce: string | null; kategori: string | null; teslim: string | null; termin: string | null; durum: string; asama: string; montaj_ekip: string | null } | null;
  if (!x) notFound();
  const sp = SP.data as { onay_at: string | null; olusturma: string | null; siparis_tarihi: string | null } | null;
  const mi = MI.data as { kapandi_at: string | null; teslim_alan: string | null } | null;
  const Zl = (ZR.data ?? []) as unknown as Z[];
  const kalemler = ((K.data ?? []) as { kalem_id: number; kod: string | null; ad: string | null; tur: string; miktar: number }[]).filter((k) => k.tur !== "hizmet");
  const sevkler = ((SV.data ?? []) as { at: string }[]).map((s) => s.at);
  const foto = F.count ?? 0;

  // Ürünler: ilk ziyarette takılan, sonradan takılan, hasarlı ve gelmeyen.
  const U = kalemler.map((k) => {
    const sat = Zl.map((z) => z.montaj_ziyaret_kalem.find((s) => s.kalem_id === k.kalem_id));
    const top = (f: "takilan" | "hasarli" | "gelmeyen") => sat.reduce((a, s) => a + +(s?.[f] ?? 0), 0);
    const ilk = +(sat[0]?.takilan ?? 0), takilan = top("takilan");
    return { ...k, miktar: +k.miktar, takilan, ilk, sonra: takilan - ilk, hasarli: top("hasarli"), gelmeyen: top("gelmeyen") };
  });
  const toplam = U.reduce((a, u) => a + u.miktar, 0), takilan = U.reduce((a, u) => a + u.takilan, 0);
  const hasarli = U.reduce((a, u) => a + u.hasarli, 0), gelmeyen = U.reduce((a, u) => a + u.gelmeyen, 0);
  // Süreler: yalnız saatleri girilmiş ziyaretlerden hesaplanır.
  const calisma = Zl.map((z) => fark(z.baslama, z.bitis)), yol = Zl.map((z) => (fark(z.cikis, z.baslama) ?? 0) + (fark(z.bitis, z.donus) ?? 0));
  const topCalisma = calisma.reduce<number>((a, c) => a + (c ?? 0), 0), topYol = yol.reduce((a, c) => a + c, 0);
  const adamDk = Zl.reduce((a, z, i) => a + (calisma[i] ?? 0) * (z.kisi_sayisi ?? 0), 0);
  const araclar = [...new Set(Zl.map((z) => z.arac?.plaka).filter(Boolean))] as string[];
  const kisiler = [...new Set(Zl.map((z) => z.kisi_sayisi).filter(Boolean))] as number[];
  const saatli = calisma.filter((c) => c !== null).length;

  // İşin yolculuğu: onay, ilk sevk, ilk ziyaret, son ziyaret, kapanış.
  const bas = sp?.onay_at ?? sp?.olusturma ?? sp?.siparis_tarihi ?? null, kapanis = mi?.kapandi_at ?? null;
  // Noktalar sırayla; iki nokta arası bir aşamadır ve aşamanın adı bitiş noktasından gelir.
  const P = ([[bas, "sipariş onayı", ""], [sevkler[0] ?? null, "ilk sevk", "Üretim"], [Zl[0]?.gun ?? null, "ilk ziyaret", "Sevk"], [kapanis ?? Zl.at(-1)?.gun ?? null, kapanis ? "teslim alındı" : "son ziyaret", "Montaj"]] as [string | null, string, string][])
    .filter((n): n is [string, string, string] => !!n[0]);
  const N = P.slice(1).map((n, i) => ({ asama: n[2], gun: gunSay(P[i][0], n[0]) }));
  const RENK: Record<string, string> = { "Üretim": "#5B6B76", Sevk: "#8A6A3E", Montaj: "var(--navy)" };
  const son = kapanis ?? Zl.at(-1)?.gun ?? null, topGun = bas && son ? gunSay(bas, son) : null;
  const terminFark = x.termin && kapanis ? gunSay(kapanis, x.termin) - gunSay(x.termin, kapanis) : null;

  return (
    <article className="kagit-ozet">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/siparis/${id}`} className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Siparişe Dön</Link>
        <Yazdir>Yazdır ya da PDF Kaydet</Yazdir>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 bg-navy px-6 py-5 text-white print:bg-white print:text-foreground">
          <div className="min-w-0">
            <p className="sayi text-base font-semibold text-[#F0B27A] print:text-primary">{x.no}</p>
            <h1 className="t-sayfa !text-white print:!text-foreground">{kisaAd(x.bayi)}</h1>
            <p className="text-sm text-white/75 print:text-muted-foreground">{[[baslik(x.il), baslik(x.ilce)].filter(Boolean).join(" / "), x.kategori, TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {kapanis
              ? <span className={cn(HAP, terminFark !== null && terminFark < 0 ? "bg-late-soft text-late" : "bg-done-soft text-done")}>Montaj kapandı{terminFark === null ? "" : terminFark > 0 ? ` · termine ${terminFark} gün erken` : terminFark < 0 ? ` · termini ${-terminFark} gün geçti` : " · termin gününde"}</span>
              : <span className={cn(HAP, "bg-warn-soft text-warn")}>Montaj sürüyor · özet kapanışta tamamlanır</span>}
            {x.montaj_ekip || Zl[0]?.ekip ? <span className={cn(HAP, "bg-white/15 text-white print:bg-navy-soft print:text-foreground")}>{baslik(Zl[0]?.ekip?.ad ?? x.montaj_ekip)}{kisiler.length ? ` · ${kisiler.join(" ve ")} kişi` : ""}</span> : null}
            {araclar.map((p) => <span key={p} className="sayi rounded-md border-l-8 border-[#2A5CAA] bg-white px-2.5 py-1 text-sm font-semibold text-foreground print:border print:border-border">{p}</span>)}
          </div>
        </header>

        <div className="space-y-6 px-6 py-5">
          {N.length ? (
            <section aria-label="İşin yolculuğu">
              <h2 className="mb-3">İşin Yolculuğu{topGun !== null ? ` · ${topGun} gün` : ""}</h2>
              <div className="flex h-11 overflow-hidden rounded-xl text-sm font-medium text-white">
                {N.map((n, i) => <div key={i} className="flex min-w-28 items-center px-3 whitespace-nowrap" style={{ flex: Math.max(1, n.gun), background: RENK[n.asama] }}>{n.asama} · {n.gun} gün</div>)}
                {kapanis ? <div className="flex w-24 flex-none items-center bg-done px-3">Kapandı</div> : null}
              </div>
              <ol className="relative mt-1.5 flex text-xs text-muted-foreground">
                {P.map(([t, ad], i) => i < N.length
                  ? <li key={i} className="min-w-28" style={{ flex: Math.max(1, N[i].gun) }}><b className="block font-medium text-foreground tabular-nums">{kisaGun(t)}</b>{ad}</li>
                  : <li key={i} className={cn("flex-none", kapanis ? "w-24" : "absolute top-0 right-0 text-right")}><b className="block font-medium text-foreground tabular-nums">{kisaGun(t)}</b>{ad}</li>)}
              </ol>
              {x.termin ? <p className={cn("mt-2 text-sm font-medium", terminFark === null ? "text-muted-foreground" : terminFark < 0 ? "text-late" : "text-done")}>Termin {tarih(x.termin, true)}{terminFark === null ? "" : terminFark > 0 ? `; iş ${terminFark} gün erken kapandı.` : terminFark < 0 ? `; iş ${-terminFark} gün geç kapandı.` : "; iş termin gününde kapandı."}</p> : null}
            </section>
          ) : null}

          <section aria-label="Özet" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <div className="flex items-center gap-3 rounded-2xl border border-border px-4 py-3">
              <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(var(--done) 0 ${toplam ? (takilan / toplam) * 100 : 0}%, var(--border) 0)` }}><i className="sayi grid size-10 place-items-center rounded-full bg-card text-xs font-semibold not-italic">{takilan}/{toplam}</i></span>
              <p className="min-w-0"><b className="block text-xl leading-tight font-semibold">{toplam && takilan >= toplam ? "Hepsi takıldı" : `${toplam - takilan} kaldı`}</b><span className="block t-kucuk">{U.length} kalem · {Zl.length} ziyaret</span></p>
            </div>
            <Kutu ikon={Clock} deger={saatli ? sure(topCalisma) : "—"} alt={saatli ? "sahada çalışma" : "çalışma saati girilmedi"} />
            <Kutu ikon={Truck} deger={topYol ? sure(topYol) : "—"} alt={`yolda · ${araclar.length || "araç yok"}${araclar.length ? " araç" : ""}, ${Zl.length} sefer`} />
            <Kutu ikon={Users} deger={adamDk ? sure(adamDk) : "—"} alt={adamDk ? "adam saat" : "kişi sayısı girilmedi"} />
            <Kutu ikon={TriangleAlert} uyari={hasarli + gelmeyen > 0} deger={hasarli + gelmeyen ? `${(hasarli ? 1 : 0) + (gelmeyen ? 1 : 0)} aksama` : "Aksama yok"} alt={hasarli + gelmeyen ? [hasarli && `${hasarli} hasarlı`, gelmeyen && `${gelmeyen} gelmedi`].filter(Boolean).join(", ") : "hasarlı ya da eksik yok"} />
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_1fr]">
            <section aria-label="Ziyaretler">
              <h2 className="mb-3">Ziyaretler</h2>
              {Zl.length ? <ul className="space-y-3">{Zl.map((z, i) => {
                const t = z.montaj_ziyaret_kalem.reduce((a, k) => ({ t: a.t + +k.takilan, h: a.h + +k.hasarli, g: a.g + +k.gelmeyen }), { t: 0, h: 0, g: 0 });
                const c = dk(z.cikis), b = dk(z.baslama), e = dk(z.bitis), d = dk(z.donus);
                const parca = (a: number | null, s: number | null, sinif: string) => a !== null && s !== null && s > a ? <i className={cn("absolute inset-y-0", sinif)} style={{ left: `${yuzde(a)}%`, width: `${yuzde(s) - yuzde(a)}%` }} /> : null;
                return (
                  <li key={z.id} className="break-inside-avoid rounded-2xl border border-border px-4 py-3">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <b className="font-semibold">{i + 1}. ziyaret · {gunAd(z.gun)}</b>
                      <span className="flex flex-wrap gap-1.5">
                        {t.t ? <span className={cn(HAP, "bg-done-soft text-done")}>{t.t} takıldı</span> : null}
                        {t.h || t.g ? <span className={cn(HAP, "bg-late-soft text-late")}>{[t.h && `${t.h} hasarlı`, t.g && `${t.g} gelmedi`].filter(Boolean).join(" · ")}</span> : null}
                      </span>
                    </div>
                    {b !== null && e !== null ? (
                      <>
                        <div className="relative h-5 overflow-hidden rounded-lg bg-tile" role="img" aria-label={`Çalışma ${sure(e - b)}`}>{parca(c, b, "cizgili")}{parca(b, e, "bg-navy")}{parca(e, d, "cizgili")}</div>
                        <p className="sayi mt-1 flex flex-wrap gap-x-4 text-xs text-muted-foreground">{[z.cikis && `${z.cikis.slice(0, 5)} çıkış`, `${z.baslama!.slice(0, 5)} başlama`, `${z.bitis!.slice(0, 5)} bitiş`, z.donus && `${z.donus.slice(0, 5)} dönüş`].filter(Boolean).map((s) => <span key={s as string}>{s}</span>)}<span className="ml-auto font-medium text-foreground">{sure(e - b)} çalışma</span></p>
                      </>
                    ) : <p className="t-kucuk">Saat girilmedi.</p>}
                    <p className="mt-1.5 t-kucuk">{[baslik(z.ekip?.ad ?? null), z.arac?.plaka, z.kisi_sayisi && `${z.kisi_sayisi} kişi`, z.kisi?.ad && `yazan ${baslik(z.kisi.ad)}`].filter(Boolean).join(" · ")}</p>
                    {z.notu ? <p className="mt-1.5 text-sm">“{z.notu}”</p> : null}
                  </li>
                ); })}</ul> : <p className="t-yan">Bu işe ziyaret yazılmamış.</p>}
              {saatli ? <p className="mt-2 flex gap-4 t-kucuk"><span><i aria-hidden className="cizgili mr-1.5 inline-block size-3 rounded-sm align-[-2px]" />yol</span><span><i aria-hidden className="mr-1.5 inline-block size-3 rounded-sm bg-navy align-[-2px]" />sahada çalışma</span></p> : null}
            </section>

            <section aria-label="Ürünler">
              <h2 className="mb-3">Ürünler</h2>
              <ul>{U.map((u) => { const y = (n: number) => `${u.miktar ? (n / u.miktar) * 100 : 0}%`; return (
                <li key={u.kalem_id} className="grid grid-cols-[minmax(0,1fr)_minmax(90px,1fr)_64px] items-center gap-3 border-b border-border py-2 last:border-0">
                  <span className="min-w-0"><span className="block truncate text-sm font-medium" title={baslik(u.ad)}>{baslik(u.ad)}</span>{u.hasarli || u.gelmeyen ? <span className="block truncate t-kucuk">{[u.hasarli && `${u.hasarli} hasarlı`, u.gelmeyen && `${u.gelmeyen} ilk seferde gelmedi`].filter(Boolean).join(", ")}</span> : null}</span>
                  <span className="flex h-3 overflow-hidden rounded-full bg-cubuk" role="img" aria-label={`${u.takilan} / ${u.miktar} takıldı`}><i className="bg-done" style={{ width: y(u.ilk) }} /><i className="bg-warn" style={{ width: y(u.sonra) }} /></span>
                  <span className="sayi text-right text-sm font-semibold">{u.takilan} / {u.miktar}</span>
                </li>
              ); })}</ul>
              {Zl.length > 1 ? <p className="mt-2 flex flex-wrap gap-x-4 t-kucuk"><span><i aria-hidden className="mr-1.5 inline-block size-3 rounded-sm bg-done align-[-2px]" />ilk ziyarette takılan</span><span><i aria-hidden className="mr-1.5 inline-block size-3 rounded-sm bg-warn align-[-2px]" />sonraki ziyaretlerde takılan</span></p> : null}
              <p className="mt-4 flex items-center gap-2 text-sm"><Images className="size-4 text-navy" aria-hidden /><span><b className="sayi font-semibold">{foto}</b> montaj fotoğrafı</span><Link href={`/siparis/${id}`} className="text-muted-foreground underline-offset-4 hover:underline print:hidden">siparişte gör</Link></p>
            </section>
          </div>

          <footer className="border-t border-border pt-3 text-sm">
            {kapanis ? <>Teslim alan: <b className="font-semibold">{baslik(mi?.teslim_alan ?? null) || "yazılmadı"}</b> · {new Date(kapanis).toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })}</> : <span className="text-muted-foreground">Montaj kapanınca teslim alan ve kapanış saati burada görünür.</span>}
          </footer>
        </div>
      </div>
    </article>
  );
}

export default function Sayfa({ params }: { params: Promise<{ id: string }> }) {
  return <div className="mx-auto max-w-6xl"><Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-card" aria-busy="true" />}><Icerik params={params} /></Suspense></div>;
}

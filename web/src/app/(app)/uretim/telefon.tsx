// Üretimin telefon görünümü. Her sipariş bir kart; şu an hangi bölümde olduğu, kaç parçanın bittiği,
// dokununca kalemlerin rotadaki yeri. Yönetici ve üretim müdürü kalemi ya da bölümdeki bütün kalemleri buradan ilerletir.
import Link from "next/link";
import { ChevronDown, QrCode, Search } from "lucide-react";
import { BolumBitir, KalemIlerlet } from "@/components/atolye";
import { DurumPaylas } from "@/components/durum-paylas";
import { Sayfalama } from "@/components/parca";
import { SipNo } from "@/components/tablo";
import type { BolumAd } from "@/components/uretim-kalem";
import { MIKTAR, kutu } from "@/lib/para";
import { baslik, tarih, type Is } from "@/lib/satis";
import type { UKalem } from "@/lib/uretim";
import { cn } from "@/lib/utils";

type Git = (d: Record<string, string | undefined>) => string;
export type TSatir = { x: Is; termin: string | null; kalan: number | null; R: { bid: number; durum: "bitti" | "burada" | "sirada" }[]; su: number | null; hazirGun: string | null; son: { at: string; kim: string | null } | null };
const KART = "rounded-[9px] border border-border bg-card";
const gunFark = (at: string, bugun: string) => Math.floor((Date.parse(bugun + "T00:00:00Z") - Date.parse(at.slice(0, 10) + "T00:00:00Z")) / 864e5);
const saat = (at: string) => new Date(at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

function Bas({ secili, ozet }: { secili: "siparis" | "bolum"; ozet: [string, number, string?][] }) {
  return (
    <>
      <header className="flex items-end gap-2"><div className="mr-auto"><h1 className="t-sayfa">Üretim</h1><p className="t-yan">Üretimdeki işler, şu an nerede oldukları</p></div>
        <Link href="/oku" aria-label="QR Oku" className="grid size-11 place-items-center rounded-[9px] border border-border bg-card outline-none focus-visible:ring-2 focus-visible:ring-navy"><QrCode className="size-5" aria-hidden /></Link></header>
      <dl className={cn(KART, "mt-3 grid grid-cols-3 divide-x divide-(--satir-cizgi)")}>{ozet.map(([ad, n, renk]) => <div key={ad} className="px-3 py-2"><dd className={cn("sayi text-xl font-medium", n ? renk : undefined)}>{n}</dd><dt className="t-kucuk">{ad}</dt></div>)}</dl>
      <nav aria-label="Görünüm" className="anahtar mt-3 grid w-full grid-cols-2"><Link href="/uretim" aria-current={secili === "siparis" ? "page" : undefined} className="anahtar-oge justify-center">Siparişe Göre</Link><Link href="/uretim?g=bolum" aria-current={secili === "bolum" ? "page" : undefined} className="anahtar-oge justify-center">Bölüme Göre</Link></nav>
    </>
  );
}

function Rota({ k, bolumAd }: { k: UKalem; bolumAd: BolumAd }) {
  return (
    <ol className="mt-1.5 flex items-start" aria-label={`${baslik(k.ad)} rotası`}>
      {k.rota.map((r, i) => { const bitti = r.biten >= r.hedef, su = !bitti && (i === k.su || r.biten > 0n), b = bolumAd.get(r.bolum); return (
        <li key={r.sira} className="flex min-w-0 flex-1 items-start last:flex-none">
          <span className="grid justify-items-center gap-0.5" title={baslik(b?.ad ?? "")}>
            <i aria-hidden className={cn("block size-3.5 rounded-full border-2", bitti ? "border-done bg-done" : su ? "border-navy bg-card shadow-[inset_0_0_0_3px_var(--color-navy)]" : "border-border bg-card")} />
            <span className={cn("sayi text-xs", su ? "font-medium text-navy" : "text-muted-foreground")}>{b?.kod ?? "?"}<span className="sr-only">: {bitti ? "bitti" : su ? "iş burada" : "sırada"}</span></span>
          </span>
          {i < k.rota.length - 1 ? <i aria-hidden className={cn("mt-[6px] h-0.5 min-w-2 flex-1", bitti ? "bg-done" : "bg-border")} /> : null}
        </li>); })}
    </ol>
  );
}

export function UretimTelefon({ satirlar, tumSayi, gecSayi, haftaSayi, bolumAd, acikId, kalemler, q, gecSecili, sira, git, sayfa, toplam, boy, bugun, ilerletir }: {
  satirlar: TSatir[]; tumSayi: number; gecSayi: number; haftaSayi: number; bolumAd: BolumAd; acikId: number; kalemler: UKalem[]; q: string; gecSecili: boolean; sira: string; git: Git; sayfa: number; toplam: number; boy: number; bugun: string; /** Yönetici ya da üretim müdürü. */ ilerletir: boolean;
}) {
  const CIP = "dugme flex shrink-0 items-center gap-1.5 rounded-[9px] border border-border bg-card px-3 outline-none focus-visible:ring-2 focus-visible:ring-navy aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white";
  return (
    <section aria-label="Üretim, telefon görünümü">
      <Bas secili="siparis" ozet={[["Üretimde", tumSayi], ["Geciken", gecSayi, "text-late"], ["Bu Hafta Termin", haftaSayi]]} />
      <form action="/uretim" role="search" className="relative mt-3">
        {sira !== "kategori" ? <input type="hidden" name="sira" value={sira} /> : null}{gecSecili ? <input type="hidden" name="gec" value="1" /> : null}
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input name="q" defaultValue={q} aria-label="Üretimde ara" placeholder="SIP, bayi ya da il" className="h-11 w-full rounded-[9px] border border-input bg-card pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
      </form>
      <nav aria-label="Süzgeç" className="mt-2 flex gap-1.5 overflow-x-auto">
        <Link href={git({ gec: undefined, sayfa: undefined, ac: undefined })} aria-current={!gecSecili ? "page" : undefined} className={CIP}>Tümü <span className="sayi text-xs opacity-75">{tumSayi}</span></Link>
        <Link href={git({ gec: "1", sayfa: undefined, ac: undefined })} aria-current={gecSecili ? "page" : undefined} className={CIP}>Geciken <span className="sayi text-xs opacity-75">{gecSayi}</span></Link>
        <Link href={git({ sira: sira === "termin" ? undefined : "termin", sayfa: undefined, ac: undefined })} aria-pressed={sira === "termin"} className={cn(CIP, "ml-auto", sira === "termin" && "border-navy text-navy")}>Termine Göre</Link>
      </nav>
      {satirlar.length ? <ul className="mt-2 grid grid-cols-1 gap-2">{satirlar.map(({ x, termin, kalan, R, su, hazirGun, son }) => {
        const acik = x.siparis_id === acikId, top = x.parca_toplam ?? 0, hz = x.parca_hazir ?? 0, tamam = top > 0 && hz >= top;
        const burada = R.filter((r) => r.durum === "burada").map((r) => baslik(bolumAd.get(r.bid)?.ad ?? "")), gecikti = kalan !== null && kalan < 0;
        // Bölümde bitirilebilecek kalemler ve gidecekleri yer; hepsi aynı yere gidiyorsa adı düğmede yazar.
        const gidecek = acik && su !== null ? kalemler.flatMap((k) => { const i = k.rota.findIndex((r) => r.yap > 0n && r.bolum === su); return i < 0 ? [] : [k.rota[i + 1] ? baslik(bolumAd.get(k.rota[i + 1].bolum)?.ad ?? "") : "Hazır"]; }) : [];
        const sonraki = new Set(gidecek).size === 1 ? gidecek[0] : null;
        const durgun = son && !tamam ? gunFark(son.at, bugun) : 0;
        const metin = `${x.no} ${x.bayi}: ${hz}/${top} parça hazır.${tamam ? " Üretimi tamamlandı." : burada.length ? ` Şu an ${burada.join(", ")} bölümünde.` : ""}${hazirGun && !tamam ? ` Plana göre ${tarih(hazirGun, true)} günü hazır olacak.` : ""}`;
        return (
          <li key={x.siparis_id} id={`t-${x.siparis_id}`} className={cn(KART, "scroll-mt-28 overflow-hidden", acik && "border-navy")}>
            <Link href={`${git({ ac: acik ? undefined : String(x.siparis_id) })}#t-${x.siparis_id}`} scroll={false} aria-expanded={acik} className="block px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
              <span className="flex items-center gap-2"><span className="sayi text-sm font-medium text-primary"><SipNo no={x.no} /></span>
                <span className={cn("rozet ml-auto", gecikti ? "bg-late-soft text-late" : tamam ? "bg-done-soft text-done" : "bg-tile text-muted-foreground")}>{tamam ? "Sevke hazır" : gecikti ? `${-(kalan ?? 0)} gün gecikti` : termin ? tarih(termin, true) : "Termin yok"}</span>
                <ChevronDown aria-hidden className={cn("size-4 text-muted-foreground transition-transform", acik && "rotate-180")} /></span>
              <span className="mt-0.5 block font-semibold">{x.bayi}</span>
              <span className="block t-kucuk">{[x.il, x.ilce].filter(Boolean).map((v) => baslik(v as string)).join(" · ")}</span>
              <span className="mt-2 flex items-center gap-2"><span aria-hidden className="block h-1.5 flex-1 overflow-hidden rounded-full bg-cubuk"><i className="block h-full bg-done" style={{ width: `${top ? Math.round((hz / top) * 100) : 0}%` }} /></span><span className="sayi text-sm">{hz}/{top} <span className="t-kucuk">parça</span></span></span>
              {tamam ? null : <span className="mt-2 flex flex-wrap gap-1.5">
                {burada.length ? burada.map((b) => <span key={b} className="flex items-center gap-1.5 rounded-[6px] bg-navy-soft px-2 py-0.5 text-sm font-medium text-navy"><i aria-hidden className="size-1.5 rounded-full bg-navy" />{b}</span>) : <span className="rounded-[6px] bg-tile px-2 py-0.5 text-sm text-muted-foreground">Sırada, başlamadı</span>}
                {durgun >= 3 ? <span className="rounded-[6px] bg-warn-soft px-2 py-0.5 text-sm font-medium text-warn">{durgun} gündür hareket yok</span> : null}
              </span>}
            </Link>
            {acik ? (
              <div className="border-t border-(--satir-cizgi)">
                {ilerletir && su !== null && gidecek.length ? <div className="border-b border-(--satir-cizgi) p-3">
                  <p className="mb-2 t-kucuk"><b className="font-medium text-foreground">{baslik(bolumAd.get(su)?.ad ?? "")}</b> bölümündeki kalemler bittiyse hepsini birden geçir ya da aşağıdan tek tek ilerlet.</p>
                  <BolumBitir genis sid={x.siparis_id} no={x.no} bolum={su} bolumAd={baslik(bolumAd.get(su)?.ad ?? "")} kalem={gidecek.length} sonraki={sonraki} /></div> : null}
                {kalemler.length ? <ul>{kalemler.map((k) => { const yi = k.rota.findIndex((r) => r.yap > 0n), yap = yi >= 0 ? k.rota[yi] : null, sn = yap ? k.rota[yi + 1] : null; return (
                  <li key={k.id} className="border-b border-(--satir-cizgi) px-3 py-2.5">
                    <p className="flex items-baseline gap-2 text-sm font-medium"><span className="min-w-0 flex-1">{baslik(k.ad)}</span><span className="sayi shrink-0 font-normal text-muted-foreground">{k.hazir}/{k.parca}</span></p>
                    <Rota k={k} bolumAd={bolumAd} />
                    {k.su >= 0 ? <p className="mt-1 t-kucuk">Şimdi: <b className="font-medium text-foreground">{baslik(bolumAd.get(k.rota[k.su].bolum)?.ad ?? "")}</b></p> : <p className="mt-1 t-kucuk text-done">Bu kalem bitti</p>}
                    {ilerletir && yap ? <KalemIlerlet ad={baslik(k.ad)} adimlar={yap.adimlar} kalan={kutu(yap.yap, MIKTAR)} bolumAd={baslik(bolumAd.get(yap.bolum)?.ad ?? "")} sonraki={sn ? baslik(bolumAd.get(sn.bolum)?.ad ?? "") : null} /> : null}
                  </li>); })}</ul> : <p className="px-3 py-3 t-yan">Bu siparişte rotası olan üretim kalemi yok.</p>}
                <dl className="grid grid-cols-1 gap-1 px-3 py-2.5 text-sm">
                  {hazirGun ? <div className="flex gap-2"><dt className="text-muted-foreground">Plana göre hazır olacağı gün</dt><dd className="sayi ml-auto font-medium">{tarih(hazirGun, true)}</dd></div> : null}
                  {x.termin ? <div className="flex gap-2"><dt className="text-muted-foreground">Müşteri termini</dt><dd className="sayi ml-auto">{tarih(x.termin, true)}</dd></div> : null}
                  {son ? <div className="flex gap-2"><dt className="text-muted-foreground">Son iş bildirimi</dt><dd className="ml-auto text-right"><span className="sayi">{saat(son.at)}</span>{son.kim ? <span className="t-kucuk"> · {son.kim}</span> : null}</dd></div> : null}
                </dl>
                {ilerletir ? <p className="px-3 pb-3 t-kucuk">Yanlış bastıysan <Link href={`/uretim/is/${x.siparis_id}`} className="font-medium text-navy underline">İş Kartı</Link>&apos;ndan geri alınır.</p> : null}
                <p className="flex flex-wrap gap-2 px-3 pb-3"><DurumPaylas baslik={`${x.no} üretim durumu`} metin={metin} /><Link href={`/siparis/${x.siparis_id}`} className="dugme flex items-center justify-center rounded-[9px] border border-border bg-card px-4 outline-none focus-visible:ring-2 focus-visible:ring-navy">Siparişi Aç</Link></p>
              </div>
            ) : null}
          </li>);
      })}</ul> : <p className={cn(KART, "mt-2 px-4 py-8 text-center t-yan")}>{q || gecSecili ? "Bu süzgece uyan iş yok." : "Üretimde iş yok."}</p>}
      <div className="mt-3"><Sayfalama sayfa={sayfa} toplam={toplam} boy={boy} git={(n) => git({ sayfa: String(n), ac: undefined })} /></div>
      <p className="mt-3 text-center t-kucuk">{ilerletir ? <>İlerletmek için siparişe dokun. Ustaların ekranı: </> : <>Burası izleme ekranı. İş bildirmek için </>}<Link href="/uretim/bolum" className="font-medium text-navy underline">Usta Ekranı</Link>.</p>
    </section>
  );
}

export function UretimTelefonBolum({ dolu, bos, tumSayi, gecSayi, termin, gec }: { dolu: { b: { id: number; kod: string; ad: string }; L: Is[] }[]; bos: { id: number; ad: string }[]; tumSayi: number; gecSayi: number; termin: (x: Is) => string | null; gec: (x: Is) => boolean }) {
  return (
    <section aria-label="Üretim, telefon görünümü">
      <Bas secili="bolum" ozet={[["Üretimde", tumSayi], ["Geciken", gecSayi, "text-late"], ["Dolu Bölüm", dolu.length]]} />
      <ul className="mt-3 grid grid-cols-1 gap-2">{dolu.map(({ b, L }) => (
        <li key={b.id} className={cn(KART, "overflow-hidden")}>
          <Link href={`/uretim/bolum/${b.id}`} className="flex items-center gap-2 px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
            <span className="sayi grid h-6 min-w-8 place-items-center rounded-[6px] bg-navy px-1.5 text-xs font-medium text-white">{b.kod}</span><b className="min-w-0 flex-1 truncate font-semibold">{baslik(b.ad)}</b><span className="sayi t-kucuk">{L.length} iş</span></Link>
          <ul>{L.slice(0, 8).map((x) => (
            <li key={x.siparis_id} className="border-t border-(--satir-cizgi)"><Link href={`/uretim?sira=termin&ac=${x.siparis_id}#t-${x.siparis_id}`} className="flex min-h-11 items-center gap-2 px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
              <span className="sayi shrink-0 font-medium text-primary"><SipNo no={x.no} /></span><span className="min-w-0 flex-1 truncate">{x.bayi}</span>
              <span className={cn("sayi shrink-0 t-kucuk", gec(x) && "font-medium text-late")}>{gec(x) ? "gecikti" : tarih(termin(x), true)}</span></Link></li>))}
            {L.length > 8 ? <li className="border-t border-(--satir-cizgi) px-3 py-2 t-kucuk">ve {L.length - 8} iş daha</li> : null}</ul>
        </li>))}</ul>
      {bos.length ? <p className="mt-3 t-kucuk">Boş bölümler: {bos.map((b) => baslik(b.ad)).join(", ")}</p> : null}
    </section>
  );
}

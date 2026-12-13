// Bir siparişin üretim kalemleri: rota, şu anki bölüm, biten miktar ve işlemler.
// Üretim'de açılan sipariş kartında ve İş Kartı'nda aynı tablo kullanılır.
import { Check, FastForward, Undo2 } from "lucide-react";
import { Islem } from "@/components/islem";
import { Tik } from "@/components/tik";
import { adimElleIlerlet, adimMiktarBildir, adimMiktarGeriAl } from "@/lib/islem";
import { MIKTAR, kutu, yaz } from "@/lib/para";
import { baslik } from "@/lib/satis";
import type { UKalem } from "@/lib/uretim";
import { cn } from "@/lib/utils";

export type BolumAd = Map<number, { kod: string; ad: string }>;
const m = (v: bigint) => yaz(v, MIKTAR);
const BIR = 1000n;

/** Rota: yeşil biten bölüm, koyu şu anki bölüm, gri sıradaki. Bölümün tam adı ipucunda ve ekran okuyucuda. */
export function Rota({ k, bolum }: { k: UKalem; bolum: BolumAd }) {
  return (
    <ol aria-label="Rota" className="flex flex-wrap items-center gap-y-1">
      {k.rota.map((r, i) => {
        const b = bolum.get(r.bolum), bitti = r.biten >= r.hedef, su = i === k.su;
        return (
          <li key={r.sira} className="flex items-center">
            {i ? <i aria-hidden className="h-px w-1.5 bg-input" /> : null}
            <span title={`${baslik(b?.ad ?? "")}: ${m(r.biten)} / ${m(r.hedef)}`} className={cn("sayi grid h-6 min-w-9 place-items-center rounded-lg px-1.5 text-xs font-medium", bitti ? "bg-done-soft text-[#14633A]" : su ? "bg-navy text-white" : "bg-yuz text-muted-foreground shadow-gomuk")}>
              {b?.kod ?? "?"}<span className="sr-only"> {baslik(b?.ad ?? "")}, {bitti ? "bitti" : su ? "şu an burada" : "sırada"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Bir kalemin işlemleri: geri al, elle ilerlet, tek dokunuşla bitti ya da miktar gir. Üretim tablosu ve İş Kartı aynısını kullanır. */
export function KalemIslem({ k, bolum, no, yonetir }: { k: UKalem; bolum: BolumAd; no: string; yonetir: boolean }) {
  const su = k.su >= 0 ? k.rota[k.su] : null;
  // Bildirim, önü açık ilk adıma yapılır; geri alma, en son miktar girilmiş adımdan.
  const yap = k.rota.find((r) => r.yap > 0n) ?? null;
  const son = [...k.rota].reverse().find((r) => r.biten > 0n && r.adimlar.some((a) => a.biten > 0)) ?? null;
  const yapAd = yap ? baslik(bolum.get(yap.bolum)?.ad ?? "") : "";
  const tek = yap && k.miktar === BIR && yap.yap === BIR;
  const sonraki = k.rota.filter((r, i) => i > k.su && k.su >= 0);
  return (
    <>
                {yonetir && son ? (
                  <Islem gorunum="ikincil" className="size-9 rounded-full px-0" baslik="Miktarı Geri Al" aciklama={`${no} · ${k.ad}: ${baslik(bolum.get(son.bolum)?.ad ?? "")} bölümünde ${m(son.biten)} ${k.birim} bitmiş görünüyor. Yanlış girildiyse geri al; kayıt silinmez, düzeltme olarak işlenir.`}
                    alanlar={[{ k: "miktar", etiket: `Geri Alınacak Miktar (${k.birim})`, zorunlu: true, ilk: kutu(son.adimlar.reduce((a, x) => a + BigInt(Math.round(x.biten * 1000)), 0n), MIKTAR) }, { k: "neden", etiket: "Neden", tip: "textarea", zorunlu: true }]}
                    onay="Geri Al" islem={adimMiktarGeriAl.bind(null, son.adimlar)}><Undo2 aria-hidden /><span className="sr-only">{k.ad} miktarını geri al</span></Islem>
                ) : null}
                {yonetir && su ? (
                  <Islem gorunum="ikincil" className="size-9 rounded-full px-0" baslik="Elle İlerlet" aciklama={`${no} · ${k.ad}. Kalem seçtiğin bölüme alınır; aradaki bölümler bitmiş sayılır ve her biri geçmişe yazılır.`}
                    alanlar={[{ k: "hedef", etiket: "Hangi Bölüme Alınsın", tip: "select", zorunlu: true, secenek: [...sonraki.map((r) => [String(r.sira), baslik(bolum.get(r.bolum)?.ad ?? "")] as [string, string]), ["son", "Hazır (Bütün Bölümler Bitti)"]] }]}
                    onay="İlerlet" islem={adimElleIlerlet.bind(null, k.id)}><FastForward aria-hidden /><span className="sr-only">{k.ad} kalemini elle ilerlet</span></Islem>
                ) : null}
                {yap ? (tek
                  ? <Tik ad={`${k.ad}: ${yapAd} bitti, sonraki bölüme geç`} islem={adimMiktarBildir.bind(null, yap.adimlar)} />
                  : <Islem gorunum="koyu" className="px-3.5" baslik="Biten Miktarı Bildir" aciklama={`${no} · ${k.ad} · ${yapAd}. Şu an en çok ${m(yap.yap)} ${k.birim} bildirilebilir.`}
                      alanlar={[{ k: "miktar", etiket: `Biten Miktar (${k.birim})`, zorunlu: true, ilk: kutu(yap.yap, MIKTAR) }]} onay="Bildir" islem={adimMiktarBildir.bind(null, yap.adimlar)}><Check aria-hidden />Miktar Gir<span className="sr-only">: {k.ad}</span></Islem>
                ) : su ? <span className="t-yan">Onay bekliyor</span> : null}
    </>
  );
}

export function UretimKalemleri({ kalemler, bolum, no, yonetir }: { kalemler: UKalem[]; bolum: BolumAd; no: string; /** Üretim müdürü ya da yönetici: geri alma ve elle ilerletme görünür. */ yonetir: boolean }) {
  if (!kalemler.length) return <p className="px-5 py-6 t-yan">Bu siparişte üretim kalemi yok. Hizmet ve hazır ürünler üretime girmez.</p>;
  return (
    <div role="table" aria-label={`${no} üretim kalemleri`} className="overflow-x-auto">
      <div className="lg:min-w-[980px]">
        <div role="row" className="grid grid-cols-[92px_minmax(0,1fr)_96px_minmax(200px,auto)_190px_196px] items-center gap-x-4 bg-[#F3F8FC] px-5 py-1.5 t-etiket max-lg:hidden">
          <span role="columnheader">Kod</span><span role="columnheader">Ürün</span><span role="columnheader">Miktar</span><span role="columnheader">Rota</span><span role="columnheader">Şu An</span><span role="columnheader" className="sr-only">İşlem</span>
        </div>
        {kalemler.map((k) => {
          const su = k.su >= 0 ? k.rota[k.su] : null;
          return (
            <div role="row" key={k.id} className="items-center gap-x-4 gap-y-2 border-t border-background bg-card px-5 py-1.5 text-sm max-lg:flex max-lg:flex-wrap max-lg:py-3 lg:grid lg:min-h-12 lg:grid-cols-[92px_minmax(0,1fr)_96px_minmax(200px,auto)_190px_196px]">
              <span role="cell" className="sayi font-semibold text-primary">{k.kod}</span>
              <span role="cell" className="text-base max-lg:basis-[calc(100%-7rem)] lg:truncate" title={k.ad}>{k.ad}</span>
              <span role="cell" className="sayi whitespace-nowrap">{m(k.miktar)} <span className="font-sans text-muted-foreground">{k.birim}</span></span>
              <span role="cell" className="max-lg:flex-1"><Rota k={k} bolum={bolum} /></span>
              <span role="cell" className="min-w-0 max-lg:basis-44 max-lg:flex-1">
                {su ? (
                  <>
                    <span className="block truncate"><b className="font-medium">{baslik(bolum.get(su.bolum)?.ad ?? "")}</b><span className="sayi ml-2 text-muted-foreground">{m(su.biten)} / {m(su.hedef)}</span></span>
                    <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-full shadow-gomuk"><i className="block h-full rounded-full bg-done" style={{ width: `${su.hedef ? Number((su.biten * 100n) / su.hedef) : 0}%` }} /></span>
                  </>
                ) : <span className="inline-flex h-7 items-center gap-1 rounded-[14px] bg-done-soft px-2.5 font-medium text-[#14633A]"><Check className="size-3.5" strokeWidth={2.6} aria-hidden />Hazır</span>}
              </span>
              <span role="cell" className="flex items-center justify-end gap-1.5 max-lg:ml-auto"><KalemIslem k={k} bolum={bolum} no={no} yonetir={yonetir} /></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

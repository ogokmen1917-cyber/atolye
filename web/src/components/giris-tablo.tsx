"use client";
// Giriş yapılan tablo: hakediş kalemleri ve fiyat listesi. Hücreler arasında klavyeyle gezilir,
// Excel'den çok hücre yapıştırılır, hatalı yazım kaydedilmeden önce hücrede görünür.
import { useRef } from "react";
import { MIKTAR, PARA, kutu, oku } from "@/lib/para";
import { cn } from "@/lib/utils";
import { STIL, hucreSinif, izgara, type Tip } from "@/components/tablo";

export type GirisTur = "para" | "miktar" | "metin";
export type GirisSutun<T> = {
  k: string; ad: string; en: string; tip?: Tip;
  /** Salt okunur hücre. `giris` varsa kullanılmaz. */
  hucre?: (x: T) => React.ReactNode;
  giris?: { tur: GirisTur; etiket: (x: T) => string; yer?: string; kilit?: (x: T) => boolean };
  ayak?: React.ReactNode;
};
export type Degisim = { anahtar: string; k: string; v: string };

const basamak = (tur: GirisTur) => (tur === "para" ? PARA : MIKTAR);
/** Hücredeki yazım hatası; yoksa null. Boş hücre hata değildir, zorunluluğu ekran belirler. */
export function hucreHatasi(tur: GirisTur, v: string): string | null {
  if (tur === "metin") return null;
  const r = oku(v, basamak(tur));
  return r.tip === "hata" ? r.neden : null;
}
/** İki yazım aynı değeri mi gösteriyor: "1500" ile "1500,00" aynıdır. */
export function ayniDeger(tur: GirisTur, a: string, b: string): boolean {
  if (tur === "metin") return a === b;
  const x = oku(a, basamak(tur)), y = oku(b, basamak(tur));
  return x.tip === "sayi" && y.tip === "sayi" ? x.v === y.v : x.tip === "bos" && y.tip === "bos";
}

/**
 * `deger` hücrede yazanı, `ilk` kayıtlı değeri verir (yeni satırda null). Değişen hücre lacivert zeminle görünür.
 * Klavye: Enter ve aşağı ok alt satıra, yukarı ok üst satıra geçer; Esc hücreyi kayıtlı değerine döndürür.
 * Yapıştırma: sekme ve satır sonuyla ayrılmış metin, bulunulan hücreden başlayarak sağa ve aşağı dağıtılır.
 */
export function GirisTablo<T>({ ad, sutunlar, satirlar, anahtar, deger, ilk, degis, kapali, soluk, alt, bos, enAz = 760 }: {
  ad: string; sutunlar: GirisSutun<T>[]; satirlar: T[]; anahtar: (x: T) => string;
  deger: (x: T, k: string) => string; ilk: (x: T, k: string) => string | null; degis: (D: Degisim[]) => void;
  kapali?: boolean; soluk?: (x: T) => boolean; alt?: (x: T) => React.ReactNode; bos: React.ReactNode; enAz?: number;
}) {
  const kap = useRef<HTMLDivElement>(null);
  const girisler = sutunlar.filter((s) => s.giris);
  const kilitli = (x: T, s: GirisSutun<T>) => kapali || !!s.giris!.kilit?.(x);

  function odak(satir: number, k: string, yon: 1 | -1) {
    for (let i = satir + yon; i >= 0 && i < satirlar.length; i += yon) {
      const el = kap.current?.querySelector<HTMLInputElement>(`input[data-s="${i}"][data-k="${k}"]:not(:disabled)`);
      if (el) { el.focus(); return; }
    }
  }
  function yapistir(e: React.ClipboardEvent<HTMLInputElement>, satir: number, k: string) {
    const metin = e.clipboardData.getData("text").replace(/\r?\n$/, "");
    if (!/[\t\n]/.test(metin)) return;
    e.preventDefault();
    const sut = girisler.findIndex((s) => s.k === k);
    const D: Degisim[] = [];
    metin.split(/\r?\n/).forEach((cizgi, i) => cizgi.split("\t").forEach((v, j) => {
      const x = satirlar[satir + i], s = girisler[sut + j];
      if (x && s && !kilitli(x, s)) D.push({ anahtar: anahtar(x), k: s.k, v: v.trim() });
    }));
    if (D.length) degis(D);
  }

  const ayakVar = sutunlar.some((s) => s.ayak != null);
  return (
    <div ref={kap} role="table" aria-label={ad} className={STIL.kap}>
      <div className="grid px-5" style={{ ...izgara(sutunlar), minWidth: enAz }}>
        <div role="row" className={STIL.bas}>
          {sutunlar.map((s) => <span key={s.k} role="columnheader" className={cn((s.tip === "sayi" || s.tip === "para") && "text-right")}>{s.ad}</span>)}
        </div>
        {satirlar.map((x, i) => {
          const a = anahtar(x);
          const ek = alt?.(x);
          return (
            <div key={a} role="row" data-satir={a} className={cn(STIL.satir, soluk?.(x) && "bg-yuz")}>
              {sutunlar.map((s) => {
                if (!s.giris) return <span key={s.k} role="cell" className={hucreSinif(s.tip)}>{s.hucre?.(x)}</span>;
                const v = deger(x, s.k), eski = ilk(x, s.k), g = s.giris;
                const hata = hucreHatasi(g.tur, v);
                const kirli = eski == null ? v !== "" : !ayniDeger(g.tur, v, eski);
                const sayisal = g.tur !== "metin";
                return (
                  <span key={s.k} role="cell" className="min-w-0">
                    <input
                      data-s={i} data-k={s.k} aria-label={g.etiket(x)} aria-invalid={hata ? true : undefined} title={hata ?? undefined}
                      inputMode={sayisal ? "decimal" : undefined} autoComplete="off" placeholder={g.yer} disabled={kilitli(x, s)} value={v}
                      onChange={(e) => degis([{ anahtar: a, k: s.k, v: e.target.value }])}
                      onFocus={(e) => e.target.select()}
                      onBlur={() => { if (!sayisal) return; const r = oku(v, basamak(g.tur)); if (r.tip === "sayi" && kutu(r.v, basamak(g.tur)) !== v) degis([{ anahtar: a, k: s.k, v: kutu(r.v, basamak(g.tur)) }]); }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "ArrowDown") { e.preventDefault(); odak(i, s.k, 1); }
                        else if (e.key === "ArrowUp") { e.preventDefault(); odak(i, s.k, -1); }
                        else if (e.key === "Escape") { e.preventDefault(); degis([{ anahtar: a, k: s.k, v: eski ?? "" }]); }
                      }}
                      onPaste={(e) => yapistir(e, i, s.k)}
                      className={cn(
                        "h-[34px] w-full rounded-[9px] border bg-card px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60 md:text-sm",
                        sayisal && "sayi text-right", kirli && !hata && "bg-navy-soft", hata && "ring-2 ring-late",
                      )}
                    />
                    {hata ? <span className="mt-1 block text-right text-xs text-late">{hata}</span> : null}
                  </span>
                );
              })}
              {ek ? <div role="cell" className="col-span-full pb-1">{ek}</div> : null}
            </div>
          );
        })}
        {!satirlar.length ? <div role="row" className={STIL.bos}><span role="cell">{bos}</span></div> : null}
        {ayakVar && satirlar.length ? (
          <div role="row" className={STIL.ayak}>
            {sutunlar.map((s) => <span key={s.k} role="cell" className={hucreSinif(s.tip === "sip" ? "metin" : s.tip)}>{s.ayak}</span>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

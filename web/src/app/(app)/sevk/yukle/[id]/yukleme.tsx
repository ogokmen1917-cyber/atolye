"use client";
// Yükleme: kalemler işaretli gelir, adet − ve + ile değişir. Az yüklenen kalemin kalanı "eksik kalacak"a düşer ve sonraki sevkiyatta gider.
// Parça QR'ı okutulursa o parça işaretlenir. Onaylayınca sevk kaydı oluşur ve Sevkiyat listesine dönülür.
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Box, Check, Clock, Printer, Minus, Plus, QrCode, TriangleAlert, Truck, Users } from "lucide-react";
import { toast } from "sonner";
import { sevkEt, type SevkHazirlik } from "@/lib/islem";
import { tarih } from "@/lib/satis";
import { cn } from "@/lib/utils";

export type Gitmez = { kod: string; ad: string; adet: number; yer: string };
export type Onceki = { id: number; at: string; parca: number; arac: string; not: string | null };
type P = SevkHazirlik["parcalar"][number];

export function Yukleme({ siparis, no, ad, veri, gitmez, onceki, kacinci, ekip, randevu, montajli, yetki }: {
  siparis: number; no: string; ad: string; veri: SevkHazirlik; gitmez: Gitmez[]; onceki: Onceki[]; kacinci: number;
  ekip: string | null; randevu: string | null; montajli: boolean; yetki: boolean;
}) {
  const router = useRouter();
  const kalemler = useMemo(() => [...Map.groupBy(veri.parcalar, (p) => p.kalem).values()], [veri.parcalar]);
  const [secili, setSecili] = useState<Set<number>>(() => new Set(veri.parcalar.map((p) => p.id)));
  const [stok, setStok] = useState<Record<number, string>>(() => Object.fromEntries(veri.stok.map((s) => [s.kalem, String(s.ayrilan).replace(".", ",")])));
  const [qr, setQr] = useState("");
  const [arac, setArac] = useState({ plaka: "", sofor: "", not: "" });
  const [hata, setHata] = useState(veri.hata ?? "");
  const [islem] = useState(() => crypto.randomUUID());
  const [bekliyor, baslat] = useTransition();
  const qrKutu = useRef<HTMLInputElement>(null);
  const ekipsiz = montajli && !ekip;

  const say = (P: P[]) => P.filter((p) => secili.has(p.id)).length;
  /** Kalemin seçili adedini n yapar: önce seçili olanlar korunur, eksikse sıradakiler eklenir. */
  function adet(P: P[], n: number) {
    const k = Math.max(0, Math.min(P.length, n));
    const S = new Set(secili), ic = P.filter((p) => S.has(p.id)), dis = P.filter((p) => !S.has(p.id));
    if (ic.length > k) for (const p of ic.slice(k)) S.delete(p.id); else for (const p of dis.slice(0, k - ic.length)) S.add(p.id);
    setSecili(S);
  }
  function okut(e: React.FormEvent) {
    e.preventDefault();
    const m = qr.trim().toUpperCase().match(/^P?(\d+)$/);
    const p = m ? veri.parcalar.find((x) => x.id === +m[1]) : undefined;
    if (!p) toast.error(`${qr.trim() || "Kod"} bu işin sevke hazır parçalarında yok.`);
    else { setSecili(new Set(secili).add(p.id)); toast.success(`${p.ad} · ${p.no}. parça işaretlendi`); }
    setQr(""); qrKutu.current?.focus();
  }
  function gonder() {
    setHata("");
    baslat(async () => {
      const r = await sevkEt(siparis, [...secili], stok, islem, arac);
      if (r.hata) { setHata(r.hata); return; }
      // Kayıt biter, listeye dönülür; sevk listesi isteyen bildirimdeki düğmeden yazdırır.
      const yol = r.yol;
      toast.success(r.mesaj ?? "Sevk edildi", yol ? { duration: 12000, action: { label: "Sevk Listesini Yazdır", onClick: () => router.push(yol) } } : undefined);
      router.push("/sevk"); router.refresh();
    });
  }

  const giden = secili.size, gidenKalem = kalemler.filter((P) => say(P) > 0).length + veri.stok.filter((s) => (stok[s.kalem] ?? "").trim() && stok[s.kalem] !== "0").length;
  const kalanHazir = veri.parcalar.length - giden, eksikParca = kalanHazir + gitmez.reduce((a, g) => a + g.adet, 0);
  const eksikKalem = kalemler.filter((P) => say(P) < P.length).length + gitmez.length;
  const bos = !kalemler.length && !veri.stok.length;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
      <section aria-label="Sevkiyat özeti" className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk lg:sticky lg:top-40">
        <div className="flex items-center">
          <span><span className="t-kucuk">Hazırlanan</span><b className="block text-[28px] leading-tight font-semibold tracking-[-0.02em]"><span className="sayi font-medium">{kacinci}.</span> Sevkiyat</b></span>
          <span aria-hidden className="ml-auto grid size-12 place-items-center rounded-full bg-navy text-white"><Truck className="size-5" /></span>
        </div>
        <div className="my-3.5 grid grid-cols-2 gap-2">
          <span className="rounded-xl bg-done-soft px-3 py-2.5"><span className="t-kucuk">Gidecek</span><b className="block text-xl font-medium text-done"><span className="sayi">{giden}</span> parça</b><span className="t-kucuk">{gidenKalem} kalem</span></span>
          <span className={cn("rounded-xl px-3 py-2.5", eksikParca ? "bg-late-soft" : "bg-tile")}><span className="t-kucuk">Eksik kalacak</span><b className={cn("block text-xl font-medium", eksikParca ? "text-late" : "text-muted-foreground")}><span className="sayi">{eksikParca}</span> parça</b><span className="t-kucuk">{eksikKalem} kalem</span></span>
        </div>
        {montajli ? (
          <div className={cn("mb-3 flex items-center gap-2.5 rounded-xl px-3 py-2.5", ekipsiz ? "bg-late-soft text-late" : "bg-tile")}>
            {ekipsiz ? <TriangleAlert className="size-[18px] shrink-0" aria-hidden /> : <Users className="size-[18px] shrink-0 text-navy" aria-hidden />}
            <span className="min-w-0"><span className="t-kucuk">Montaj ekibi</span><span className="block font-medium">{ekip ?? "Atanmadı. Montajlı iş ekipsiz sevk edilmez; Montaj ekranından ata."}</span></span>
            {randevu && !ekipsiz ? <span className="ml-auto t-kucuk whitespace-nowrap"><span className="sayi">{tarih(randevu)}</span> sahada</span> : null}
          </div>
        ) : null}
        <div className="mb-2 grid gap-2">
          <input value={arac.plaka} onChange={(e) => setArac({ ...arac, plaka: e.target.value })} maxLength={20} autoComplete="off" aria-label="Araç plakası" placeholder="Araç plakası (isteğe bağlı)"
            className="h-10 w-full rounded-xl bg-card px-3 text-base uppercase ring-1 ring-border outline-none placeholder:text-muted-foreground placeholder:normal-case focus-visible:ring-2 focus-visible:ring-navy" />
          <input value={arac.sofor} onChange={(e) => setArac({ ...arac, sofor: e.target.value })} maxLength={80} aria-label="Şoför" placeholder="Şoför (isteğe bağlı)"
            className="h-10 w-full rounded-xl bg-card px-3 text-base ring-1 ring-border outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
          <input value={arac.not} onChange={(e) => setArac({ ...arac, not: e.target.value })} maxLength={500} aria-label="Sevk notu" placeholder="Not (isteğe bağlı)"
            className="h-10 w-full rounded-xl bg-card px-3 text-base ring-1 ring-border outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
        </div>
        <form onSubmit={okut} className="relative">
          <QrCode className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-navy" aria-hidden />
          <input ref={qrKutu} value={qr} onChange={(e) => setQr(e.target.value)} aria-label="Parça QR kodu" placeholder="Parça QR'ını okut, kendisi işaretlensin"
            className="h-11 w-full rounded-xl bg-card pr-3 pl-10 text-base ring-1 ring-border outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy" />
        </form>
        {hata ? <p role="alert" className="mt-3 rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
        <button type="button" onClick={gonder} disabled={bekliyor || ekipsiz || !yetki || (!giden && !veri.stok.length)}
          className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-md bg-done text-base font-medium text-white outline-none hover:bg-done/90 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-45">
          <Check className="size-[18px]" aria-hidden />{bekliyor ? "Kaydediliyor…" : "Onayla ve Sevk Et"}
        </button>
        <p className="mt-2 text-center t-kucuk">{!yetki ? "Sevk etme yetkisi sevkiyat sorumlusunda ve yöneticide." : `${no} · ${ad} için ${kacinci}. sevkiyat kaydı oluşur.`}</p>
      </section>

      <div className="grid min-w-0 gap-3.5">
        {!bos ? (
          <div className="flex flex-wrap items-center gap-3.5 rounded-2xl bg-done-soft/50 px-4 py-3.5 ring-1 ring-done/30">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-done text-white"><Box className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <b className="block font-medium">Yükleme alanında <span className="sayi">{kalemler.filter((P) => say(P) > 0).length} / {kalemler.length}</span> kalem</b>
              <span className="t-yan">Hazır olanlar işaretli gelir; gitmeyecek olanın işaretini kaldır ya da adedini azalt.</span>
              <span aria-hidden className="mt-2 block h-1.5 rounded-full bg-done-soft"><i className="block h-full rounded-full bg-done" style={{ width: `${veri.parcalar.length ? (giden / veri.parcalar.length) * 100 : 0}%` }} /></span>
            </span>
            <span className="flex gap-2">
              <button type="button" onClick={() => setSecili(new Set(veri.parcalar.map((p) => p.id)))} className="h-9 rounded-md bg-card px-3.5 text-sm font-medium ring-1 ring-border hover:bg-tile">Hepsini Seç</button>
              <button type="button" onClick={() => setSecili(new Set())} className="h-9 rounded-md bg-card px-3.5 text-sm font-medium ring-1 ring-border hover:bg-tile">Hiçbiri</button>
            </span>
          </div>
        ) : null}

        <section aria-label="Sevke hazır" className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          <h2 className="flex items-baseline gap-2 px-4 py-3 font-medium">Sevke hazır<span className="t-kucuk font-normal">{kalemler.length + veri.stok.length} kalem · adet hazır olandan fazla olamaz</span></h2>
          {kalemler.map((P) => {
            const n = say(P), tam = n === P.length;
            return (
              <div key={P[0].kalem} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-t border-border px-4 py-2.5 sm:grid-cols-[32px_minmax(0,1fr)_auto_auto]">
                <button type="button" role="checkbox" aria-checked={tam ? true : n ? "mixed" : false} aria-label={`${P[0].ad} yüklensin`} onClick={() => adet(P, n ? 0 : P.length)}
                  className={cn("grid size-8 place-items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-navy", n ? "bg-done text-white" : "ring-[1.5px] ring-border ring-inset")}>
                  {n ? (tam ? <Check className="size-4" aria-hidden /> : <Minus className="size-4" aria-hidden />) : null}
                </button>
                <span className="min-w-0"><span className="block truncate font-medium">{P[0].ad}</span><span className="t-yan"><span className="sayi font-medium text-primary">{P[0].kod}</span> · hazır <span className="sayi">{P.length}</span></span></span>
                {n < P.length ? <span className="max-sm:col-start-2 max-sm:row-start-2"><span className="inline-flex h-7 items-center gap-1.5 text-sm font-medium whitespace-nowrap text-warn"><Clock className="size-3.5" aria-hidden /><span className="sayi">{P.length - n}</span>eksik kalır</span></span> : <span className="max-sm:hidden" />}
                <span className="flex items-center gap-1 max-sm:col-start-3 max-sm:row-start-1">
                  <button type="button" onClick={() => adet(P, n - 1)} disabled={!n} aria-label={`${P[0].ad} bir azalt`} className="grid size-9 place-items-center rounded-full bg-card ring-1 ring-border hover:bg-tile disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
                  <output aria-label={`${P[0].ad} gidecek adet`} className="sayi w-10 text-center text-lg font-medium">{n}</output>
                  <button type="button" onClick={() => adet(P, n + 1)} disabled={tam} aria-label={`${P[0].ad} bir artır`} className="grid size-9 place-items-center rounded-full bg-card ring-1 ring-border hover:bg-tile disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
                </span>
              </div>
            );
          })}
          {veri.stok.map((s) => (
            <div key={s.kalem} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 border-t border-border px-4 py-2.5">
              <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-navy-soft text-navy"><Box className="size-4" /></span>
              <span className="min-w-0"><span className="block truncate font-medium">{s.ad}</span><span className="t-yan"><span className="sayi font-medium text-primary">{s.kod}</span> · stoktan, ayrılmış <span className="sayi">{String(s.ayrilan).replace(".", ",")}</span> {s.birim}</span></span>
              <input inputMode="decimal" aria-label={`${s.ad} stoktan giden miktar`} value={stok[s.kalem] ?? ""} onChange={(e) => setStok({ ...stok, [s.kalem]: e.target.value })}
                className="sayi h-9 w-20 rounded-xl bg-card px-2 text-right text-base ring-1 ring-border outline-none focus-visible:ring-2 focus-visible:ring-navy" />
            </div>
          ))}
          {veri.stoksuz?.length ? <div role="note" className="border-t border-border bg-warn-soft px-4 py-3 text-sm text-warn">
            <p className="font-semibold">Stokta olmayan hazır ürün var, bunlar yüklenemez:</p>
            <ul className="mt-1 space-y-0.5">{veri.stoksuz.map((s, i) => <li key={i}><span className="sayi font-medium">{s.kod}</span> {s.ad} · {String(s.eksik).replace(".", ",")} {s.birim}</li>)}</ul>
            <p className="mt-1">Önce <Link href="/depo" className="font-semibold underline">Depo</Link> ekranında stok girişi yapılmalı.</p>
          </div> : null}
          {bos ? <p className="border-t border-border px-4 py-10 text-center t-yan">Sevke hazır parça ya da ayrılmış stok yok. Üretimde parça hazır oldukça burada görünür.</p> : null}
        </section>

        {gitmez.length ? (
          <section aria-label="Bu sevkiyatta gitmeyecekler" className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
            <h2 className="flex items-center px-4 py-3 font-medium">Bu sevkiyatta gitmeyecekler<span className="ml-auto inline-flex h-7 items-center rounded-lg bg-late-soft px-2.5 text-sm font-medium text-late"><span className="sayi">{gitmez.length}</span>&nbsp;kalem · <span className="sayi">{gitmez.reduce((a, g) => a + g.adet, 0)}</span>&nbsp;parça</span></h2>
            {gitmez.map((g) => (
              <div key={g.kod + g.ad} className="flex flex-wrap items-baseline gap-x-3 border-t border-border px-4 py-2.5">
                <span className="min-w-0 flex-1"><span className="font-medium">{g.ad}</span> <span className="t-yan">· {g.kod}</span></span>
                <span className="t-yan"><span className="sayi">{g.adet}</span> adet · {g.yer}</span>
              </div>
            ))}
          </section>
        ) : null}

        {onceki.map((o, i) => (
          <div key={o.id} className="flex items-center gap-2.5 rounded-2xl bg-card px-4 py-3 shadow-kabarik-kucuk">
            <Check className="size-4 text-done" aria-hidden />
            <span><b className="font-medium">{i + 1}. Sevkiyat</b> <span className="t-yan">· <span className="sayi">{new Date(o.at).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" })}</span> · <span className="sayi">{o.parca}</span> parça{o.arac ? ` · ${o.arac}` : ""}</span>{o.not ? <span className="block t-kucuk">{o.not}</span> : null}</span>
            <Link href={`/sevk/liste/${o.id}`} className="ml-auto inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm font-medium shadow-gomuk hover:bg-accent"><Printer className="size-4 text-navy" aria-hidden />Sevk Listesi</Link>
          </div>
        ))}
      </div>
    </div>
  );
}

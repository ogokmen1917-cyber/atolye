"use client";
// Sevk Et: sevke hazır parçalar kalem kalem listelenir, hepsi işaretli gelir. Parçalı sevkte gitmeyecekler işaretten çıkarılır.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Truck, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { sevkEt, sevkHazirlik, type SevkHazirlik } from "@/lib/islem";

export function SevkEt({ siparis, no, ad }: { siparis: number; no: string; ad: string }) {
  const router = useRouter();
  const [veri, setVeri] = useState<SevkHazirlik | null>(null);
  const [acik, setAcik] = useState(false);
  const [secili, setSecili] = useState<number[]>([]);
  const [stok, setStok] = useState<Record<number, string>>({});
  const [islem, setIslem] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  function ac() {
    setAcik(true); setVeri(null); setHata(""); setIslem(crypto.randomUUID());
    baslat(async () => {
      const v = await sevkHazirlik(siparis);
      setVeri(v); setSecili(v.parcalar.map((p) => p.id)); setStok(Object.fromEntries(v.stok.map((s) => [s.kalem, String(s.ayrilan).replace(".", ",")])));
      if (v.hata) setHata(v.hata);
    });
  }
  function gonder() {
    setHata("");
    baslat(async () => {
      const r = await sevkEt(siparis, secili, stok, islem);
      if (r.hata) { setHata(r.hata); return; }
      setAcik(false); toast.success(r.mesaj ?? "Sevk edildi"); router.refresh();
    });
  }
  const kalemler = veri ? [...Map.groupBy(veri.parcalar, (p) => p.kalem).values()] : [];
  const ekipsiz = veri?.teslim === "montajli" && !veri.ekip;

  return (
    <>
      <button type="button" onClick={ac} className="relative z-10 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[18px] bg-navy px-3.5 text-sm font-medium whitespace-nowrap text-white shadow-[0_2px_6px_rgb(45_40_30/0.18)] outline-none hover:bg-navy/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 [&_svg]:size-4">
        <QrCode aria-hidden />Yükle<span className="sr-only"> · Sevk Et: {no} {ad}</span>
      </button>
      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Sevk Et · <span className="sayi text-primary">{no}</span></DialogTitle>
            <DialogDescription>{ad}. Yüklenen parçaları işaretli bırak; gitmeyecek olanın işaretini kaldır, sonraki sevkte gider.</DialogDescription>
          </DialogHeader>
          {hata ? <p role="alert" className="rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
          {ekipsiz ? <p role="alert" className="rounded-xl bg-[#FFE9E0] px-3 py-2 text-sm text-[#B93A0C]">Montaj ekibi atanmamış. Montajlı iş ekip atanmadan sevk edilmez; önce Montaj ekranından ekip ata.</p> : null}
          {!veri ? <p aria-busy="true" className="py-10 text-center t-yan">Hazır parçalar okunuyor…</p> : (
            <div className="min-h-0 flex-1 overflow-y-auto rounded-2xl bg-yuz">
              {kalemler.map((P) => {
                const ids = P.map((p) => p.id), n = ids.filter((i) => secili.includes(i)).length;
                return (
                  <label key={P[0].kalem} className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-background px-3 py-2 text-sm last:border-b-0">
                    <input type="checkbox" className="size-4 shrink-0 accent-[var(--navy)]" checked={n === ids.length} ref={(e) => { if (e) e.indeterminate = n > 0 && n < ids.length; }}
                      onChange={() => setSecili(n === ids.length ? secili.filter((i) => !ids.includes(i)) : [...new Set([...secili, ...ids])])} />
                    <span className="sayi w-20 shrink-0 font-medium text-primary">{P[0].kod}</span>
                    <span className="min-w-0 flex-1">{P[0].ad}</span>
                    {ids.length > 1 ? (
                      <Input inputMode="numeric" aria-label={`${P[0].ad} kaç parça gidecek`} value={String(n)} onClick={(e) => e.preventDefault()}
                        onChange={(e) => { const k = Math.max(0, Math.min(ids.length, +e.target.value.replace(/\D/g, "") || 0)); setSecili([...secili.filter((i) => !ids.includes(i)), ...ids.slice(0, k)]); }}
                        className="sayi h-9 w-14 text-right" />
                    ) : null}
                    <span className="sayi shrink-0 t-yan">{ids.length > 1 ? `/ ${ids.length}` : "1"} parça</span>
                  </label>
                );
              })}
              {veri.stok.map((s) => (
                <div key={s.kalem} className="flex min-h-12 items-center gap-3 border-b border-background px-3 py-2 text-sm last:border-b-0">
                  <span className="t-kucuk w-4 shrink-0" />
                  <span className="sayi w-20 shrink-0 font-medium text-primary">{s.kod}</span>
                  <span className="min-w-0 flex-1">{s.ad} <span className="t-yan">(stoktan, ayrılmış {String(s.ayrilan).replace(".", ",")} {s.birim})</span></span>
                  <Input inputMode="decimal" aria-label={`${s.ad} stoktan giden miktar`} value={stok[s.kalem] ?? ""} onChange={(e) => setStok({ ...stok, [s.kalem]: e.target.value })} className="sayi h-9 w-20 text-right" />
                </div>
              ))}
              {!kalemler.length && !veri.stok.length ? <p className="px-4 py-10 text-center t-yan">Sevke hazır parça ya da ayrılmış stok yok.</p> : null}
            </div>
          )}
          <DialogFooter className="items-center">
            <p className="mr-auto t-yan"><b className="sayi font-semibold text-foreground">{secili.length}</b> / <span className="sayi">{veri?.parcalar.length ?? 0}</span> parça yüklenecek</p>
            <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setAcik(false)}>Vazgeç</Button>
            <Button type="button" className="h-10 px-5" disabled={bekliyor || !veri || ekipsiz || (!secili.length && !veri.stok.length)} onClick={gonder}>{bekliyor && veri ? "Kaydediliyor…" : "Sevk Et"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

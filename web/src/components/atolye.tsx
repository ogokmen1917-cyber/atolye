"use client";
// Atölye sayfasının düğmeleri: satır sonundaki ok (siparişi bölümde bitir), kalem satırındaki +1 ve onay, TV modu.
// Düğmeler bilerek küçük ve çerçeveli: ekranın ağırlığı işte, düğmede değil.
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Monitor, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adimMiktarBildir, siparisBolumBitir, type AdimPay, type Sonuc } from "@/lib/islem";
import { cn } from "@/lib/utils";

const YUVARLAK = "grid size-[34px] shrink-0 place-items-center rounded-full border bg-card outline-none transition-colors focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-50";

function useCalistir() {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  const calistir = (f: () => Promise<Sonuc>, sonra?: () => void) => baslat(async () => {
    const r = await f();
    if (r.hata) { toast.error(r.hata); return; }
    toast.success(r.mesaj ?? "Kaydedildi");
    sonra?.();
    router.refresh();
  });
  return { bekliyor, calistir };
}

/** Satır sonundaki ok: siparişin şu anki bölümdeki kalemlerini bitmiş sayar ve sıradaki bölüme geçirir. Önce sorar. */
export function BolumBitir({ sid, no, bolum, bolumAd, kalem, sonraki, acil }: { sid: number; no: string; bolum: number; bolumAd: string; kalem: number; sonraki: string | null; acil?: boolean }) {
  const [acik, setAcik] = useState(false);
  const [islem, setIslem] = useState("");
  const { bekliyor, calistir } = useCalistir();
  return (
    <>
      <button type="button" data-tv-gizle aria-label={`${no}: ${bolumAd} bitti, sıradaki bölüme geçir`} title="Sıradaki bölüme geçir"
        onClick={() => { setIslem(crypto.randomUUID()); setAcik(true); }}
        className={cn(YUVARLAK, acil ? "border-done bg-done-soft text-done" : "border-input text-done hover:border-done hover:bg-done-soft")}>
        <ChevronRight className="size-4" strokeWidth={2.2} aria-hidden />
      </button>
      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{bolumAd} Bitti mi?</DialogTitle>
            <DialogDescription>
              <span className="sayi">{no}</span> siparişinin {bolumAd} bölümünde bekleyen <span className="sayi">{kalem}</span> kalemi bitmiş sayılır{sonraki ? <> ve {sonraki} bölümüne geçer</> : null}. Kalemi tek tek ilerletmek için satırı aç.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAcik(false)}>Vazgeç</Button>
            <Button disabled={bekliyor} onClick={() => calistir(() => siparisBolumBitir(sid, bolum, islem), () => setAcik(false))}>{bekliyor ? "Geçiriliyor…" : "Sıradakine Geçir"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}


/** Kalem satırı: +1 (bir adet bitti) ve onay (bu bölümdeki kalanın hepsi bitti). */
export function KalemMini({ ad, adimlar, kalan, bolumAd }: { ad: string; adimlar: AdimPay[]; kalan: string; bolumAd: string }) {
  const { bekliyor, calistir } = useCalistir();
  const bir = kalan !== "1";
  return (
    <span data-tv-gizle className="inline-flex items-center gap-1.5">
      {bir ? <button type="button" disabled={bekliyor} className="inline-flex h-[34px] items-center rounded-[9px] border border-border bg-card px-2.5 text-xs font-semibold whitespace-nowrap hover:bg-tile disabled:opacity-50" aria-label={`${ad}: ${bolumAd} bölümünde 1 adet bitti`} title="1 adet bitti"
        onClick={() => calistir(() => adimMiktarBildir(adimlar, { miktar: "1", islem: crypto.randomUUID() }))}>1 Bitti</button> : null}
      <button type="button" disabled={bekliyor} className="inline-flex h-[34px] items-center gap-1 rounded-[9px] bg-done px-2.5 text-xs font-semibold whitespace-nowrap text-white hover:bg-done/90 disabled:opacity-50" aria-label={`${ad}: ${bolumAd} bölümünde kalan ${kalan} bitti`} title={`Kalan ${kalan} bitti`}
        onClick={() => calistir(() => adimMiktarBildir(adimlar, { miktar: kalan, islem: crypto.randomUUID() }))}><Check className="size-3.5" strokeWidth={2.4} aria-hidden />{bir ? "Hepsi Bitti" : "Bitti"}</button>
    </span>
  );
}

/** TV modu: menü ve düğmeler gizlenir, sayfa dakikada bir kendini yeniler. Fabrikadaki ekran için. */
export function TvModu({ acik }: { acik: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!acik) return;
    document.documentElement.classList.add("tv");
    const t = setInterval(() => router.refresh(), 60_000);
    return () => { clearInterval(t); document.documentElement.classList.remove("tv"); };
  }, [acik, router]);
  return null;
}

export function TvDugme({ acik, href }: { acik: boolean; href: string }) {
  const router = useRouter();
  return (
    <button type="button" aria-pressed={acik} title={acik ? "TV modundan çık" : "TV modu: fabrikadaki ekran için"} aria-label={acik ? "TV modundan çık" : "TV modu"}
      onClick={() => { if (!acik) document.documentElement.requestFullscreen?.().catch(() => {}); else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); router.push(href); }}
      className={cn("grid size-9 place-items-center rounded-md border border-input bg-card text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy", acik && "fixed top-3 right-3 z-50")}>
      {acik ? <X className="size-4" aria-hidden /> : <Monitor className="size-4" aria-hidden />}
    </button>
  );
}

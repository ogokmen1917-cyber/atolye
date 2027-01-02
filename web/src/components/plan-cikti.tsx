"use client";
// Sevk Planı'nın çıktı düğmeleri: Yazdır ve PDF açıkta, diğerleri Paylaş menüsünde.
import { useEffect, useRef, useState } from "react";
import { FileDown, Printer, Share } from "lucide-react";
import { toast } from "sonner";
import { PlanAktar, type AktarSatir } from "@/components/plan-aktar";
import { PlanEposta } from "@/components/plan-eposta";
import { ExcelDugme } from "@/components/rapor-arac";
import { indir } from "@/lib/dosya-arac";
import type { Ekip, PlanBelge } from "@/lib/plan-ortak";
import type { Sat, Sut } from "@/lib/rapor";

const DUGME = "dugme inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy";
const SATIR = "flex h-10 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm font-medium outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-50";

export function PlanCikti({ belge, excel, aktar }: { belge: PlanBelge; excel: { ad: string; sutunlar: Sut[]; satirlar: Sat[] }; aktar: { ekipler: Ekip[]; satirlar: AktarSatir[] } | null }) {
  const [acik, setAcik] = useState(false), [pdfte, setPdfte] = useState(false);
  const kutu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!acik) return;
    const d = (e: PointerEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false); };
    const t = (e: KeyboardEvent) => { if (e.key === "Escape") setAcik(false); };
    document.addEventListener("pointerdown", d); document.addEventListener("keydown", t);
    return () => { document.removeEventListener("pointerdown", d); document.removeEventListener("keydown", t); };
  }, [acik]);

  const pdf = async () => {
    setPdfte(true);
    try {
      const { planPdf } = await import("@/lib/plan-pdf");
      const b = await planPdf(belge, new Date().toLocaleString("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }));
      const ad = `${belge.dosya}.pdf`, dosya = new File([b], ad, { type: "application/pdf" });
      // Telefonda paylaşma penceresi açılır (WhatsApp, e-posta, Dosyalar); bilgisayarda iner.
      if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [dosya] })) {
        try { await navigator.share({ files: [dosya], title: `${belge.baslik} · ${belge.alt}` }); return; }
        catch (e) { if ((e as Error)?.name === "AbortError") return; }
      }
      indir(b, ad);
      toast.success("PDF indirildi");
    } catch { toast.error("PDF hazırlanamadı. Bağlantını kontrol edip tekrar dene."); }
    finally { setPdfte(false); }
  };

  return (
    <div className="flex shrink-0 items-center gap-2 print:hidden">
      <button type="button" className={`${DUGME} max-md:hidden`} onClick={() => window.print()}><Printer className="size-4" aria-hidden />Yazdır</button>
      <button type="button" disabled={pdfte} onClick={pdf} className="dugme inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-foreground px-3.5 text-background outline-none hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-60"><FileDown className="size-4" aria-hidden />{pdfte ? "Hazırlanıyor…" : "PDF"}</button>
      <div ref={kutu} className="relative">
        <button type="button" aria-expanded={acik} aria-label="Paylaş" onClick={() => setAcik(!acik)} className={`${DUGME} max-md:w-11 max-md:px-0`}><Share className="size-4" aria-hidden /><span className="max-md:hidden">Paylaş</span></button>
        {/* Menü kapanınca da yerinde durur: Excel'den yapıştırma penceresi içinden açılıyor. */}
        <div hidden={!acik} onClick={(e) => { if ((e.target as Element).closest("button")) setAcik(false); }} className="absolute top-[calc(100%+6px)] right-0 z-30 w-60 rounded-lg border border-input bg-card p-1.5">
          <PlanEposta belge={belge} sinif={SATIR} />
          <button type="button" className={`${SATIR} md:hidden`} onClick={() => window.print()}><Printer className="size-4 text-navy" aria-hidden />Yazdır</button>
          <ExcelDugme {...excel} sinif={SATIR} yazi="Excel olarak indir" />
          {aktar ? <PlanAktar {...aktar} sinif={SATIR} ad="Excel'den yapıştır" /> : null}
        </div>
      </div>
    </div>
  );
}

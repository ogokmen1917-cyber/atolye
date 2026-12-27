"use client";
// Siparişin üretim durumunu tek dokunuşla paylaşır: telefonun paylaşım menüsü açılır, yoksa metin panoya kopyalanır.
import { Share2 } from "lucide-react";
import { toast } from "sonner";

export function DurumPaylas({ baslik, metin }: { baslik: string; metin: string }) {
  const paylas = async () => {
    try {
      if (navigator.share) { await navigator.share({ title: baslik, text: metin }); return; }
      await navigator.clipboard.writeText(metin);
      toast.success("Durum kopyalandı, istediğin yere yapıştır");
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") toast.error("Paylaşılamadı, tekrar dene");
    }
  };
  return (
    <button type="button" onClick={paylas} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-[9px] bg-navy px-4 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2">
      <Share2 className="size-4" aria-hidden /> Durumu Paylaş
    </button>
  );
}

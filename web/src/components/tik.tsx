"use client";
// Tek dokunuşla bitirme: 1 adetlik kalemde pencere açmadan bildirir.
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import type { Sonuc } from "@/lib/islem";
import { cn } from "@/lib/utils";

export function Tik({ islem, ad, buyuk }: { islem: (f: Record<string, string>) => Promise<Sonuc>; ad: string; buyuk?: boolean }) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  return (
    <button type="button" disabled={bekliyor} aria-label={ad} title={ad}
      onClick={() => baslat(async () => {
        const r = await islem({ miktar: "1", islem: crypto.randomUUID() });
        if (r.hata) { toast.error(r.hata); return; }
        toast.success(r.mesaj ?? "Bitti");
        router.refresh();
      })}
      className={cn("grid shrink-0 place-items-center rounded-full bg-navy text-white shadow-[5px_5px_14px_rgb(61_108_196/0.35)] outline-none hover:bg-navy/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-60", buyuk ? "h-12 flex-1 rounded-2xl" : "size-10")}>
      <Check className="size-5" strokeWidth={2.6} aria-hidden />
    </button>
  );
}

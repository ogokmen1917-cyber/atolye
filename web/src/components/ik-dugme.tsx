"use client";
import { useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Check, Eye, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { belgeAc, gorevYap } from "@/lib/ik-islem";
import type { Sonuc } from "@/lib/islem";
import { cn } from "@/lib/utils";

const bosIzle = () => () => {};
/** Ekranın ana düğmesini üst menünün alt satırına taşır. Yalnız kendi adresi açıkken görünür. */
export function MenuDugme({ yol, children }: { yol: string; children: React.ReactNode }) {
  const kap = useSyncExternalStore(bosIzle, () => document.getElementById("modul-dugme"), () => null);
  return usePathname() === yol && kap ? createPortal(children, kap) : null;
}

/** Tek basışlık işlem; pencere açmaz. */
export function Tikla({ islem, children, className, etiket }: { islem: () => Promise<Sonuc>; children: React.ReactNode; className?: string; etiket?: string }) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  return (
    <button type="button" aria-label={etiket} title={etiket} disabled={bekliyor} className={cn("outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-50", className)}
      onClick={() => baslat(async () => { const r = await islem(); if (r.hata) toast.error(r.hata); else { toast.success(r.mesaj ?? "Kaydedildi"); router.refresh(); } })}>{children}</button>
  );
}
export function GorevTik({ id, yapildi, ad }: { id: number; yapildi: boolean; ad: string }) {
  return (
    <Tikla islem={() => gorevYap(id, !yapildi)} etiket={yapildi ? `${ad}: yeniden aç` : `${ad}: yapıldı`} className={cn("group grid size-10 shrink-0 place-items-center rounded-xl", yapildi && "text-muted-foreground")}>
      <span className={cn("grid size-6 place-items-center rounded-[7px] border-2 border-input text-transparent group-hover:border-done group-hover:text-done", yapildi && "border-transparent bg-tile text-muted-foreground")}>{yapildi ? <RotateCcw className="size-3.5" aria-hidden /> : <Check className="size-4" aria-hidden />}</span>
    </Tikla>
  );
}
export function BelgeAc({ id, ad }: { id: number; ad: string }) {
  const [bekliyor, setB] = useState(false);
  return (
    <button type="button" disabled={bekliyor} aria-label={`${ad} belgesini aç`} title="Aç" className="grid size-9 place-items-center rounded-xl text-muted-foreground outline-none hover:bg-navy-soft hover:text-foreground focus-visible:ring-2 focus-visible:ring-navy"
      onClick={async () => { const w = window.open("", "_blank"); setB(true); const r = await belgeAc(id); setB(false); if (r.url && w) { w.opener = null; w.location.href = r.url; } else { w?.close(); toast.error(r.hata ?? "Açılır pencereye izin ver."); } }}><Eye className="size-[18px]" aria-hidden /></button>
  );
}

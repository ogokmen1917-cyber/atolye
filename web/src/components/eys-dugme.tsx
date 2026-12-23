"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Printer } from "lucide-react";
import { toast } from "sonner";
import { ACIK } from "@/components/eys";
import { dosyaAc } from "@/lib/eys-islem";
import { eysYukle } from "@/lib/eys-yukle";
import type { Sonuc } from "@/lib/islem";
import { cn } from "@/lib/utils";

/** Dosya seçer ya da telefonda fotoğraf çeker, yükler ve yolu kaydeder. */
export function EysYukle({ yer, kaydet, kabul = "image/*,.pdf", className, children, etiket }: { yer: string; kaydet: (yol: string) => Promise<Sonuc>; kabul?: string; className?: string; children: React.ReactNode; etiket?: string }) {
  const g = useRef<HTMLInputElement>(null), router = useRouter(), [d, setD] = useState(false);
  return (
    <>
      <input ref={g} type="file" hidden accept={kabul} aria-label={etiket} onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        setD(true);
        const y = await eysYukle(yer, f), r = y.yol ? await kaydet(y.yol) : { hata: y.hata };
        setD(false); if (g.current) g.current.value = "";
        if (r.hata) toast.error(r.hata); else { toast.success(r.mesaj ?? "Yüklendi"); router.refresh(); }
      }} />
      <button type="button" disabled={d} onClick={() => g.current?.click()} aria-label={etiket} className={cn(ACIK, className)}>{d ? "Yükleniyor…" : children}</button>
    </>
  );
}
/** Dosyayı yeni sekmede açar ya da indirir. Bağlantı bir dakika geçerlidir. */
export function DosyaAc({ kova = "eys", yol, indir, className, children, etiket }: { kova?: "eys" | "ozluk"; yol: string; indir?: string; className?: string; children: React.ReactNode; etiket?: string }) {
  const [b, setB] = useState(false);
  return <button type="button" disabled={b} aria-label={etiket} className={cn("outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-50", className)} onClick={async () => {
    const w = indir ? null : window.open("", "_blank"); setB(true); const r = await dosyaAc(kova, yol, indir); setB(false);
    if (r.url && indir) window.location.href = r.url; else if (r.url && w) { w.opener = null; w.location.href = r.url; } else { w?.close(); toast.error(r.hata ?? "Açılır pencereye izin ver."); }
  }}>{children}</button>;
}
export function Yazdir({ className, children = "Yazdır" }: { className?: string; children?: React.ReactNode }) { return <button type="button" onClick={() => window.print()} className={cn(ACIK, className)}><Printer aria-hidden />{children}</button>; }

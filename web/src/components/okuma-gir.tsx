"use client";
// İmzalı tebliğ listesine göre dokümanı okuyan kişileri topluca işaretler.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ACIK } from "@/components/eys";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { okumaYaz } from "@/lib/eys-islem";
import { cn } from "@/lib/utils";

export function OkumaGir({ id, L }: { id: number; L: { id: number; ad: string }[] }) {
  const router = useRouter(), [acik, setAcik] = useState(false), [S, setS] = useState<number[]>([]), [b, baslat] = useTransition();
  return (
    <>
      <button type="button" onClick={() => { setS([]); setAcik(true); }} className={cn(ACIK, "mt-3 w-full")}>Okuyanları İşaretle</button>
      <Dialog open={acik} onOpenChange={setAcik}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Okuyanları İşaretle</DialogTitle><DialogDescription>Tebliğ listesini imzalayan kişileri seç.</DialogDescription></DialogHeader>
        <button type="button" onClick={() => setS(S.length === L.length ? [] : L.map((k) => k.id))} className="justify-self-start text-sm underline underline-offset-4">{S.length === L.length ? "Seçimi Kaldır" : "Hepsini Seç"}</button>
        <ul className="max-h-[50dvh] overflow-y-auto">{L.map((k) => <li key={k.id}><label className="flex min-h-11 items-center gap-3 border-b border-border text-sm"><input type="checkbox" checked={S.includes(k.id)} onChange={(e) => setS(e.target.checked ? [...S, k.id] : S.filter((x) => x !== k.id))} className="size-5 accent-[var(--navy)]" />{k.ad}</label></li>)}</ul>
        <DialogFooter><Button type="button" variant="outline" className="h-10 px-4" onClick={() => setAcik(false)}>Vazgeç</Button><Button type="button" disabled={!S.length || b} className="h-10 px-5" onClick={() => baslat(async () => { const r = await okumaYaz(id, S); if (r.hata) { toast.error(r.hata); return; } setAcik(false); toast.success(r.mesaj); router.refresh(); })}>{S.length ? `${S.length} Kişiyi Kaydet` : "Kaydet"}</Button></DialogFooter></DialogContent></Dialog>
    </>
  );
}

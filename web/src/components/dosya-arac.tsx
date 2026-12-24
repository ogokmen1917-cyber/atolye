"use client";
// Bir kaydın dosyalarını tek ZIP olarak indirir, fotoğraflarını tek PDF yapar. İş tarayıcıda yapılır.
import { useState } from "react";
import { FileArchive, FileImage } from "lucide-react";
import { toast } from "sonner";
import { indir, resimdenPdf, zipYap } from "@/lib/dosya-arac";
import { cn } from "@/lib/utils";

export type Kaynak = { ad: string; url: string };
const DUGME = "inline-flex h-10 items-center gap-2 rounded-[10px] border border-border bg-card px-3.5 text-sm font-medium outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60 [&_svg]:size-4";

async function getir(k: Kaynak): Promise<Blob> {
  const r = await fetch(k.url);
  if (!r.ok) throw new Error(`${k.ad} indirilemedi.`);
  return r.blob();
}

export function TopluIndir({ ad, dosyalar, className }: { ad: string; dosyalar: Kaynak[]; className?: string }) {
  const [durum, setDurum] = useState("");
  if (dosyalar.length < 2) return null;
  const calis = async () => {
    try {
      const P = [];
      for (const [i, d] of dosyalar.entries()) { setDurum(`İndiriliyor ${i + 1} / ${dosyalar.length}`); P.push({ ad: d.ad, veri: new Uint8Array(await (await getir(d)).arrayBuffer()) }); }
      setDurum("ZIP hazırlanıyor");
      indir(await zipYap(P), `${ad}.zip`);
      toast.success(`${dosyalar.length} dosya tek ZIP olarak indirildi`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "ZIP hazırlanamadı."); } finally { setDurum(""); }
  };
  return <button type="button" onClick={calis} disabled={!!durum} aria-busy={!!durum} className={cn(DUGME, className)}><FileArchive aria-hidden />{durum || `Hepsini İndir (${dosyalar.length})`}</button>;
}

export function PdfYap({ ad, resimler, className }: { ad: string; resimler: Kaynak[]; className?: string }) {
  const [durum, setDurum] = useState("");
  if (!resimler.length) return null;
  const calis = async () => {
    try {
      const B = [];
      for (const [i, d] of resimler.entries()) { setDurum(`İndiriliyor ${i + 1} / ${resimler.length}`); B.push(await getir(d)); }
      indir(await resimdenPdf(B, (n) => setDurum(`PDF hazırlanıyor ${n} / ${B.length}`)), `${ad}.pdf`);
      toast.success(`${resimler.length} fotoğraf tek PDF oldu`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "PDF hazırlanamadı."); } finally { setDurum(""); }
  };
  return <button type="button" onClick={calis} disabled={!!durum} aria-busy={!!durum} className={cn(DUGME, className)}><FileImage aria-hidden />{durum || "Fotoğrafları PDF Yap"}</button>;
}

"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { toast } from "sonner";
import { zipAc } from "@/lib/dosya-arac";
import { dosyaKaydet, yuklemeIzni } from "@/lib/islem";
import { KOVA, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

// Oturumsuz depo istemcisi: yalnız sunucunun verdiği tek kullanımlık izinle yükler.
const depo = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(KOVA);

async function kucult(f: File, max: number, kalite: number): Promise<Blob> {
  const bm = await createImageBitmap(f);
  const r = Math.min(1, max / Math.max(bm.width, bm.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bm.width * r));
  c.height = Math.max(1, Math.round(bm.height * r));
  c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Resim işlenemedi"))), "image/jpeg", kalite));
}

/** ZIP içinden çıkan dosyanın türü uzantısından anlaşılır. */
const TIP: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

const TURLER: [string, string][] = [["cizim", "Üretim Çizimi"], ["onay_belgesi", "Müşteri Onay Belgesi"], ["diger", "Diğer"]];

/** Dosya ya da fotoğraf yükler. Fotoğraflar küçültülür ve önizlemesi de kaydedilir. `tip` verilmezse tür seçtirir. */
export function Yukle({ sid, tip, children, className, kabul }: { sid: number; tip?: string; children: React.ReactNode; className?: string; kabul?: string }) {
  const router = useRouter();
  const giris = useRef<HTMLInputElement>(null);
  const [tur, setTur] = useState(tip ?? "cizim");
  const [durum, setDurum] = useState("");

  async function yukle(dosyalar: FileList | null) {
    if (!dosyalar?.length) return;
    const yollar: string[] = [];
    try {
      let n = 0;
      // ZIP seçildiyse içindeki dosyalar tek tek yüklenir; böylece her biri ayrı açılır ve önizlenir.
      const liste: File[] = [];
      for (const f of Array.from(dosyalar)) {
        if (!/\.zip$/i.test(f.name)) { liste.push(f); continue; }
        setDurum("ZIP açılıyor…");
        const ic = await zipAc(new Uint8Array(await f.arrayBuffer()));
        if (!ic.length) throw new Error(`${f.name} boş.`);
        if (ic.length > 200) throw new Error(`${f.name} içinde ${ic.length} dosya var; en çok 200 dosya yüklenir.`);
        for (const p of ic) liste.push(new File([p.veri as BlobPart], p.ad, { type: TIP[p.ad.split(".").pop()?.toLowerCase() ?? ""] ?? "" }));
      }
      for (const f of liste) {
        setDurum(`Yükleniyor ${++n} / ${liste.length}…`);
        if (f.size > 40 * 1024 * 1024) throw new Error(`${f.name} 40 MB sınırını aşıyor.`);
        const resim = f.type.startsWith("image/");
        const izin = await yuklemeIzni(sid, tur, f.name, resim);
        if (izin.hata || !izin.yol || !izin.token) throw new Error(izin.hata ?? "Yükleme izni alınamadı.");
        if (resim) {
          const [buyuk, kucuk] = await Promise.all([kucult(f, 1800, 0.85), kucult(f, 360, 0.7)]);
          const a = await depo().uploadToSignedUrl(izin.yol, izin.token, buyuk, { contentType: "image/jpeg" });
          if (a.error) throw new Error(`${f.name} yüklenemedi.`);
          if (izin.kucukYol && izin.kucukToken) await depo().uploadToSignedUrl(izin.kucukYol, izin.kucukToken, kucuk, { contentType: "image/jpeg" });
        } else {
          const a = await depo().uploadToSignedUrl(izin.yol, izin.token, f, { contentType: f.type || "application/octet-stream" });
          if (a.error) throw new Error(`${f.name} yüklenemedi.`);
        }
        yollar.push(izin.yol);
      }
      const r = await dosyaKaydet(sid, tur, yollar);
      if (r.hata) throw new Error(r.hata);
      toast.success(r.mesaj ?? "Yüklendi");
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Yükleme yapılamadı.");
    } finally {
      setDurum("");
      if (giris.current) giris.current.value = "";
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {!tip ? (
        <select aria-label="Dosya türü" value={tur} onChange={(e) => setTur(e.target.value)} disabled={!!durum}
          className="h-10 rounded-xl bg-yuz px-3 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy">
          {TURLER.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      ) : null}
      <input ref={giris} type="file" multiple hidden accept={kabul} onChange={(e) => yukle(e.target.files)} />
      <button type="button" disabled={!!durum} onClick={() => giris.current?.click()} aria-live="polite"
        className={cn("inline-flex h-10 items-center gap-2 rounded-[10px] bg-navy-soft px-4 text-sm font-medium text-foreground shadow-kabarik-kucuk hover:bg-navy-soft/80 disabled:opacity-60 [&_svg]:size-4", className)}>
        {durum || children}
      </button>
    </span>
  );
}

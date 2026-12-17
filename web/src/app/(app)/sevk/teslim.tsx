"use client";
// Teslim Edildi: sevkiyatçı aracın teslim ettiğini girer. Fotoğraf isteğe bağlı, tarayıcıdan doğrudan depoya gider.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Camera, Check, CircleCheck, PackageCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { sevkTeslim, yuklemeIzni } from "@/lib/islem";
import { KOVA, SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { cn } from "@/lib/utils";

const depo = () => createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(KOVA);
const KUTU = "w-full rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm";

async function kucult(f: File, max: number, kalite: number): Promise<Blob> {
  const bm = await createImageBitmap(f);
  const r = Math.min(1, max / Math.max(bm.width, bm.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bm.width * r));
  c.height = Math.max(1, Math.round(bm.height * r));
  c.getContext("2d")!.drawImage(bm, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("Resim işlenemedi"))), "image/jpeg", kalite));
}

/** Türkiye saatiyle şimdi: [yyyy-mm-dd, ss:dd] */
function simdi(): [string, string] {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return [`${p.year}-${p.month}-${p.day}`, `${p.hour}:${p.minute}`];
}

export type TeslimSevk = { id: number; siparis: number; no: string; bayi: string; yer: string; parca: number; arac: string; cikis: string };

export function TeslimEt({ s, buyuk = false }: { s: TeslimSevk; buyuk?: boolean }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [alan, setAlan] = useState("");
  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const [not, setNot] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [islem, setIslem] = useState("");
  const [hata, setHata] = useState("");
  const [durum, setDurum] = useState("");
  const [bekliyor, baslat] = useTransition();
  const giris = useRef<HTMLInputElement>(null);

  function ac() {
    const [t, sa] = simdi();
    setTarih(t); setSaat(sa); setAlan(""); setNot(""); setFoto(null); setHata(""); setIslem(crypto.randomUUID()); setAcik(true);
  }

  function gonder() {
    setHata("");
    if (!alan.trim()) { setHata("Teslim alanın adını yaz."); return; }
    baslat(async () => {
      let yol: string | undefined;
      if (foto) {
        try {
          setDurum("Fotoğraf yükleniyor…");
          const resim = foto.type.startsWith("image/");
          if (foto.size > 40 * 1024 * 1024) throw new Error("Dosya 40 MB sınırını aşıyor.");
          const izin = await yuklemeIzni(s.siparis, "teslim_foto", foto.name, resim);
          if (izin.hata || !izin.yol || !izin.token) throw new Error(izin.hata ?? "Yükleme izni alınamadı.");
          if (resim) {
            const [b, k] = await Promise.all([kucult(foto, 1800, 0.85), kucult(foto, 360, 0.7)]);
            const a = await depo().uploadToSignedUrl(izin.yol, izin.token, b, { contentType: "image/jpeg" });
            if (a.error) throw new Error("Fotoğraf yüklenemedi.");
            if (izin.kucukYol && izin.kucukToken) await depo().uploadToSignedUrl(izin.kucukYol, izin.kucukToken, k, { contentType: "image/jpeg" });
          } else {
            const a = await depo().uploadToSignedUrl(izin.yol, izin.token, foto, { contentType: foto.type || "application/octet-stream" });
            if (a.error) throw new Error("Dosya yüklenemedi.");
          }
          yol = izin.yol;
        } catch (e) {
          setDurum("");
          setHata(e instanceof Error ? e.message : "Fotoğraf yüklenemedi.");
          return;
        }
      }
      setDurum("");
      const r = await sevkTeslim(s.id, { alan, tarih, saat, not, foto: yol ?? "", islem });
      if (r.hata) { setHata(r.hata); return; }
      setAcik(false);
      toast.success(r.mesaj ?? "Teslim girildi");
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={ac} aria-label={buyuk ? undefined : `Teslim Edildi: ${s.no} sevkiyat S${s.id}`}
        className={cn("relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[10px] bg-navy font-medium text-white shadow-[0_1px_2px_rgb(0_0_0/0.12)] outline-none hover:bg-navy/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 [&_svg]:size-4",
          buyuk ? "h-11 flex-1 text-[15px]" : "h-9 px-3.5 text-sm")}>
        <CircleCheck aria-hidden />Teslim Edildi
      </button>
      <Dialog open={acik} onOpenChange={(a) => { if (!a && !bekliyor) setAcik(false); }}>
        <DialogContent className="sm:max-w-lg">
          <form onSubmit={(e) => { e.preventDefault(); gonder(); }} className="grid gap-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><CircleCheck className="size-5" aria-hidden />Teslim Edildi · <span className="sayi font-medium">S{s.id}</span></DialogTitle>
              <DialogDescription>
                <span className="sayi font-semibold text-primary">{s.no}</span> · {s.bayi}{s.yer ? ` · ${s.yer}` : ""}<br />
                <span className="sayi">{s.parca}</span> parça{s.arac ? ` · ${s.arac}` : ""} · çıkış <span className="sayi">{s.cikis}</span>
              </DialogDescription>
            </DialogHeader>
            {hata ? <p role="alert" className="rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
            <div className="grid gap-2">
              <Label htmlFor={`ta-${s.id}`}>Teslim Alan</Label>
              <Input id={`ta-${s.id}`} value={alan} onChange={(e) => setAlan(e.target.value)} placeholder="Ad Soyad" autoComplete="off" required className="h-11 text-base md:text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2"><Label htmlFor={`tt-${s.id}`}>Teslim Tarihi</Label><input id={`tt-${s.id}`} type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} required className={cn(KUTU, "sayi h-11")} /></div>
              <div className="grid gap-2"><Label htmlFor={`ts-${s.id}`}>Saat</Label><input id={`ts-${s.id}`} type="time" value={saat} onChange={(e) => setSaat(e.target.value)} required className={cn(KUTU, "sayi h-11")} /></div>
            </div>
            <div className="grid gap-2">
              <span className="text-sm font-medium">Fotoğraf ya da İmzalı Sevk Listesi <span className="font-normal text-muted-foreground">· isteğe bağlı</span></span>
              <input ref={giris} type="file" accept="image/*,application/pdf" capture="environment" hidden onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
              {foto ? (
                <span className="flex items-center gap-3 rounded-2xl bg-yuz px-3 py-2.5 text-sm">
                  <Camera className="size-5 shrink-0 text-muted-foreground" aria-hidden /><span className="min-w-0 flex-1 truncate">{foto.name}</span>
                  <Button type="button" variant="ghost" size="icon" aria-label="Fotoğrafı çıkar" className="size-8" onClick={() => { setFoto(null); if (giris.current) giris.current.value = ""; }}><X aria-hidden /></Button>
                </span>
              ) : (
                <button type="button" onClick={() => giris.current?.click()} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-border px-4 py-3.5 text-left outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy">
                  <Camera className="size-5 shrink-0" aria-hidden /><span><span className="block text-sm font-medium">Fotoğraf çek ya da dosya seç</span><span className="block t-yan">Telefonda kamerayı açar</span></span>
                </button>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor={`tn-${s.id}`}>Not <span className="font-normal text-muted-foreground">· isteğe bağlı</span></Label>
              <Input id={`tn-${s.id}`} value={not} onChange={(e) => setNot(e.target.value)} placeholder="ör. 2 koli hasarlı geldi" className="h-11 text-base md:text-sm" />
            </div>
            <p className="flex gap-2 rounded-xl bg-yuz px-3 py-2.5 text-sm text-muted-foreground"><PackageCheck className="mt-0.5 size-4 shrink-0" aria-hidden /><span><span className="sayi">{s.parca}</span> parça teslim olarak işaretlenir. Sipariş kapanmaz: montajlı işte montaj ekibi işi kapatır.</span></p>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10 px-4" disabled={bekliyor} onClick={() => setAcik(false)}>Vazgeç</Button>
              <Button type="submit" disabled={bekliyor} className="h-10 px-5"><Check aria-hidden />{durum || (bekliyor ? "Kaydediliyor…" : "Teslim Edildi")}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

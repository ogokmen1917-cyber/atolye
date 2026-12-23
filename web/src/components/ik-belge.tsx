"use client";
// Tek belgenin girişi: tarih, varsa bitiş ve dosya. Dosya özel "ozluk" alanına, sunucunun verdiği tek kullanımlık izinle yüklenir.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { Pencil, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { belgeIzni, belgeKaydet } from "@/lib/ik-islem";
import { SUPABASE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export function BelgeGir({ pid, kisi, tur, bugun, alindi, bitis, var: varMi, yazi }: { yazi?: boolean; pid: number; kisi: string; tur: { id: number; ad: string; sureli: boolean; dosya: boolean }; bugun: string; alindi?: string; bitis?: string | null; var: boolean }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false), [hata, setHata] = useState(""), [bekliyor, baslat] = useTransition();
  const gonder = (fd: FormData) => baslat(async () => {
    setHata("");
    const f: Record<string, string> = { alindi: String(fd.get("alindi") ?? ""), bitis: String(fd.get("bitis") ?? "") };
    const d = fd.get("dosya");
    if (tur.sureli && !f.bitis) { setHata("Bitiş tarihini seç."); return; }
    if (d instanceof File && d.size) {
      if (d.size > 20 * 1024 * 1024) { setHata("Dosya 20 MB sınırını aşıyor."); return; }
      const izin = await belgeIzni(pid, tur.id, d.name);
      if (!izin.yol || !izin.token) { setHata(izin.hata ?? "Yükleme izni alınamadı."); return; }
      const y = await createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from("ozluk").uploadToSignedUrl(izin.yol, izin.token, d, { contentType: d.type });
      if (y.error) { setHata("Dosya yüklenemedi. Tekrar dene."); return; }
      f.yol = izin.yol;
    }
    const r = await belgeKaydet(pid, tur.id, f);
    if (r.hata) { setHata(r.hata); return; }
    setAcik(false); toast.success(r.mesaj); router.refresh();
  });
  return (
    <>
      {yazi ? <button type="button" onClick={() => { setHata(""); setAcik(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-navy px-2 text-sm font-medium whitespace-nowrap text-white outline-none hover:bg-navy/85 focus-visible:ring-2 focus-visible:ring-navy"><Upload className="size-4" aria-hidden />{varMi ? "Yenisini Gir" : "Belgeyi Gir"}</button> : <button type="button" aria-label={`${kisi}, ${tur.ad}: ${varMi ? "güncelle" : "gir"}`} title={varMi ? "Güncelle" : "Gir"} onClick={() => { setHata(""); setAcik(true); }} className="grid size-9 place-items-center rounded-xl text-foreground outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy">{varMi ? <Pencil className="size-4 text-muted-foreground" aria-hidden /> : <Upload className="size-[18px]" aria-hidden />}</button>}
      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent className="sm:max-w-md">
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); gonder(new FormData(e.currentTarget)); }}>
            <DialogHeader><DialogTitle>{tur.ad}</DialogTitle><DialogDescription>{kisi}{tur.dosya ? "" : ". Bu belgenin dosyası sisteme yüklenmez, yalnız tarihi yazılır."}</DialogDescription></DialogHeader>
            {hata ? <p role="alert" className="rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
            <div className="grid gap-2"><Label htmlFor="b-al">Belge Tarihi</Label><Input id="b-al" name="alindi" type="date" defaultValue={alindi ?? bugun} className="h-11" /></div>
            {tur.sureli ? <div className="grid gap-2"><Label htmlFor="b-bit">Bitiş Tarihi</Label><Input id="b-bit" name="bitis" type="date" defaultValue={bitis ?? ""} className="h-11" /></div> : null}
            {tur.dosya ? <div className="grid gap-2"><Label htmlFor="b-d">Dosya (İsteğe Bağlı)</Label><Input id="b-d" name="dosya" type="file" accept=".pdf,.jpg,.jpeg,.png" className="h-11 pt-2.5" /></div> : null}
            <DialogFooter><Button type="button" variant="outline" className="h-10 px-4" onClick={() => setAcik(false)}>Vazgeç</Button><Button type="submit" disabled={bekliyor} className="h-10 px-5">{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

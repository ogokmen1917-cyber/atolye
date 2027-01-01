"use client";
// Stok işi penceresi: müşterisiz üretim açar (ürün, adet, ilk adımın günü). Plan Tahtası'ndan açılır.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UrunSec, type Urun } from "@/components/urun-sec";
import { stokIsiAc } from "@/lib/islem";

export type StokUrun = Urun & { eldeki: number };
const GUN_UZUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const gunYaz = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const urunAd = (s: string | null) => (s ?? "Ürün").toLocaleLowerCase("tr").replace(/(^|[\s(\/-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("tr"));

export function StokPencere({ urunler, gunler, bugun, kapat }: { urunler: StokUrun[]; gunler: string[]; bugun: string; kapat: () => void }) {
  const router = useRouter();
  const [secAcik, setSecAcik] = useState(false);
  const [urun, setUrun] = useState<StokUrun | null>(null);
  const [adet, setAdet] = useState(10);
  const ilkGun = gunler.find((g) => g >= bugun) ?? gunler[0];
  const [gun, setGun] = useState<string>(ilkGun);
  const [not, setNot] = useState("");
  const [bekliyor, baslat] = useTransition();
  const gecerli = !!urun && Number.isInteger(adet) && adet >= 1 && adet <= 500;
  function gonder() {
    if (!urun) return;
    baslat(async () => {
      const r = await stokIsiAc({ urun: urun.id, adet, gun: gun === "havuz" ? null : gun, aciklama: not }, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Stok işi açıldı");
      kapat();
      router.refresh();
    });
  }
  return (
    <>
      <Dialog open={!secAcik} onOpenChange={(a) => { if (!a && !bekliyor && !secAcik) kapat(); }}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={(e) => { e.preventDefault(); if (gecerli) gonder(); }} className="grid grid-cols-1 gap-4">
            <DialogHeader>
              <DialogTitle>Stok İşi Ekle</DialogTitle>
              <DialogDescription>Müşterisiz üretim. Parçalar bitince ürün depo stoğuna girer; satışta ve hakedişte görünmez.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 gap-1.5 text-sm font-medium">Ürün
              <button type="button" onClick={() => setSecAcik(true)} className="flex min-h-11 items-center justify-between gap-2 rounded-xl bg-yuz px-3 py-2 text-left text-base font-normal shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                {urun ? <span className="min-w-0"><span className="block truncate font-medium">{urunAd(urun.ad)}</span><span className="sayi text-xs text-muted-foreground">{urun.kod} · depoda {urun.eldeki}</span></span> : <span className="text-muted-foreground">Ürün seç</span>}
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <span className="text-sm font-medium">Adet</span>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Azalt" onClick={() => setAdet((a) => Math.max(1, a - 1))}>−</Button>
                <input type="number" inputMode="numeric" min={1} max={500} value={adet} onChange={(e) => setAdet(Math.round(+e.target.value))} aria-label="Adet"
                  className="sayi h-11 min-w-0 flex-1 rounded-xl bg-yuz text-center text-xl shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy" />
                <Button type="button" variant="outline" className="size-11 text-lg" aria-label="Artır" onClick={() => setAdet((a) => Math.min(500, a + 1))}>+</Button>
              </div>
              {adet > 100 ? <span className="t-yan">100 adedin üstü tek parça olarak izlenir; plan günlere bölünemez.</span> : null}
            </div>
            <label className="grid grid-cols-1 gap-1.5 text-sm font-medium">İlk adım ne zaman
              <select value={gun} onChange={(e) => setGun(e.target.value)} className="h-11 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
                {gunler.filter((g) => g >= bugun).map((g) => <option key={g} value={g}>{GUN_UZUN[new Date(g + "T12:00:00Z").getUTCDay()]} · {gunYaz(g)}</option>)}
                <option value="havuz">Havuza at, sonra planlarım</option>
              </select>
            </label>
            <label className="grid grid-cols-1 gap-1.5 text-sm font-medium">Not (İsteğe Bağlı)
              <input value={not} onChange={(e) => setNot(e.target.value)} maxLength={500} placeholder="ör. boş haftada stok" className="h-11 rounded-xl bg-yuz px-3 text-base font-normal shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
            </label>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10 px-4" onClick={kapat} disabled={bekliyor}>Vazgeç</Button>
              <Button type="submit" className="h-10 px-5" disabled={!gecerli || bekliyor}>{bekliyor ? "Açılıyor…" : "Stok İşini Aç"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <UrunSec acik={secAcik} kapat={() => setSecAcik(false)} urunler={urunler} katalog={urun?.katalog ?? null} katalogDegisir onay="Seç"
        sec={(U) => { const u = U[0]; if (u) setUrun(urunler.find((x) => x.id === u.id) ?? null); setSecAcik(false); }} />
    </>
  );
}

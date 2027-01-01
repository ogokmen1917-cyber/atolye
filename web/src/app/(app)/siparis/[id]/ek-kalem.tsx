"use client";
// Ek Kalem: Yeni Kayıt'taki ürün penceresinin aynısı açılır; seçilen ürünlerin adedi ikinci adımda girilir.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { UrunSec, type Urun } from "@/components/urun-sec";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ekKalemler } from "@/lib/islem";

export function EkKalem({ siparis, onayli, kapali = false, hakedisGitti = false, katalog, urunler, ekli }: { siparis: number; onayli: boolean; kapali?: boolean; hakedisGitti?: boolean; katalog: string | null; urunler: Urun[]; ekli: number[] }) {
  const router = useRouter();
  const [adim, setAdim] = useState<null | "sec" | "adet">(null);
  const [secilen, setSecilen] = useState<Urun[]>([]);
  const [adet, setAdet] = useState<Record<number, string>>({});
  const [neden, setNeden] = useState("");
  const [islem, setIslem] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  function gonder() {
    setHata("");
    baslat(async () => {
      const r = await ekKalemler(siparis, onayli, secilen.map((u) => ({ urun: u.id, miktar: adet[u.id] ?? "" })), neden, islem);
      if (r.hata) { setHata(r.hata); return; }
      setAdim(null);
      toast.success(r.mesaj ?? "Eklendi");
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setIslem(crypto.randomUUID()); setHata(""); setNeden(""); setAdim("sec"); }}
        className="dugme inline-flex shrink-0 items-center gap-2 bg-card px-3.5 text-foreground ring-1 ring-border ring-inset outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy [&_svg]:size-4">
        <Plus aria-hidden /> Ek Kalem
      </button>
      <UrunSec acik={adim === "sec"} kapat={() => setAdim(null)} urunler={urunler} katalog={katalog} katalogDegisir ekli={ekli} onay="Devam"
        sec={(U, m) => { setSecilen(U); setAdet(Object.fromEntries(U.map((u) => [u.id, m[u.id] || "1"]))); setAdim("adet"); }} />
      <Dialog open={adim === "adet"} onOpenChange={(a) => { if (!a) setAdim(null); }}>
        <DialogContent className="sm:max-w-xl">
          <form onSubmit={(e) => { e.preventDefault(); gonder(); }} className="grid grid-cols-1 gap-4">
            <DialogHeader>
              <DialogTitle>Ek Kalem · Adetler</DialogTitle>
              <DialogDescription>{kapali ? `Sipariş kapalı: eklediğinde yeniden açılır. Sadece yeni ürünler üretime gider; teslim edilmiş parçalar teslim olarak kalır. ${hakedisGitti ? "Hakediş gönderildiği için yeni kalemler o hakedişe girmez." : "Hazırlanan hakediş silinir, iş yeniden kapanınca yeni kalemlerle birlikte oluşur."}` : onayli ? "Sipariş onaylı: eklenen ürünlerin üretim parçaları ve rota adımları hemen oluşur. Neden sipariş geçmişine yazılır." : "Sipariş taslak: ürünler kalem listesine eklenir."}</DialogDescription>
            </DialogHeader>
            {hata ? <p role="alert" className="rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
            <ul className="max-h-[40dvh] divide-y divide-background overflow-y-auto rounded-2xl bg-yuz">
              {secilen.map((u) => (
                <li key={u.id} className="grid grid-cols-[72px_minmax(0,1fr)_96px_auto] items-center gap-3 px-3 py-2 text-sm">
                  <span className="sayi font-medium text-primary">{u.kod}</span>
                  <span className="min-w-0">{u.ad} <span className="t-yan">({u.birim})</span></span>
                  <Input inputMode="decimal" aria-label={`${u.ad} miktarı`} value={adet[u.id] ?? ""} onChange={(e) => setAdet({ ...adet, [u.id]: e.target.value })} className="sayi h-10 text-right text-base md:text-sm" />
                  <Button type="button" variant="ghost" size="icon" aria-label={`${u.ad} ürününü çıkar`} className="size-9 text-muted-foreground" disabled={secilen.length === 1} onClick={() => setSecilen(secilen.filter((x) => x.id !== u.id))}><Trash2 aria-hidden /></Button>
                </li>
              ))}
            </ul>
            {onayli ? (
              <div className="grid grid-cols-1 gap-2">
                <Label htmlFor="ek-neden">Neden</Label>
                <textarea id="ek-neden" value={neden} onChange={(e) => setNeden(e.target.value)} rows={2} placeholder="ör. Müşteri ek tabela istedi" className="w-full rounded-2xl bg-yuz px-3 py-2 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
              </div>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setAdim("sec")}>Ürünlere Dön</Button>
              <Button type="submit" disabled={bekliyor} className="h-10 px-5">{bekliyor ? "Ekleniyor…" : `${secilen.length} Kalemi Ekle`}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

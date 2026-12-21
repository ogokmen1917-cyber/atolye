"use client";
// Ürün seçme penceresi. Ürün seçilen her yerde aynı pencere açılır: Yeni Kayıt, Ek Kalem.
// Fiyat listesi (kategori) üstte seçilir, tür ve arama listeyi daraltır, birden çok ürün işaretlenir.
// İşaretlenen satırın yanında miktar kutusu açılır; miktar pencereyi kapatmadan girilir (boş bırakılırsa 1).
import { useState } from "react";
import { Search } from "lucide-react";
import { KatIkon } from "@/components/parca";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type Urun = { id: number; kod: string; ad: string; katalog: string; birim: string; tur: string };
const TUR: [string, string][] = [["", "Tümü"], ["uretim", "Üretim"], ["hazir", "Hazır Ürün"], ["hizmet", "Hizmet"]];
const HAP = "flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] bg-yuz px-3 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy";

/**
 * `katalog` açılışta seçili fiyat listesidir. `katalogDegisir` verilirse pencerede başka listeye geçilebilir;
 * verilmezse sipariş tek listeye bağlıdır ve yalnız o liste görünür. `ekli` zaten siparişte olan ürünlerdir.
 */
export function UrunSec({ acik, kapat, urunler, katalog: ilk, katalogDegisir, ekli = [], onay = "Siparişe Ekle", sec }: {
  acik: boolean; kapat: () => void; urunler: Urun[]; katalog: string | null; katalogDegisir?: boolean; ekli?: number[]; onay?: string; sec: (U: Urun[], miktar: Record<number, string>) => void;
}) {
  return (
    <Dialog open={acik} onOpenChange={(a) => { if (!a) kapat(); }}>
      <DialogContent className="flex h-[min(760px,calc(100dvh-2rem))] flex-col gap-0 p-0 sm:max-w-3xl">
        {acik ? <Icerik key={ilk ?? ""} urunler={urunler} ilk={ilk} katalogDegisir={katalogDegisir} ekli={ekli} onay={onay} sec={sec} kapat={kapat} /> : null}
      </DialogContent>
    </Dialog>
  );
}

// Pencere her açılışta yeniden kurulur: arama, tür ve işaretler sıfırdan başlar.
function Icerik({ urunler, ilk, katalogDegisir, ekli, onay, sec, kapat }: { urunler: Urun[]; ilk: string | null; katalogDegisir?: boolean; ekli: number[]; onay: string; sec: (U: Urun[], miktar: Record<number, string>) => void; kapat: () => void }) {
  const kataloglar = [...new Set(urunler.map((u) => u.katalog))];
  const [katalog, setKatalog] = useState(ilk && kataloglar.includes(ilk) ? ilk : kataloglar[0] ?? null);
  const [ara, setAra] = useState("");
  const [tur, setTur] = useState("");
  // Seçilen ürün → girilen miktar (metin; virgüllü ondalık olabilir).
  const [miktar, setMiktar] = useState<Record<number, string>>({});
  const secim = Object.keys(miktar).map(Number);
  const q = ara.trim().toLocaleLowerCase("tr");
  const listede = urunler.filter((u) => u.katalog === katalog);
  const bulunan = listede.filter((u) => (!tur || u.tur === tur) && (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q)));
  return (
    <>
      <DialogHeader className="gap-3 border-b p-4 pr-12">
        <DialogTitle className="flex items-center gap-2"><KatIkon kat={katalog} kucuk />Ürün Seç · {katalog}</DialogTitle>
        <DialogDescription className="sr-only">Listeden ürün işaretle, sonra {onay} ile aktar.</DialogDescription>
        {katalogDegisir && kataloglar.length > 1 ? (
          <div role="group" aria-label="Fiyat listesi" className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {kataloglar.map((k) => (
              <button key={k} type="button" aria-pressed={katalog === k} onClick={() => { setKatalog(k); setTur(""); }} className={cn(HAP, "pl-1.5", katalog === k && "bg-navy-soft text-foreground shadow-none")}>
                <KatIkon kat={k} kucuk />{k} <span className="sayi">{urunler.filter((u) => u.katalog === k).length}</span>
              </button>
            ))}
          </div>
        ) : null}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="ara" aria-label="Ürün ara" autoFocus value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kod ya da ürün adı" className="h-11 bg-card pl-9 text-base md:text-sm" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Ürün türü" className="flex flex-wrap gap-1.5">
            {TUR.filter(([k]) => !k || listede.some((u) => u.tur === k)).map(([k, ad]) => (
              <button key={k} type="button" aria-pressed={tur === k} onClick={() => setTur(k)} className={cn(HAP, "px-3.5", tur === k && "bg-navy text-white")}>
                {ad} <span className={cn("sayi", tur === k && "text-white/70")}>{k ? listede.filter((u) => u.tur === k).length : listede.length}</span>
              </button>
            ))}
          </div>
          <p aria-live="polite" className="ml-auto t-yan">{bulunan.length} ürün{q || tur ? " bulundu" : ""}</p>
        </div>
      </DialogHeader>
      <ul aria-label="Fiyat listesindeki ürünler" className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
        {bulunan.map((u) => {
          const var_ = ekli.includes(u.id), isaretli = secim.includes(u.id);
          return (
            <li key={u.id} className={cn("flex items-center pr-4 hover:bg-yuz", isaretli && "bg-accent hover:bg-accent", var_ && "opacity-60 hover:bg-transparent")}>
              <label className={cn("flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1.5 pl-4 text-sm", var_ && "cursor-default")}>
                <input type="checkbox" className="size-4 shrink-0 accent-[var(--navy)]" disabled={var_} checked={var_ || isaretli}
                  onChange={() => { const m = { ...miktar }; if (isaretli) delete m[u.id]; else m[u.id] = "1"; setMiktar(m); }} />
                <span className="sayi w-32 shrink-0 truncate font-medium text-primary" title={u.kod}>{u.kod}</span>
                <span className="min-w-0 flex-1">{u.ad}</span>
                {isaretli ? null : <span className="shrink-0 t-yan">{var_ ? "Siparişte" : u.birim}</span>}
              </label>
              {isaretli ? (
                <span className="flex shrink-0 items-center gap-1.5 pl-2 text-sm">
                  <Input aria-label={`${u.ad} miktarı`} inputMode="decimal" value={miktar[u.id]} onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setMiktar({ ...miktar, [u.id]: e.target.value.replace(/[^0-9.,]/g, "") })} className="sayi h-9 w-20 bg-card text-right" />
                  <span className="w-10 t-yan">{u.birim}</span>
                </span>
              ) : null}
            </li>
          );
        })}
        {!bulunan.length ? <li className="px-4 py-10 text-center text-sm text-muted-foreground">Bu aramaya uyan ürün yok. Yazımı kontrol et ya da türü Tümü yap.</li> : null}
      </ul>
      <div className="flex items-center gap-3 border-t p-4">
        <p className="flex-1 text-sm text-muted-foreground"><b className="sayi font-semibold text-foreground">{secim.length}</b> ürün seçildi</p>
        <Button type="button" variant="outline" className="h-11 px-4" onClick={kapat}>Vazgeç</Button>
        <Button type="button" className="h-11 px-5" disabled={!secim.length} onClick={() => sec(urunler.filter((u) => secim.includes(u.id)), miktar)}>{onay}</Button>
      </div>
    </>
  );
}

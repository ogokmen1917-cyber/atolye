"use client";
// Rota düzenleyici: bölümleri sırala, ekle, çıkar; her bölüme tahmini süre (dakika, bir adet için) yaz. Şablon tek dokunuşla rotayı doldurur.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { urunRotaKaydet } from "@/lib/islem";
import { cn } from "@/lib/utils";

type Adim = { bolum: number; dk: string };
const IKON = "grid size-9 place-items-center rounded-xl bg-navy-soft text-navy outline-none hover:bg-navy-soft/70 focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-40";

export function RotaForm({ urun, ilk, bolumler, sablonlar, duzenler }: { urun: number; ilk: Adim[]; bolumler: { id: number; kod: string; ad: string }[]; sablonlar: { ad: string; rota: string }[]; duzenler: boolean }) {
  const router = useRouter();
  const [R, setR] = useState<Adim[]>(ilk);
  const [bekliyor, baslat] = useTransition();
  const kirli = JSON.stringify(R) !== JSON.stringify(ilk);
  const tasi = (i: number, d: number) => { const Y = [...R]; [Y[i], Y[i + d]] = [Y[i + d], Y[i]]; setR(Y); };
  const sablon = (rota: string) => setR(rota.split(">").map((k) => bolumler.find((b) => b.kod === k.trim())).filter((b) => !!b).map((b) => ({ bolum: b!.id, dk: "" })));
  const kaydet = () => baslat(async () => {
    const r = await urunRotaKaydet(urun, R);
    if (r.hata) { toast.error(r.hata); return; }
    toast.success(r.mesaj ?? "Kaydedildi"); router.refresh();
  });

  return (
    <div>
      {duzenler && sablonlar.length ? (
        <div role="group" aria-label="Rota şablonu" className="flex flex-wrap items-center gap-1.5 border-t border-(--satir-cizgi) px-5 py-3">
          <span className="mr-1 t-etiket">Şablon</span>
          {sablonlar.map((s) => <button key={s.ad} type="button" title={s.rota} onClick={() => sablon(s.rota)} className="h-8 rounded-md bg-card px-3 text-sm font-medium text-foreground shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy">{s.ad}</button>)}
        </div>
      ) : null}
      <ol className="border-t border-(--satir-cizgi)">
        {R.map((a, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 border-b border-(--satir-cizgi) px-5 py-2">
            <span className="sayi grid size-7 shrink-0 place-items-center rounded-full bg-navy text-xs font-medium text-white">{i + 1}</span>
            <select aria-label={`${i + 1}. bölüm`} value={a.bolum} disabled={!duzenler} onChange={(e) => setR(R.map((x, j) => (j === i ? { ...x, bolum: +e.target.value } : x)))}
              className="h-10 min-w-0 flex-1 rounded-md bg-card px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-70 md:text-sm">
              {bolumler.map((b) => <option key={b.id} value={b.id}>{b.kod} · {b.ad}</option>)}
            </select>
            <Input inputMode="decimal" aria-label={`${i + 1}. bölüm süresi, dakika`} placeholder="dk" value={a.dk} disabled={!duzenler} onChange={(e) => setR(R.map((x, j) => (j === i ? { ...x, dk: e.target.value } : x)))} className="sayi h-10 w-20 text-right text-base md:text-sm" />
            {duzenler ? (
              <span className="flex gap-1.5">
                <button type="button" aria-label={`${i + 1}. bölümü yukarı al`} disabled={i === 0} onClick={() => tasi(i, -1)} className={IKON}><ArrowUp className="size-4" aria-hidden /></button>
                <button type="button" aria-label={`${i + 1}. bölümü aşağı al`} disabled={i === R.length - 1} onClick={() => tasi(i, 1)} className={IKON}><ArrowDown className="size-4" aria-hidden /></button>
                <button type="button" aria-label={`${i + 1}. bölümü çıkar`} onClick={() => setR(R.filter((_, j) => j !== i))} className={cn(IKON, "bg-late-soft text-late hover:bg-late-soft/70")}><Trash2 className="size-4" aria-hidden /></button>
              </span>
            ) : null}
          </li>
        ))}
        {!R.length ? <li className="px-5 py-6 t-yan">Rota boş. Bu ürün onaylanan siparişte üretime düşmez. Şablon seç ya da bölüm ekle.</li> : null}
      </ol>
      {duzenler ? (
        <div className="flex flex-wrap items-center gap-2.5 px-5 py-3">
          <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setR([...R, { bolum: bolumler[0]?.id ?? 0, dk: "" }])}><Plus aria-hidden />Bölüm Ekle</Button>
          <p className="mr-auto t-yan">Süre, bir adet için dakikadır; boş bırakılabilir. Açık siparişlerin rotası değişmez.</p>
          {kirli ? <Button type="button" variant="outline" className="h-10 px-4" disabled={bekliyor} onClick={() => setR(ilk)}>Vazgeç</Button> : null}
          <Button type="button" className="h-10 px-5" disabled={!kirli || bekliyor} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : "Rotayı Kaydet"}</Button>
        </div>
      ) : null}
    </div>
  );
}

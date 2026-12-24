"use client";
// Sevk ve Montaj Planı'nın yazılabilen hücreleri. Excel'deki gibi hücreye yazılır, hücreden çıkınca
// (ya da seçim yapınca) kendiliğinden kaydedilir. Hata olursa eski değer geri gelir ve nedeni söylenir.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { planYaz, type PlanAlan } from "@/lib/islem";
import { ekipRengi } from "@/lib/plan-ortak";
import { cn } from "@/lib/utils";

const KUTU = "h-[26px] w-full min-w-0 rounded-[5px] bg-card px-1.5 text-xs shadow-[inset_0_0_0_1px_var(--input)] outline-none hover:shadow-[inset_0_0_0_1px_#8FA9C4] focus-visible:shadow-[inset_0_0_0_2px_var(--navy)] disabled:opacity-60";
const BOS = "bg-transparent text-muted-foreground";

type Ortak = { sid: number; alan: PlanAlan; deger: string; ad: string };

function useKaydet({ sid, alan, deger }: Ortak) {
  const router = useRouter();
  const [v, setV] = useState(deger);
  const [kayitli, setKayitli] = useState(deger);
  const [bekliyor, baslat] = useTransition();
  // Sunucudan yeni değer gelince (başka biri değiştirdi, sayfa yenilendi) hücre onu gösterir.
  const [onceki, setOnceki] = useState(deger);
  if (deger !== onceki) { setOnceki(deger); setV(deger); setKayitli(deger); }
  const kaydet = (yeni: string) => {
    if (yeni.trim() === kayitli.trim()) { setV(yeni.trim()); return; }
    baslat(async () => {
      const r = await planYaz(sid, alan, yeni, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); setV(kayitli); return; }
      setKayitli(yeni.trim()); setV(yeni.trim());
      router.refresh();
    });
  };
  return { v, setV, kaydet, bekliyor };
}

/** Serbest metin (Açıklama) ya da öneri listeli metin (Proje Türü). */
export function PlanMetin({ oneriler, yer, ...o }: Ortak & { oneriler?: string[]; yer?: string }) {
  const { v, setV, kaydet, bekliyor } = useKaydet(o);
  const liste = oneriler ? `plan-${o.alan}` : undefined;
  return (
    <>
      <input value={v} aria-label={o.ad} list={liste} placeholder={yer} disabled={bekliyor} maxLength={500}
        onChange={(e) => setV(e.target.value)} onBlur={() => kaydet(v)}
        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setV(o.deger); e.currentTarget.blur(); } }}
        className={cn(KUTU, !v && "placeholder:text-muted-foreground", bekliyor && "animate-pulse")} title={v || undefined} />
      {liste ? <datalist id={liste}>{oneriler!.map((x) => <option key={x} value={x} />)}</datalist> : null}
    </>
  );
}

/** Ekip seçimi. Ekibin rengi satırda nokta olarak görünür. */
export function PlanEkip({ ekipler, ...o }: Ortak & { ekipler: { id: number; ad: string }[] }) {
  const { v, setV, kaydet, bekliyor } = useKaydet(o);
  return (
    <span className="relative flex items-center">
      {v ? <i aria-hidden className="pointer-events-none absolute left-1.5 size-2 rounded-full" style={{ background: ekipRengi(+v) }} /> : null}
      <select value={v} aria-label={o.ad} disabled={bekliyor} onChange={(e) => { setV(e.target.value); kaydet(e.target.value); }}
        className={cn(KUTU, "appearance-auto pr-0", v ? "pl-4" : BOS, bekliyor && "animate-pulse")}>
        <option value="">Ekip Seç</option>
        {ekipler.map((e) => <option key={e.id} value={e.id}>{e.ad}</option>)}
      </select>
    </span>
  );
}

/** Gün seçimi (Sevk Tarihi, Montaj başlangıcı ve bitişi). `enAz` verilirse ondan önceki gün seçilemez. */
export function PlanTarih({ enAz, ...o }: Ortak & { enAz?: string | null }) {
  const { v, setV, kaydet, bekliyor } = useKaydet(o);
  return (
    // Takvim simgesi gizli (dar sütunda yılı kesiyordu); kutuya tıklayınca takvim açılır, klavyeyle de yazılır.
    <input type="date" value={v} aria-label={o.ad} disabled={bekliyor} min={enAz ?? undefined}
      onChange={(e) => setV(e.target.value)} onBlur={() => kaydet(v)}
      onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* eski tarayıcı: klavyeyle yazılır */ } }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      className={cn(KUTU, "sayi cursor-pointer px-1 [&::-webkit-calendar-picker-indicator]:hidden", !v && BOS, bekliyor && "animate-pulse")} />
  );
}

"use client";
// Yeni Kayıt: markanın istasyonları arasında ad, UHK kodu, il ya da ilçeyle arama. 1.300+ OPET istasyonu için açılır liste yerine.
import { useId, useMemo, useRef, useState } from "react";
import { Check, MapPin, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Istasyon } from "./yeni-form";

const kucuk = (s: string) => s.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const SINIR = 40;

export function IstasyonAra({ liste, secili, sec, hata, kapali }: { liste: Istasyon[]; secili: Istasyon | null; sec: (id: string | null) => void; hata?: boolean; kapali?: boolean }) {
  const [q, setQ] = useState("");
  const [acik, setAcik] = useState(false);
  const [imlec, setImlec] = useState(0);
  const lid = useId();
  const kutu = useRef<HTMLDivElement>(null);
  const dizin = useMemo(() => liste.map((i) => ({ i, k: kucuk([i.ad, i.uhk, i.il, i.ilce].filter(Boolean).join(" ")) })), [liste]);
  const kelimeler = kucuk(q).split(/\s+/).filter(Boolean);
  const bulunan = kelimeler.length ? dizin.filter((x) => kelimeler.every((w) => x.k.includes(w))).map((x) => x.i) : liste;
  const goster = bulunan.slice(0, SINIR);
  const yaz = (i: Istasyon) => { sec(String(i.id)); setQ(""); setAcik(false); };
  if (secili && !acik) {
    return (
      <div className={cn("flex min-h-11 items-center gap-3 rounded-xl bg-yuz px-3 py-2 shadow-gomuk", hata && "ring-2 ring-late")}>
        <MapPin className="size-4 shrink-0 text-navy" aria-hidden />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{secili.ad}</span><span className="block truncate t-kucuk">{[secili.uhk && `UHK ${secili.uhk}`, [secili.il, secili.ilce].filter(Boolean).join(" / ")].filter(Boolean).join(" · ")}</span></span>
        <button type="button" onClick={() => { setAcik(true); setImlec(0); }} className="h-8 rounded-lg px-2 text-sm text-navy outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy">Değiştir</button>
      </div>
    );
  }
  return (
    <div ref={kutu} className="relative" onBlur={(e) => { if (!kutu.current?.contains(e.relatedTarget as Node)) setAcik(false); }}>
      <Search className="pointer-events-none absolute top-[22px] left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input id="ist" role="combobox" aria-expanded={acik} aria-controls={lid} aria-autocomplete="list" aria-invalid={hata} disabled={kapali} autoComplete="off"
        value={q} placeholder={kapali ? "Önce marka seç" : `İstasyon ara: ad, UHK kodu, il ya da ilçe (${liste.length.toLocaleString("tr-TR")} istasyon)`}
        onChange={(e) => { setQ(e.target.value); setAcik(true); setImlec(0); }} onFocus={() => setAcik(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setImlec((x) => Math.min(x + 1, goster.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setImlec((x) => Math.max(x - 1, 0)); }
          else if (e.key === "Enter" && acik && goster[imlec]) { e.preventDefault(); yaz(goster[imlec]); }
          else if (e.key === "Escape") { setAcik(false); }
        }}
        className={cn("h-11 w-full rounded-xl bg-yuz pr-9 pl-9 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60 md:text-sm", hata && "ring-2 ring-late")} />
      {q ? <button type="button" aria-label="Aramayı temizle" onClick={() => setQ("")} className="absolute top-[22px] right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-tile"><X className="size-4" aria-hidden /></button> : null}
      {acik && !kapali ? (
        <ul id={lid} role="listbox" className="absolute inset-x-0 top-12 z-30 max-h-80 overflow-y-auto rounded-xl bg-popover p-1 shadow-kabarik">
          {goster.map((i, n) => (
            <li key={i.id} role="option" aria-selected={secili?.id === i.id} tabIndex={-1} onMouseDown={(e) => e.preventDefault()} onClick={() => yaz(i)} onMouseEnter={() => setImlec(n)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2", n === imlec && "bg-tile")}>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{i.ad}</span><span className="block truncate t-kucuk">{[i.uhk && `UHK ${i.uhk}`, [i.il, i.ilce].filter(Boolean).join(" / ")].filter(Boolean).join(" · ")}</span></span>
              {secili?.id === i.id ? <Check className="size-4 text-navy" aria-hidden /> : null}
            </li>
          ))}
          {!goster.length ? <li className="px-3 py-4 text-center t-yan">Eşleşen istasyon yok. Yeni İstasyon ile ekleyebilirsin.</li> : null}
          {bulunan.length > SINIR ? <li className="px-3 py-2 t-kucuk">{bulunan.length.toLocaleString("tr-TR")} sonuçtan ilk {SINIR} gösteriliyor, aramayı daralt.</li> : null}
        </ul>
      ) : null}
    </div>
  );
}

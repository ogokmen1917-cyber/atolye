"use client";
// Raporun araç düğmeleri: Excel'e aktarma, yazdırma ve kayıtlı görünümler.
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Bookmark, Printer, Sheet, X } from "lucide-react";
import { toast } from "sonner";
import type { Hucre, Sat, Sut } from "@/lib/rapor";

const DUGME = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[18px] bg-yuz px-3.5 text-sm font-medium whitespace-nowrap shadow-kabarik-kucuk outline-none hover:bg-navy-soft focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60";

type XHucre = string | number | Date | null | { value: string | number | Date; type?: unknown; format?: string; fontWeight?: "bold"; align?: "right" };
/** Ekrandaki hücreyi Excel hücresine çevirir: para ve tarih gerçek sayı ve tarih olarak gider, Excel'de toplanabilir. */
function xHucre(s: Sut, v: Hucre, kalin: boolean): XHucre {
  const w = kalin ? { fontWeight: "bold" as const } : {};
  if (v == null) return null;
  if (typeof v === "object") {
    if ("ton" in v) return { value: v.ad, ...w };
    if ("a" in v) return { value: `${v.a} / ${v.b}`, align: "right", ...w };
    return v.yuzde == null ? { value: v.n, type: Number, ...w } : { value: v.yuzde / 100, type: Number, format: "0%", ...w };
  }
  if (s.tip === "para" && typeof v === "number") return { value: v / 100, type: Number, format: "#,##0.00", ...w };
  if (s.tip === "tarih" && typeof v === "string") return { value: new Date(v.slice(0, 10) + "T00:00:00Z"), type: Date, format: "dd.mm.yyyy", ...w };
  return typeof v === "number" ? { value: v, type: Number, ...w } : { value: v, ...w };
}

/** Dökümün tamamını (yalnız ekrandaki sayfayı değil) .xlsx olarak indirir. Dosya tarayıcıda üretilir. */
/** Koyu araç çubuğundaki düğme görünümü. */
const KOYU = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-2xl px-2.5 text-sm font-medium whitespace-nowrap text-[#E6ECF5] outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50";
export function ExcelDugme({ ad, sutunlar, satirlar, toplam, koyu }: { ad: string; sutunlar: Sut[]; satirlar: Sat[]; toplam?: Record<string, Hucre>; koyu?: boolean }) {
  const [bekliyor, baslat] = useTransition();
  return (
    <button type="button" disabled={bekliyor || !satirlar.length} className={koyu ? KOYU : DUGME}
      onClick={() => baslat(async () => {
        try {
          const { default: yaz } = await import("write-excel-file/browser");
          const bas = sutunlar.map((s) => ({ value: s.ad, fontWeight: "bold" as const, align: s.tip === "sayi" || s.tip === "para" ? ("right" as const) : undefined }));
          const govde = satirlar.map((x) => sutunlar.map((s) => xHucre(s, x.h[s.k] ?? null, false)));
          const ayak = toplam ? [sutunlar.map((s) => xHucre(s, toplam[s.k] ?? null, true))] : [];
          await yaz([bas, ...govde, ...ayak] as never, { sheet: ad.slice(0, 31), stickyRowsCount: 1, columns: sutunlar.map((s) => ({ width: s.tip === "para" ? 18 : s.tip === "sayi" || s.tip === "isi" ? 12 : s.tip === "tarih" || s.tip === "sip" ? 14 : 34 })) }).toFile(`${ad} ${new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })}.xlsx`);
          toast.success(`${satirlar.length} satır Excel'e aktarıldı`);
        } catch {
          toast.error("Excel dosyası oluşturulamadı. Tekrar dene.");
        }
      })}>
      <Sheet className={koyu ? "size-4 text-[#9DBDE8]" : "size-4 text-navy"} aria-hidden />{koyu ? "Excel" : <>Excel&apos;e Aktar</>}
    </button>
  );
}

export function YazdirDugme({ koyu }: { koyu?: boolean }) {
  return <button type="button" className={koyu ? KOYU : DUGME} onClick={() => window.print()}><Printer className={koyu ? "size-4 text-[#9DBDE8]" : "size-4 text-navy"} aria-hidden />Yazdır</button>;
}

type Gorunum = { ad: string; yol: string };
const ANAHTAR = "atolye.rapor.gorunum";
const oku = (): Gorunum[] => { try { const v = JSON.parse(localStorage.getItem(ANAHTAR) ?? "[]"); return Array.isArray(v) ? v.filter((g) => g && typeof g.ad === "string" && typeof g.yol === "string" && g.yol.startsWith("/rapor/")) : []; } catch { return []; } };

/** Seçili dönem ve süzgeçleri adıyla saklar. Kayıt bu tarayıcıda durur; başka cihazda görünmez. */
export function GorunumKaydet({ oneri }: { oneri: string }) {
  const yol = usePathname(), q = useSearchParams().toString();
  const [L, setL] = useState<Gorunum[]>([]);
  const [ad, setAd] = useState(oneri);
  useEffect(() => { setL(oku()); }, []); // eslint-disable-line react-hooks/set-state-in-effect -- tarayıcı deposu yalnız istemcide okunur
  const yaz = (K: Gorunum[]) => { setL(K); try { localStorage.setItem(ANAHTAR, JSON.stringify(K)); } catch { toast.error("Tarayıcı kaydetmeye izin vermedi."); } };
  const su = q ? `${yol}?${q}` : yol;
  return (
    <details name="arac" className="group relative">
      <summary className={`${DUGME} cursor-pointer list-none group-open:shadow-gomuk [&::-webkit-details-marker]:hidden`}>
        <Bookmark className="size-4 text-navy" aria-hidden />Görünümler{L.length ? <span className="sayi grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-xs text-white">{L.length}</span> : null}
      </summary>
      <div className="absolute top-11 right-0 z-30 grid w-80 gap-3 rounded-2xl bg-card p-4 shadow-kabarik max-sm:left-0 max-sm:w-[min(20rem,calc(100vw-2rem))]">
        {L.length ? (
          <ul aria-label="Kayıtlı görünümler" className="grid gap-0.5">
            {L.map((g) => (
              <li key={g.ad} className="flex items-center gap-1">
                <Link href={g.yol} aria-current={g.yol === su ? "true" : undefined} className="flex h-9 min-w-0 flex-1 items-center rounded-xl px-3 text-sm font-medium hover:bg-yuz aria-[current]:bg-navy-soft"><span className="truncate">{g.ad}</span></Link>
                <button type="button" aria-label={`${g.ad} görünümünü sil`} onClick={() => yaz(L.filter((x) => x.ad !== g.ad))} className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-late-soft hover:text-late"><X className="size-4" aria-hidden /></button>
              </li>
            ))}
          </ul>
        ) : <p className="t-yan">Kayıtlı görünüm yok. Dönemi ve süzgeçleri seç, adını yaz, kaydet.</p>}
        <form className="grid gap-2 border-t border-background pt-3" onSubmit={(e) => {
          e.preventDefault();
          const a = ad.trim();
          if (!a) { toast.error("Görünüme bir ad yaz."); return; }
          yaz([...L.filter((x) => x.ad !== a), { ad: a, yol: su }]);
          toast.success(`"${a}" kaydedildi`);
        }}>
          <label htmlFor="gorunum-ad" className="t-etiket">Bu Görünümü Kaydet</label>
          <div className="flex gap-2">
            <input id="gorunum-ad" value={ad} onChange={(e) => setAd(e.target.value)} maxLength={40} className="h-9 min-w-0 flex-1 rounded-[18px] bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
            <button type="submit" className="h-9 rounded-[18px] bg-navy px-4 text-sm font-medium text-white">Kaydet</button>
          </div>
          <p className="t-kucuk">Bu tarayıcıda saklanır.</p>
        </form>
      </div>
    </details>
  );
}

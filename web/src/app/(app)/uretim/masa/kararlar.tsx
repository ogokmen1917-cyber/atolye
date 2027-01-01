"use client";
// Kararlar ve Aksiyonlar: toplantıda alınan karar, sorumlusu, tarihi, durumu. Açık kalan eski kararlar masada kalır.
// Gündemdeki "Karar Yaz" düğmesi karar kutusunu o maddeyle doldurur (masa-karar olayı).
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gavel, NotebookPen, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { kararDurum, kararEkle } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type Karar = { id: number; hafta: string; metin: string; sorumlu: string | null; tarih: string | null; durum: "acik" | "devam" | "yapildi" | "iptal" };
const DURUM: Record<Karar["durum"], [string, string]> = { acik: ["Açık", "var(--muted-foreground)"], devam: ["Devam Ediyor", "var(--warn)"], yapildi: ["Yapıldı", "var(--done)"], iptal: ["Vazgeçildi", "#9AA3AD"] };
const gunYaz = (d: string | null) => (d ? new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" }) : "—");
const GIRDI = "h-11 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm";

export function KararYaz({ metin }: { metin: string }) {
  return (
    <button type="button" onClick={() => { window.dispatchEvent(new CustomEvent("masa-karar", { detail: metin })); document.getElementById("kararlar")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}
      className="inline-flex items-center gap-1 rounded-md bg-done-soft px-2 py-0.5 font-medium text-done outline-none hover:bg-done-soft/70 focus-visible:ring-2 focus-visible:ring-navy print:hidden">
      <NotebookPen className="size-3.5" aria-hidden />Karar Yaz
    </button>
  );
}

export function Kararlar({ kararlar, pzt, bugun, duzenler }: { kararlar: Karar[]; pzt: string; bugun: string; duzenler: boolean }) {
  const router = useRouter();
  const [metin, setMetin] = useState("");
  const [sorumlu, setSorumlu] = useState("");
  const [tarih, setTarih] = useState("");
  const [bekliyor, baslat] = useTransition();
  const kutu = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const f = (e: Event) => { setMetin((e as CustomEvent<string>).detail + ": "); setTimeout(() => kutu.current?.focus(), 350); };
    window.addEventListener("masa-karar", f);
    return () => window.removeEventListener("masa-karar", f);
  }, []);
  const gecen = new Date(Date.parse(pzt + "T00:00:00Z") - 7 * 86400000).toISOString().slice(0, 10);
  const haftaAd = (h: string) => (h === pzt ? "Bu hafta" : h === gecen ? "Geçen hafta" : `${gunYaz(h)} haftası`);

  function ekle() {
    baslat(async () => {
      const r = await kararEkle({ hafta: pzt, metin, sorumlu, tarih }, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Karar eklendi");
      setMetin(""); setSorumlu(""); setTarih("");
      router.refresh();
    });
  }
  function durum(k: Karar, d: Karar["durum"]) {
    baslat(async () => {
      const r = await kararDurum(k.id, d, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Güncellendi");
      router.refresh();
    });
  }

  return (
    <section id="kararlar" className="mt-4 rounded-2xl bg-card p-4 shadow-kabarik-kucuk break-inside-avoid">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold"><Gavel className="size-4.5" aria-hidden />Kararlar ve Aksiyonlar</h2>
        <span className="t-yan">açık kalan kararlar sonraki haftaya devreder</span>
      </header>
      {kararlar.length ? (
        <div className="overflow-x-auto">
          <table className="liste w-full min-w-[640px] text-sm">
            <thead><tr className="border-b text-left t-yan"><th className="py-1.5 font-medium">Hafta</th><th className="py-1.5 font-medium">Karar</th><th className="py-1.5 font-medium">Sorumlu</th><th className="py-1.5 text-right font-medium">Tarih</th><th className="py-1.5 pl-4 font-medium">Durum</th></tr></thead>
            <tbody>
              {kararlar.map((k) => {
                const gecikti = (k.durum === "acik" || k.durum === "devam") && !!k.tarih && k.tarih < bugun;
                const [ad, renk] = gecikti ? ["Gecikti", "var(--late)"] : DURUM[k.durum];
                return (
                  <tr key={k.id} className={cn("border-b border-border/70 last:border-0", (k.durum === "yapildi" || k.durum === "iptal") && "text-muted-foreground")}>
                    <td className="py-2 pr-3 whitespace-nowrap text-muted-foreground">{haftaAd(k.hafta)}</td>
                    <td className={cn("py-2 pr-3", k.durum === "iptal" && "line-through")}>{k.metin}</td>
                    <td className="py-2 pr-3">{k.sorumlu ?? "—"}</td>
                    <td className={cn("sayi py-2 text-right", gecikti && "text-late")}>{gunYaz(k.tarih)}</td>
                    <td className="py-2 pl-4">
                      {duzenler ? (
                        <label className="inline-flex items-center gap-1.5">
                          <i className="size-2 rounded-full" style={{ background: renk }} aria-hidden />
                          <span className="sr-only">Durum: {k.metin}</span>
                          <select value={k.durum} disabled={bekliyor} onChange={(e) => durum(k, e.target.value as Karar["durum"])} className={cn("h-8 rounded-lg bg-transparent pr-1 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", gecikti && "text-late")}>
                            {(Object.keys(DURUM) as Karar["durum"][]).map((d) => <option key={d} value={d}>{d === k.durum && gecikti ? "Gecikti" : DURUM[d][0]}</option>)}
                          </select>
                        </label>
                      ) : <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: gecikti ? renk : undefined }}><i className="size-2 rounded-full" style={{ background: renk }} aria-hidden />{ad}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="py-4 text-center t-yan">{duzenler ? "Henüz karar yok. Toplantıda aldığınız kararı aşağıya yazın." : "Bu hafta için yazılmış karar yok."}</p>}
      {duzenler ? (
        <form onSubmit={(e) => { e.preventDefault(); ekle(); }} className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-[minmax(0,1fr)_180px_150px_auto] print:hidden">
          <label className="sr-only" htmlFor="karar-metin">Karar</label>
          <input id="karar-metin" ref={kutu} value={metin} onChange={(e) => setMetin(e.target.value)} maxLength={300} placeholder="Karar yaz… (ör. SIP-15905'i perşembeye çek)" className={GIRDI} />
          <label className="sr-only" htmlFor="karar-sorumlu">Sorumlu</label>
          <input id="karar-sorumlu" value={sorumlu} onChange={(e) => setSorumlu(e.target.value)} maxLength={60} placeholder="Sorumlu" list="karar-kim" className={GIRDI} />
          <datalist id="karar-kim"><option value="Abdullah" /><option value="Osman" /><option value="Satış" /><option value="Sevkiyat" /><option value="Montaj" /></datalist>
          <label className="sr-only" htmlFor="karar-tarih">Tarih</label>
          <input id="karar-tarih" type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className={GIRDI} />
          <Button type="submit" className="h-11 px-4" disabled={bekliyor || !metin.trim()}><Plus aria-hidden />Karar Ekle</Button>
        </form>
      ) : null}
    </section>
  );
}

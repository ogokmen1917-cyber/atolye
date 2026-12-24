"use client";
// Sohbet penceresi ve bildirim listesi. Telefonda bütün ekranı kaplar; yazma kutusu başparmağın altında durur.
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, ChevronLeft, ExternalLink, Send } from "lucide-react";
import { toast } from "sonner";
import { bildirimOkundu, mesajGonder, mesajOkundu } from "@/lib/mesaj-islem";
import { cn } from "@/lib/utils";

export type Mesaj = { id: number; kisi_id: number; metin: string; at: string; zaman?: string };
export type Bildirim = { id: number; tur: string; baslik: string; metin: string | null; yol: string | null; at: string; zaman?: string };
const YENILE = 6000;

export function Sohbet({ kanal, ad, alt, siparis, ben, adlar, mesajlar, okunmamis }: { kanal: number; ad: string; alt: string; siparis: number | null; ben: number; adlar: Record<number, string>; mesajlar: Mesaj[]; okunmamis: number }) {
  const router = useRouter();
  const [metin, setMetin] = useState("");
  const [bekliyor, gecis] = useTransition();
  const islem = useRef(crypto.randomUUID());
  const son = useRef<HTMLDivElement>(null);
  const sonId = mesajlar.at(-1)?.id ?? 0;

  // Yeni mesaj gelince en alta iner; kanal açıkken gelen mesaj okundu sayılır.
  useEffect(() => { son.current?.scrollIntoView({ block: "end" }); }, [sonId]);
  useEffect(() => { if (okunmamis > 0) void mesajOkundu(kanal); }, [kanal, okunmamis, sonId]);
  useEffect(() => {
    const t = setInterval(() => { if (!document.hidden) router.refresh(); }, YENILE);
    return () => clearInterval(t);
  }, [router]);

  const gonder = () => {
    const t = metin.trim();
    if (!t || bekliyor) return;
    gecis(async () => {
      const r = await mesajGonder(kanal, t, islem.current);
      if (r.hata) { toast.error(r.hata); return; }
      islem.current = crypto.randomUUID(); setMetin(""); router.refresh();
    });
  };

  return (
    <div className="flex h-[calc(100dvh-190px)] min-h-[420px] flex-col overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk max-md:h-[calc(100dvh-230px)] max-md:min-h-[320px]">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Link href="/mesaj" aria-label="Sohbetlere dön" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-tile md:hidden"><ChevronLeft className="size-5" aria-hidden /></Link>
        <div className="min-w-0 flex-1"><h2 className={cn("truncate t-bolum", siparis && "sayi text-primary")}>{ad}</h2>{alt ? <p className="truncate t-kucuk">{alt}</p> : null}</div>
        {siparis ? <Link href={`/siparis/${siparis}`} className="flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] border border-border px-3 text-sm font-medium hover:bg-tile"><ExternalLink className="size-4" aria-hidden />Siparişi Aç</Link> : null}
      </header>
      <div role="log" aria-live="polite" aria-label="Mesajlar" className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
        {!mesajlar.length ? <p className="py-10 text-center t-yan">Henüz mesaj yok. İlk mesajı sen yaz.</p> : null}
        {mesajlar.map((m, i) => {
          const benim = m.kisi_id === ben, ayni = mesajlar[i - 1]?.kisi_id === m.kisi_id;
          return (
            <div key={m.id} className={cn("flex", benim ? "justify-end" : "justify-start", !ayni && i > 0 && "pt-2")}>
              <div className={cn("max-w-[82%] rounded-2xl px-3 py-2 md:max-w-[65%]", benim ? "rounded-br-md bg-navy text-white" : "rounded-bl-md bg-tile")}>
                {!benim && !ayni ? <p className="mb-0.5 text-xs font-semibold text-navy">{adlar[m.kisi_id] ?? "Bilinmeyen"}</p> : null}
                <p className="text-sm break-words whitespace-pre-wrap">{m.metin}</p>
                <p className={cn("sayi mt-0.5 text-right text-xs", benim ? "text-white/70" : "text-muted-foreground")}>{m.zaman}</p>
              </div>
            </div>
          );
        })}
        <div ref={son} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); gonder(); }} className="flex items-end gap-2 border-t border-border p-2.5">
        <label htmlFor="mesaj-kutu" className="sr-only">Mesaj</label>
        <textarea id="mesaj-kutu" value={metin} onChange={(e) => setMetin(e.target.value)} rows={1} maxLength={2000} placeholder="Mesaj yaz" enterKeyHint="send"
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); gonder(); } }}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-base outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        <button type="submit" disabled={!metin.trim() || bekliyor} aria-label="Gönder" className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40"><Send className="size-[18px]" aria-hidden /></button>
      </form>
    </div>
  );
}

export function BildirimListe({ bildirimler }: { bildirimler: Bildirim[] }) {
  const router = useRouter();
  const [bekliyor, gecis] = useTransition();
  const okundu = (id?: number) => gecis(async () => { const r = await bildirimOkundu(id); if (r.hata) toast.error(r.hata); else router.refresh(); });
  return (
    <div className="mb-3 overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3.5 py-2">
        <h2 className="flex items-center gap-2 t-bolum"><Bell className="size-4" aria-hidden />Bildirimler</h2>
        <button type="button" disabled={bekliyor} onClick={() => okundu()} className="flex h-9 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-medium text-navy hover:bg-tile disabled:opacity-50"><CheckCheck className="size-4" aria-hidden />Hepsi Okundu</button>
      </div>
      <ul>
        {bildirimler.map((b) => (
          <li key={b.id} className="border-b border-border last:border-0">
            <Link href={b.yol ?? "/mesaj"} onClick={() => okundu(b.id)} className="flex min-h-14 items-center gap-3 px-3.5 py-2 hover:bg-tile">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{b.baslik}</span>{b.metin ? <span className="block truncate t-yan">{b.metin}</span> : null}</span>
              <span className="sayi shrink-0 t-kucuk">{b.zaman}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

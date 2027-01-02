"use client";
// Satıştaki işin hızlı penceresi: bayiyi ara, durumu WhatsApp'tan yaz, termini değiştir, hatırlatma kur. Sipariş sayfasına girmeden.
import { useState } from "react";
import Link from "next/link";
import { BellPlus, CalendarClock, Copy, Phone, PhoneOff } from "lucide-react";
import { toast } from "sonner";
import { Islem } from "@/components/islem";
import { SipNo } from "@/components/tablo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { waBag, waNo } from "@/lib/durum-metni";
import { gorevEkle, terminDegistir, yetkiliGuncelle } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type HizliIs = {
  sid: number; no: string; bayi: string; il: string; ne: string; asama: string; asamaAd: string; renk: string; nerede: string; metin: string;
  telefon: string | null; yetkili: string | null; bayiId: number | null; sevk: string | null; randevu: string | null; termin: string | null; terminIso: string | null; gecikme: string | null; bugun: string; yarin: string;
};
const KARE = "flex! h-auto! min-h-[66px] w-full flex-col! items-center justify-center gap-1! rounded-lg border border-border bg-card px-1! py-2! text-sm font-medium text-foreground shadow-none! ring-0! outline-none hover:bg-tile focus-visible:ring-2! focus-visible:ring-navy [&_svg]:size-5!";

const S = ({ ad, children }: { ad: string; children: React.ReactNode }) => <div className="flex min-h-10 items-center justify-between gap-3 border-t border-(--satir-cizgi) py-1.5"><span className="shrink-0 text-muted-foreground">{ad}</span><span className="text-right font-medium">{children}</span></div>;

function Icerik({ x, degistirir }: { x: HizliIs; degistirir: boolean }) {
  const [metin, setMetin] = useState(x.metin);
  return (
    <DialogContent initialFocus={false} className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-y-auto p-4 max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-w-md">
      <div className="mb-3 pr-9"><p className="sayi text-xs text-primary"><SipNo no={x.no} /></p><DialogTitle className="text-lg leading-snug font-semibold">{x.bayi}</DialogTitle><DialogDescription className="t-kucuk">{[x.il, x.ne].filter(Boolean).join(" · ")}</DialogDescription></div>
      <div className={cn("mb-3 grid gap-2", degistirir ? "grid-cols-3" : "grid-cols-1")}>
        {x.telefon ? <a href={`tel:${x.telefon.replace(/[^\d+]/g, "")}`} className={KARE}><Phone aria-hidden />Bayiyi ara</a>
          : degistirir && x.bayiId ? <Islem className={KARE} baslik="Yetkili ve Telefon" aciklama={`${x.bayi} için telefon kayıtlı değil. Bir kez yaz, istasyonun bütün işlerinde görünür.`} alanlar={[{ k: "yetkili", etiket: "Yetkili", ilk: x.yetkili ?? "" }, { k: "telefon", etiket: "Telefon", tip: "tel", zorunlu: true }]} islem={yetkiliGuncelle.bind(null, x.bayiId)}><PhoneOff aria-hidden />Telefon ekle</Islem>
          : <span className={cn(KARE, "text-muted-foreground")}><PhoneOff aria-hidden />Telefon yok</span>}
        {degistirir ? <>
          <Islem className={KARE} baslik={x.terminIso ? "Termini Değiştir" : "Termin Yaz"} aciklama={`${x.no} için müşteri termini. Neden sipariş geçmişine yazılır.`} alanlar={[{ k: "termin", etiket: "Yeni Termin", tip: "date", zorunlu: true, ilk: x.terminIso ?? x.bugun }, { k: "neden", etiket: "Neden", tip: "textarea", zorunlu: true, ilk: x.terminIso ? "" : "Termin girilmemişti", ipucu: "ör. Müşteri açılışı erteledi" }]} onay="Termini Kaydet" islem={terminDegistir.bind(null, x.sid)}><CalendarClock aria-hidden />Termin</Islem>
          <Islem className={KARE} baslik="Hatırlatma Kur" aciklama="Seçtiğin gün Ana Ekran'da ve Takvim'de görünür." alanlar={[{ k: "baslik", etiket: "Ne yapılacak", zorunlu: true, ilk: `${x.bayi} aranacak` }, { k: "gun", etiket: "Gün", tip: "date", zorunlu: true, ilk: x.yarin, enAz: x.bugun }]} onay="Kur" islem={(f) => gorevEkle({ ...f, no: x.no, tip: "arama" })}><BellPlus aria-hidden />Hatırlat</Islem></> : null}
      </div>
      <S ad="Nerede"><span className="inline-flex items-center gap-2"><i aria-hidden className="size-2.5 shrink-0 rounded-[2px]" style={{ background: x.renk }} />{x.asamaAd}</span><span className="block text-sm font-normal text-muted-foreground">{x.nerede}</span></S>
      {x.sevk ? <S ad="Sevk günü">{x.sevk}</S> : null}{x.randevu ? <S ad="Montaj hedefi">{x.randevu}</S> : null}
      <S ad="Termin"><span className={cn(x.gecikme && "text-late")}>{x.termin ?? "Yok"}{x.gecikme ? `, ${x.gecikme}` : ""}</span></S>
      <div className="mt-1 border-t border-(--satir-cizgi) pt-2.5"><span className="mb-1 flex items-center justify-between text-muted-foreground">Bayiye gidecek yazı<button type="button" onClick={async () => { try { await navigator.clipboard.writeText(metin); toast.success("Yazı kopyalandı"); } catch { toast.error("Tarayıcı kopyalamaya izin vermedi."); } }} className="inline-flex min-h-0! items-center gap-1 rounded px-1.5 py-1 font-medium text-foreground outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy"><Copy className="size-4" aria-hidden />Kopyala</button></span>
        <textarea aria-label="Bayiye gidecek yazı" rows={5} value={metin} onChange={(e) => setMetin(e.target.value)} className="w-full resize-y rounded-md border border-input bg-card px-2.5 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" /></div>
      {x.telefon && !waNo(x.telefon) ? <p className="mt-1 t-kucuk">Kayıtlı numara cep değil; WhatsApp kişi seçtirir.</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link href={`/siparis/${x.sid}`} className="dugme flex items-center justify-center rounded-md border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy max-md:min-h-11">Siparişi aç</Link>
        <a href={waBag(x.telefon, metin)} target="_blank" rel="noreferrer" className="dugme flex items-center justify-center rounded-md bg-foreground text-background outline-none hover:bg-foreground/85 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 max-md:min-h-11">WhatsApp&apos;ta aç</a>
      </div>
    </DialogContent>
  );
}

/** Pencereyi açan düğme. İçeriği verilmezse "Durumu yaz" yazar. */
export function HizliDugme({ x, degistirir, className, children }: { x: HizliIs; degistirir: boolean; className?: string; children?: React.ReactNode }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAcik(true)} className={className ?? "dugme relative z-10 inline-flex shrink-0 items-center rounded-md border border-border bg-card px-3 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy"}>{children ?? <>Durumu yaz<span className="sr-only">: {x.no}</span></>}</button>
      <Dialog open={acik} onOpenChange={setAcik}>{acik ? <Icerik x={x} degistirir={degistirir} /> : null}</Dialog>
    </>
  );
}

"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, ChevronLeft, FileCheck, MapPin, Phone, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { EysYukle } from "@/components/eys-dugme";
import { ACIK, KOYU } from "@/components/eys";
import { Durum, KART } from "@/components/ik";
import { Islem } from "@/components/islem";
import { Yukle } from "@/components/yukle";
import { sahaBasla, sahaEkKaydet, sahaKapat, sahaRisk } from "@/lib/eys-islem";
import { cn } from "@/lib/utils";

const EH: [string, string][] = [["", "Seç"], ["evet", "Evet"], ["hayir", "Hayır"]];
export function SahaTelefon({ sid, no, yer, adres, telefon, toplanma, hastane, acilstop, durum, sorular, risk, kagit, teslim }: { sid: number; no: string; yer: string; adres: string | null; telefon: string | null; toplanma: string; hastane: string; acilstop: string; durum: string; sorular: string[]; risk: Record<string, boolean> | null; kagit: { kod: string; no: string | null; ad: string; var: boolean }[]; teslim: number }) {
  const router = useRouter(), [r, setR] = useState<Record<string, boolean>>(risk ?? {}), [acik, setAcik] = useState(false), [b, baslat] = useTransition();
  const yanit = sorular.filter((s) => typeof r[s] === "boolean").length, hayir = sorular.filter((s) => r[s] === false), tamam = !!risk && sorular.every((s) => risk[s]) && !acik, eksik = kagit.filter((k) => !k.var).length;
  const yap = (f: () => Promise<{ hata?: string; mesaj?: string }>) => baslat(async () => { const x = await f(); if (x.hata) { toast.error(x.hata); return; } setAcik(false); toast.success(x.mesaj); router.refresh(); });
  if (durum === "taslak" || durum === "onayda") return <div className={cn(KART, "mx-auto grid max-w-md justify-items-center gap-3 p-8 text-center")}><span className="grid size-12 place-items-center rounded-2xl bg-late-soft text-late"><ShieldAlert className="size-6" aria-hidden /></span><h1 className="t-bolum">Ekip Sahaya Çıkamaz</h1><p className="t-yan">{yer} işinin saha formu henüz onaylanmadı. {durum === "onayda" ? "İK müdürünün onayı bekleniyor." : "Müşteri temsilcisi formu dolduruyor."}</p><Link href={`/saha/${sid}`} className={ACIK}>Dosyayı Aç</Link></div>;
  return (
    <div className="mx-auto grid grid-cols-1 max-w-md gap-3">
      <header><Link href={`/saha?s=${sid}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground"><ChevronLeft className="size-4" aria-hidden />Saha Dosyaları</Link><p className="sayi text-sm font-semibold text-primary">{no}</p><h1 className="text-2xl font-semibold tracking-tight">{yer}</h1></header>
      <div className="grid grid-cols-2 gap-2">{adres ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${yer} ${adres}`)}`} target="_blank" rel="noreferrer" className={cn(ACIK, "h-12")}><MapPin aria-hidden />Yol Tarifi</a> : null}{telefon ? <a href={`tel:${telefon.replace(/[^\d+]/g, "")}`} className={cn(ACIK, "h-12")}><Phone aria-hidden />Yetkiliyi Ara</a> : null}</div>
      <p className="rounded-2xl bg-tile px-4 py-3 text-sm leading-relaxed"><b className="font-semibold">Toplanma:</b> {toplanma}<br /><b className="font-semibold">Hastane:</b> {hastane}<br /><b className="font-semibold">Acil stop:</b> {acilstop}</p>

      {durum === "onayli" ? <>
        <section className={cn(KART, "p-4")}>
          <div className="mb-1 flex items-center justify-between"><h2 className="t-bolum">1. Anlık Risk Kartı</h2>{tamam ? <Durum ton="done">Tamam</Durum> : null}</div>
          {tamam ? <button type="button" onClick={() => setAcik(true)} className="text-sm underline underline-offset-4">Yeniden doldur</button> : <>
            <p className="mb-1 t-yan">İşe başlamadan, sahada doldur.</p>
            <ul>{sorular.map((s) => <li key={s} className="flex min-h-14 items-center justify-between gap-3 border-b border-border py-2 last:border-b-0"><span className="text-base leading-snug">{s}</span><span className="flex shrink-0 gap-1.5">{([[true, "Evet"], [false, "Hayır"]] as const).map(([v, a]) => <button key={a} type="button" aria-pressed={r[s] === v} aria-label={`${s} ${a}`} onClick={() => setR({ ...r, [s]: v })} className={cn("h-11 min-w-14 rounded-xl px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy", r[s] === v ? (v ? "bg-done text-white" : "bg-late text-white") : "bg-navy-soft")}>{a}</button>)}</span></li>)}</ul>
            {hayir.length ? <p role="alert" className="my-3 rounded-xl bg-late-soft px-3 py-2.5 text-sm"><b className="block font-semibold text-late">İş Başlamaz</b>{hayir[0]} Hayır. Düzelt, sonra yeniden işaretle. Kaydedersen temsilci ve İK müdürü görür.</p> : null}
            <button type="button" disabled={yanit < sorular.length || b} onClick={() => yap(() => sahaRisk(sid, r, crypto.randomUUID()))} className={cn(KOYU, "mt-2 h-12 w-full")}>{yanit < sorular.length ? `${sorular.length - yanit} Soru Kaldı` : "Kartı Kaydet"}</button></>}
        </section>
        <section className={cn(KART, "p-4")}>
          <div className="mb-1 flex items-center justify-between"><h2 className="t-bolum">2. Islak İmza</h2>{eksik ? <Durum ton="warn">{eksik} Kâğıt</Durum> : <Durum ton="done">Tamam</Durum>}</div><p className="mb-1 t-yan">Kâğıtları imzalat, her birinin fotoğrafını çek. Aslı montaj dosyasında kalır.</p>
          <ul>{kagit.map((k) => <li key={k.kod} className="flex min-h-14 items-center gap-3 border-b border-border py-2 last:border-b-0"><span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", k.var ? "bg-done-soft text-done" : "bg-tile text-muted-foreground")}>{k.var ? <FileCheck className="size-5" aria-hidden /> : <Camera className="size-5" aria-hidden />}</span><span className="min-w-0 flex-1"><span className="block text-base leading-snug">{k.ad}</span>{k.no ? <span className="sayi block text-xs text-muted-foreground">{k.no}</span> : null}</span><EysYukle yer={`saha/${sid}`} etiket={`${k.ad} fotoğrafı`} kaydet={sahaEkKaydet.bind(null, sid, "imza", k.kod)} className="h-11 px-3">{k.var ? "Yeniden" : "Çek"}</EysYukle></li>)}</ul>
        </section>
        <button type="button" disabled={!tamam || !!eksik || b} onClick={() => yap(() => sahaBasla(sid))} className={cn(KOYU, "h-14 w-full text-base")}><Check aria-hidden />İşi Başlat</button>
        {!tamam || eksik ? <p className="text-center t-kucuk">{!tamam ? "Önce risk kartı tamamlanmalı" : `${eksik} imzalı kâğıdın fotoğrafı eksik`}</p> : null}
      </> : null}
      {durum === "sahada" || durum === "kapandi" ? <section className={cn(KART, "grid gap-3 p-4")}>
        <div className="flex items-center justify-between"><h2 className="t-bolum">{durum === "sahada" ? "İş Devam Ediyor" : "İş Kapandı"}</h2><Durum ton="done">{durum === "sahada" ? "Başladı" : "Kapandı"}</Durum></div>
        <Yukle sid={sid} tip="montaj_foto" kabul="image/*" className="h-12 w-full justify-center"><Camera aria-hidden />Montaj Fotoğrafı Ekle</Yukle>
        <EysYukle yer={`saha/${sid}`} kaydet={sahaEkKaydet.bind(null, sid, "teslim", null)} className="h-12 w-full">{teslim ? `Teslim Tutanağı Yüklendi (${teslim})` : "Teslim Tutanağını Yükle"}</EysYukle>
        {durum === "sahada" ? <Islem gorunum="birincil" className="w-full" baslik="Teslim ve Kapanış" aciklama="Teslim tutanağını sahada ıslak imzalat. Hayır dediğin madde kapanış tutanağına yazılır." onay="İşi Kapat" islem={sahaKapat.bind(null, sid)} alanlar={[{ k: "teslim_alan", etiket: "Teslim Alan Kişi", zorunlu: true }, { k: "kaza", etiket: "Kazasız Bitti mi", tip: "select", zorunlu: true, secenek: EH }, { k: "alan", etiket: "Alan Temizlendi, Atıklar Alındı mı", tip: "select", zorunlu: true, secenek: EH }, { k: "izin", etiket: "Bütün İzinler Kapatıldı mı", tip: "select", zorunlu: true, secenek: EH }, { k: "sikayet", etiket: "Müşteriden Şikâyet Gelmedi mi", tip: "select", zorunlu: true, secenek: [["", "Seç"], ["evet", "Gelmedi"], ["hayir", "Geldi"]] }, { k: "ders", etiket: "Not, Öğrenilen", tip: "textarea" }]}>Teslim ve Kapanış</Islem> : null}
        <Link href="/ik/olay?yeni=1" className="text-center text-sm underline underline-offset-4">Kaza ya da Ramak Kala Bildir</Link>
      </section> : null}
    </div>
  );
}

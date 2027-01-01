"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, CloudCheck, CloudOff, Link2, Upload } from "lucide-react";
import { toast } from "sonner";
import { EysYukle } from "@/components/eys-dugme";
import { BelgeAdi, KOYU, SatirCizgi } from "@/components/eys";
import { BasHarf, Cubuk, Durum, KART } from "@/components/ik";
import { MenuDugme } from "@/components/ik-dugme";
import { ALANLAR, SORULAR, YONTEMLER, sahaBelgeleri, sahaEksikleri, sahaYuzde, type Cevap, type EkipKisi, type Marka } from "@/lib/eys";
import { sahaEkKaydet, sahaGonder, sahaYaz } from "@/lib/eys-islem";
import { gunAz, ggaayyyy } from "@/lib/ik";
import { cn } from "@/lib/utils";

const KUTU = "h-11 w-full rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:h-10 md:text-sm";
function Baslik({ n, ad, sag }: { n: number; ad: string; sag?: React.ReactNode }) { return <div className="mb-3 flex items-center gap-2.5"><span aria-hidden className="grid size-6 place-items-center rounded-lg bg-navy text-xs font-semibold text-white">{n}</span><h2 className="text-base font-semibold">{ad}</h2>{sag ? <span className="ml-auto inline-flex items-center gap-1.5 t-kucuk">{sag}</span> : null}</div>; }

export function SahaForm({ sid, no, yer, marka, is, randevu, bitis, ekip, kisiler, ekler, ilk, yeni, hatirlandi, geri }: { sid: number; no: string; yer: string; marka: Marka; is: string; randevu: string | null; bitis: string | null; ekip: string | null; kisiler: EkipKisi[]; ekler: string[]; ilk: Cevap; yeni: boolean; hatirlandi: boolean; geri: string | null }) {
  const router = useRouter();
  const [c, setC] = useState<Cevap>({ is, ...ilk }), [kayit, setKayit] = useState<"" | "yaziliyor" | "tamam" | "hata">(""), [bekliyor, baslat] = useTransition(), [no2] = useState(() => crypto.randomUUID());
  const son = useRef<Cevap | null>(null), zaman = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Yazdıkça kaydedilir; sayfadan çıkarken bekleyen kayıt varsa hemen gönderilir.
  const kaydet = async () => { if (zaman.current) { clearTimeout(zaman.current); zaman.current = null; } const v = son.current; if (!v) return true; son.current = null; setKayit("yaziliyor"); const r = await sahaYaz(sid, v).catch(() => ({ hata: "Bağlantı yok" })); if (r.hata) { son.current ??= v; setKayit("hata"); return false; } setKayit("tamam"); return true; };
  const ref = useRef(kaydet); useEffect(() => { ref.current = kaydet; });
  useEffect(() => () => { void ref.current(); }, []);
  const yaz = (k: string, v: string) => { const y = { ...c, [k]: v }; setC(y); son.current = y; if (zaman.current) clearTimeout(zaman.current); zaman.current = setTimeout(() => void ref.current(), 700); };

  const eksik = sahaEksikleri(c, { ekip, randevu }, kisiler, ekler), belge = sahaBelgeleri(c, marka), y = sahaYuzde(c), bos = (k: string) => eksik.some((e) => e.k === k);
  const gonder = () => baslat(async () => { son.current = null; const r = await sahaGonder(sid, c, no2); if (r.hata) { toast.error(r.hata); return; } toast.success(r.mesaj); router.push(`/saha/${sid}`); router.refresh(); });
  return (
    <>
      <MenuDugme yol={`/saha/${sid}/form`}><span role="status" className={cn("inline-flex items-center gap-1.5 text-sm", kayit === "hata" ? "text-late" : "text-muted-foreground")}>{kayit === "hata" ? <><CloudOff className="size-4" aria-hidden />Kaydedilemedi</> : kayit === "yaziliyor" ? "Kaydediliyor…" : kayit === "tamam" ? <><CloudCheck className="size-4" aria-hidden />Kaydedildi</> : null}</span></MenuDugme>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section className={cn(KART, "min-w-0 p-4 sm:p-5")}>
          <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1"><Link href={`/saha?s=${sid}`} aria-label="Saha dosyalarına dön" className="grid size-9 place-items-center rounded-xl hover:bg-navy-soft"><ArrowLeft className="size-[18px]" aria-hidden /></Link><span className="sayi font-semibold text-primary">{no}</span><h1 className="t-bolum">Saha Formu, {yer}</h1><span className="ml-auto flex items-center gap-2"><Cubuk dolu={y} toplam={100} ton={y === 100 ? "done" : "warn"} className="w-24" /><span className="sayi text-sm text-muted-foreground">%{y}</span></span></header>
          {geri ? <p className="mb-5 rounded-xl bg-warn-soft px-3 py-2.5 text-sm"><b className="font-semibold text-warn">Geri geldi:</b> {geri}</p> : null}

          <Baslik n={1} ad="İş Bilgileri" sag={<><Link2 className="size-3.5" aria-hidden />Siparişten geldi</>} />
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_1.2fr_1fr_.8fr]">
            <label className="grid grid-cols-1 gap-1 t-kucuk">Yapılacak İş<input value={c.is ?? ""} onChange={(e) => yaz("is", e.target.value)} className={cn(KUTU, "text-foreground")} /></label>
            <label className="grid grid-cols-1 gap-1 t-kucuk">Çalışma Yöntemi<select value={c.yontem ?? ""} onChange={(e) => yaz("yontem", e.target.value)} className={cn(KUTU, "text-foreground", bos("yontem") && "ring-1 ring-warn")}><option value="">Seç</option>{YONTEMLER.map(([k, a]) => <option key={k} value={k}>{k === "İŞE ÖZEL" ? a : `${a} (${k})`}</option>)}</select></label>
            <p className="grid grid-cols-1 content-start gap-1 t-kucuk">Montaj Ekibi<span className={cn("flex h-10 items-center rounded-xl bg-tile px-3 text-sm", ekip ? "text-foreground" : "text-late")}>{ekip ?? "Atanmadı"}</span></p>
            <p className="grid grid-cols-1 content-start gap-1 t-kucuk">Montaj Günü<span className={cn("sayi flex h-10 items-center rounded-xl bg-tile px-3 text-sm", randevu ? "text-foreground" : "text-late")}>{randevu ? ggaayyyy(randevu) : "Verilmedi"}{randevu && bitis && bitis > randevu ? `, ${gunAz(randevu, bitis) + 1} gün` : ""}</span></p>
          </div>

          <Baslik n={2} ad="Sahada Ne Var?" sag="Cevaba göre belgeler sağda oluşur" />
          <div className="mb-7 grid grid-cols-1 gap-x-8 md:grid-cols-2">{SORULAR.map((s) => (
            <fieldset key={s.k} className="flex min-h-[58px] items-center justify-between gap-3 border-b border-border py-2"><legend className="sr-only">{s.soru}</legend><span className="min-w-0 text-sm leading-snug" aria-hidden>{s.soru}{c[s.k] === "evet" ? <span className="block text-xs text-primary">{s.sonuc}</span> : null}</span>
              <span className="flex shrink-0 gap-1">{([["evet", "Evet"], ["hayir", "Hayır"]] as const).map(([v, a]) => <button key={v} type="button" aria-pressed={c[s.k] === v} onClick={() => yaz(s.k, v)} className={cn("h-10 rounded-md px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-navy md:h-9", c[s.k] === v ? "bg-navy text-white" : "bg-navy-soft text-muted-foreground hover:text-foreground")}>{a}</button>)}</span></fieldset>))}</div>

          <Baslik n={3} ad="İstasyon ve Acil Durum" sag={yeni && hatirlandi ? <><Link2 className="size-3.5" aria-hidden />Bu istasyonun geçen işinden geldi, kontrol et</> : null} />
          <div className="mb-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{ALANLAR.map((a) => <label key={a.k} className={cn("grid gap-1 t-kucuk", bos(a.k) && c.yontem && "text-warn")}>{a.ad}<input value={c[a.k] ?? ""} onChange={(e) => yaz(a.k, e.target.value)} type={a.k === "telefon" ? "tel" : "text"} placeholder={a.ipucu} className={cn(KUTU, "text-foreground", a.k === "telefon" && "sayi")} /></label>)}</div>

          <Baslik n={4} ad="Ekip ve Araç" sag={kisiler.length ? <><Link2 className="size-3.5" aria-hidden />Personel kartından geldi</> : null} />
          <div className="flex flex-wrap gap-2">
            {kisiler.map((k) => <span key={k.id} className={cn("flex min-h-12 items-center gap-2.5 rounded-xl bg-card px-3 py-1.5 ring-1 ring-inset", k.eksik.length ? "ring-late" : "ring-border")}><BasHarf ad={k.ad} /><span><span className="block text-sm font-medium leading-snug">{k.ad}</span><span className={cn("block text-xs", k.eksik.length ? "text-late" : "text-done")}>{k.eksik.length ? `Eksik: ${k.eksik.join(", ")}` : "Uygun"}</span></span></span>)}
            {ekip && !kisiler.length ? <label className="flex min-h-12 max-w-xl items-center gap-3 rounded-xl bg-tile px-3 py-2 text-sm"><input type="checkbox" checked={c.ekip_elden === "evet"} onChange={(e) => yaz("ekip_elden", e.target.checked ? "evet" : "")} className="size-5 accent-[var(--navy)]" /><span>Bu ekibin personeli AtOlye’ye girilmedi. Eğitim, muayene ve pasaport belgelerini elden kontrol ettim.</span></label> : null}
            {([["platform", "Platform Raporu"], ["vinc", "Kaldırma Planı"]] as const).filter(([k]) => c[k] === "evet").map(([k, a]) => { const tip = k === "vinc" ? "kaldirma" : k, v = ekler.includes(tip); return <EysYukle key={k} yer={`saha/${sid}`} className={cn("h-12", !v && "ring-late")} kaydet={async (yol) => { if (!(await ref.current())) return { hata: "Form kaydedilemedi. Tekrar dene." }; if (yeni) await sahaYaz(sid, c); return sahaEkKaydet(sid, tip, null, yol); }}>{v ? <Check className="text-done" aria-hidden /> : <Upload aria-hidden />}{a}{v ? " Yüklendi" : ""}</EysYukle>; })}
          </div>
        </section>
        <aside className={cn(KART, "lg:sticky lg:top-3")}>
          <section className="p-4"><h2 className="mb-1 text-base font-semibold">Oluşan Belgeler</h2><ul>{belge.map((b) => { const tamam = b.tur === "ek" ? ekler.includes(b.kod) : b.kod === "yontem" ? !!c.yontem : y === 100; return <SatirCizgi key={b.kod} sol={<BelgeAdi>{b.ad}</BelgeAdi>} alt={b.no ? <span className="sayi pl-6">{b.no}</span> : undefined} sag={<Durum ton={tamam ? "done" : b.tur === "ek" ? "late" : "warn"}>{tamam ? "Hazır" : b.tur === "ek" ? "Yok" : "Eksik"}</Durum>} />; })}</ul></section>
          {eksik.length ? <section className="border-t border-border p-4"><h2 className="mb-1 text-base font-semibold">Göndermeden Önce</h2><ul>{eksik.map((e, i) => <SatirCizgi key={i} sol={<Durum ton="warn"><span className="whitespace-normal text-foreground">{e.ad}</span></Durum>} />)}</ul></section> : null}
          <div className="border-t border-border p-4"><button type="button" disabled={!!eksik.length || bekliyor} onClick={gonder} className={cn(KOYU, "w-full")}><Check aria-hidden />{bekliyor ? "Gönderiliyor…" : "İK Müdürünün Onayına Gönder"}</button><p className="mt-2 text-center t-kucuk">{eksik.length ? `${eksik.length} eksik tamamlanınca gönderilir` : "Onaylanınca çıktısı alınır, sahada ıslak imzalanır"}</p></div>
        </aside>
      </div>
    </>
  );
}

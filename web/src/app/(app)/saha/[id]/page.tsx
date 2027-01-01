// Tek işin saha dosyası: solda belgeler, ortada seçilen kâğıt, sağda onay sırası. İK müdürü burada onaylar.
import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ChevronLeft, CircleCheck, CircleDashed, Pencil, Printer, Smartphone, Undo2, Check } from "lucide-react";
import { DosyaAc, EysYukle } from "@/components/eys-dugme";
import { ACIK, KOYU, Sekmeler } from "@/components/eys";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { Bekleme, Durum, KART, KisiAdi } from "@/components/ik";
import { Islem } from "@/components/islem";
import { Kagit } from "@/components/saha-kagit";
import { sahaDuzelt, sahaEkKaydet, sahaGeri, sahaOnayla } from "@/lib/eys-islem";
import { kapi } from "@/lib/ik-kapi";
import { sahaVeri, SAHA_AD, saatli } from "@/lib/saha-veri";
import { cn } from "@/lib/utils";

export const metadata = { title: "Saha Dosyası · AtOlye 2.0" };
type P = { params: Promise<{ id: string }>; searchParams: Promise<{ b?: string; g?: string }> };

async function Icerik({ params, searchParams }: P) {
  const [{ id }, p] = await Promise.all([params, searchParams]);
  const { sb, ben, ik } = await kapi("/saha");
  const v = await sahaVeri(sb, +id);
  if (!v) notFound();
  const d = v.d, s = d?.durum ?? "taslak", b = v.belgeler.find((x) => x.kod === p.b) ?? v.belgeler[0], ek = v.ekler.filter((e) => (b.tur === "ek" ? e.tip === b.kod : e.tip === "imza" && e.kod === b.kod)).at(-1);
  const imzali = v.belgeler.filter((x) => x.imza && v.ekler.some((e) => e.tip === "imza" && e.kod === x.kod)).length, imzaSay = v.belgeler.filter((x) => x.imza).length;
  const yazar = ["yonetici", "satis", "ik"].includes(ben.rol) || !!ben.yetki?.includes("secg"), foto = !!ek && !(b.tur !== "ek" && p.g === "form");
  const url = foto && /\.(jpe?g|png)$/.test(ek.yol) ? (await sb.storage.from("eys").createSignedUrl(ek.yol, 900)).data?.signedUrl : null;
  const adim: { ad: string; alt: string; ok: boolean }[] = [
    { ad: "Müşteri Temsilcisi", ok: !!d?.gonderildi_at && s !== "taslak", alt: d?.gonderildi_at && s !== "taslak" ? `${v.ad(d.gonderen_id)} gönderdi, ${saatli(d.gonderildi_at)}` : v.temsilci || "Dolduracak" },
    { ad: "İK Müdürü", ok: !!d?.onay_at, alt: d?.onay_at ? `${v.ad(d.onaylayan_id)} onayladı, ${saatli(d.onay_at)}` : s === "onayda" ? "Onay bekliyor" : "Sırada" },
    { ad: "Islak İmza", ok: !!d?.onay_at && imzali === imzaSay, alt: `${imzaSay} kâğıdın ${imzali} tanesi yüklendi` },
    { ad: "İş Başladı", ok: !!d?.basladi_at, alt: d?.basladi_at ? saatli(d.basladi_at) : "Risk kartından sonra" },
    { ad: "Kapanış", ok: s === "kapandi", alt: d?.kapandi_at ? saatli(d.kapandi_at) : "İş bitince" },
  ];
  return (
    <>
      <MenuDugme yol={`/saha/${id}`}>{d ? <Link href={`/saha/${id}/yazdir`} className={cn(ACIK, "h-8 px-3")}><Printer aria-hidden />İmza İçin Yazdır</Link> : null}</MenuDugme>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[246px_minmax(0,1fr)_280px]">
        <aside className={cn(KART, "min-w-0")}>
          <header className="border-b border-border p-4"><Link href={`/saha?s=${id}`} className="mb-1.5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Saha Dosyaları</Link><Link href={`/siparis/${id}`} className="sayi block text-sm font-semibold text-primary hover:underline">{v.no}</Link><h1 className="t-bolum">{v.yer}</h1><Durum ton={s === "taslak" || s === "onayda" ? "warn" : "done"}>{s === "onayda" && ik ? "Onayını Bekliyor" : SAHA_AD[s]}</Durum></header>
          <nav aria-label="Belgeler">{v.belgeler.map((x) => { const tamam = x.tur === "ek" ? v.ekler.some((e) => e.tip === x.kod) : x.imza ? v.ekler.some((e) => e.tip === "imza" && e.kod === x.kod) : v.yuzde === 100; return <Link key={x.kod} href={`/saha/${id}?b=${x.kod}`} scroll={false} aria-current={x.kod === b.kod ? "page" : undefined} className={cn("flex items-center gap-2 border-b border-border px-4 py-2.5 text-sm outline-none last:border-b-0 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset", x.kod === b.kod ? "bg-satir-secili" : "hover:bg-tile")}><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{x.ad}</span><span className="sayi block text-xs text-muted-foreground">{[x.no, x.imza ? "ıslak imza" : ""].filter(Boolean).join(", ")}</span></span>{tamam ? <CircleCheck className="size-4 text-done" aria-label="Tamam" /> : <CircleDashed className="size-4 text-warn" aria-label="Bekliyor" />}</Link>; })}</nav>
          <p className="flex items-center gap-2 border-t border-border px-4 py-3 t-kucuk"><Archive className="size-4 shrink-0" aria-hidden />Kâğıdın aslı montaj dosyasında durur</p>
        </aside>
        <section className="min-w-0 rounded-2xl bg-cubuk p-4 max-sm:p-2" aria-label={b.ad}>
          {ek && b.tur !== "ek" ? <div className="mb-3 flex justify-center"><Sekmeler ad="Kâğıt" L={[{ href: `/saha/${id}?b=${b.kod}`, ad: "İmzalı Kâğıt", secili: foto }, { href: `/saha/${id}?b=${b.kod}&g=form`, ad: "Form", secili: !foto }]} /></div> : null}
          {foto ? <div className="grid justify-items-center gap-3">{url ? <img src={url} alt={`${b.ad}, yüklenen kâğıt`} className="max-h-[900px] w-auto max-w-full rounded-lg bg-white shadow-kabarik" /> : <p className="py-10 t-yan">Bu dosyanın önizlemesi yok.</p>}<DosyaAc yol={ek.yol} className={ACIK}>Tam Ekran Aç</DosyaAc></div>
            : b.tur === "ek" ? <div className="grid justify-items-center gap-3 py-16 text-center"><p className="t-yan">{b.ad} henüz yüklenmedi.</p>{s === "taslak" && d ? <EysYukle yer={`saha/${id}`} kaydet={sahaEkKaydet.bind(null, v.sid, b.kod, null)}>Yükle</EysYukle> : null}</div> : <Kagit b={b} v={v} />}
        </section>
        <aside className={cn(KART, "min-w-0")}>
          <section className="p-4"><h2 className="mb-3 text-base font-semibold">Onay Sırası</h2><ol>{adim.map((a, i) => <li key={a.ad} className="relative flex gap-3 pb-4 last:pb-0">{i < adim.length - 1 ? <i aria-hidden className={cn("absolute top-5 bottom-0 left-[9px] w-px", a.ok ? "bg-done" : "bg-border")} /> : null}{a.ok ? <CircleCheck className="size-5 shrink-0 text-done" aria-label="Tamam" /> : <CircleDashed className="size-5 shrink-0 text-muted-foreground" aria-label="Bekliyor" />}<span className="min-w-0"><span className="block text-sm font-medium leading-snug">{a.ad}</span><span className="block t-kucuk">{a.alt}</span></span></li>)}</ol></section>
          <section className="border-t border-border p-4"><h2 className="mb-2 text-base font-semibold">Ekip</h2>{v.kisiler.length ? <ul className="grid grid-cols-1 gap-2.5">{v.kisiler.map((k) => <li key={k.id} className="flex items-center justify-between gap-2"><KisiAdi ad={k.ad} alt={k.eksik.length ? k.eksik.join(", ") : k.gorev} />{k.eksik.length ? <Durum ton="late">Eksik</Durum> : <Durum ton="done">Uygun</Durum>}</li>)}</ul> : <p className="t-yan">{v.ekip ? "Bu ekibin personeli listeye girilmedi." : "Ekip atanmadı."}{v.c.ekip_elden === "evet" ? " Belgeleri temsilci elden kontrol etti." : ""}</p>}</section>
          <section className="grid grid-cols-1 gap-2 border-t border-border p-4">
            {s === "onayda" && ik ? <><Tikla islem={sahaOnayla.bind(null, v.sid)} className={KOYU}><Check aria-hidden />Onayla</Tikla><Islem className="w-full" baslik="Geri Gönder" aciklama="Temsilci sebebi görür, düzeltip yeniden gönderir." onay="Geri Gönder" islem={sahaGeri.bind(null, v.sid)} alanlar={[{ k: "sebep", etiket: "Neyi Düzeltsin", tip: "textarea", zorunlu: true }]}><Undo2 aria-hidden />Geri Gönder</Islem></> : null}
            {s === "taslak" && yazar ? <Link href={`/saha/${id}/form`} className={KOYU}><Pencil aria-hidden />{d ? "Forma Devam Et" : "Formu Doldur"}</Link> : null}
            {s === "onayli" || s === "sahada" ? <Link href={`/saha/${id}/telefon`} className={KOYU}><Smartphone aria-hidden />Saha Adımları</Link> : null}
            {(s === "onayli" || s === "onayda") && yazar ? <Islem className="w-full" baslik="Formu Düzelt" aciklama="Form yeniden açılır. Onay düşer ve yüklenen imzalı kâğıtlar silinir; hepsi yenilenir." onay="Düzeltmeye Aç" islem={sahaDuzelt.bind(null, v.sid)}><Pencil aria-hidden />Formu Düzelt</Islem> : null}
            {d?.geri_sebep && s === "taslak" ? <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm">{d.geri_sebep}</p> : null}
          </section>
        </aside>
      </div>
    </>
  );
}
export default function Sayfa(p: P) { return <Bekleme><Icerik {...p} /></Bekleme>; }

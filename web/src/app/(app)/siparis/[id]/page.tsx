import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Check, ChevronLeft, FastForward, FileText, ImagePlus, MessageSquare, Minus, PackageCheck, Pencil, Phone, Plus, Send, Upload, UserRoundPen } from "lucide-react";
import { MontajBitti } from "@/components/montaj-bitti";
import { Islem, type Alan } from "@/components/islem";
import { PdfYap, TopluIndir } from "@/components/dosya-arac";
import { Yukle } from "@/components/yukle";
import type { Urun } from "@/components/urun-sec";
import { Etiket } from "@/components/parca";
import { EkKalem } from "./ek-kalem";
import { adetAzalt, sahaMuaf, siparisIptal, terminDegistir, cizimciAta, farkAc, farkKarar, hakedisIlerle, kargoKapat, musteriOnayKaydet, siparisOnayla, surveyAtla, surveyPlanla, surveyTamamla, yetkiliGuncelle } from "@/lib/islem";
import { ADIM_SIRA, katHex, ASAMA_AD, HAKEDIS_AD, HAP, SURVEY_AD, TESLIM_AD, aciliyet, baslik, bugunTr, dosyaAdi, engel, kalanGun, siradaki, tarih, type Is } from "@/lib/satis";
import { KOVA } from "@/lib/supabase/config";
import { hepsi } from "@/lib/supabase/hepsi";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Siparis = Is & {
  durum: string; onay_at: string | null; bayi_id: number; musteri: string | null; survey_tarih: string | null; survey_gerekli: boolean | null;
  onay_kayitli: boolean | null; sevk_sayisi: number | null; montaj_ekip: string | null; montaj_foto: number | null; hakedis_tutar: number | null;
};
type Kalem = { kalem_id: number; kod: string | null; ad: string | null; tur: string; birim: string | null; miktar: number; parca_toplam: number | null; bekliyor: number; uretimde: number; hazir: number; sevk: number; teslim: number; su_an_bolum: string | null };
type Dosya = { id: number; tip: string; yol: string; surum: number | null; at: string | null };
type Fark = { id: number; aciklama: string | null; durum: string; acildi_at: string | null; karar_at: string | null; eski_surum: number; acan_id: number | null; karar_veren: number | null; kalem: { urun: { kod: string; ad: string } | null } | null };

const KARGO = ["Yurtiçi", "Aras", "MNG", "Sürat", "PTT", "Diğer"].map((z) => [z, z] as [string, string]);
const OLAY: Record<string, string> = {
  onay: "Sipariş onaylandı", kapanis: "Sipariş kapandı", yeniden_acildi: "Sipariş yeniden açıldı", montaj_ziyaret: "Montaj ziyareti yazıldı", hakedis_gonderildi: "Hakediş gönderildi",
  hakedis_kalem: "Hakediş kalemleri kaydedildi", hakedis_duzeltme: "Gönderilmiş hakediş düzeltildi", plan: "Sevk ve montaj planı değişti", plan_durum: "Plan onay durumu değişti",
  siparis_iptal: "Sipariş iptal edildi", termin: "Termin değişti", ic_termin: "İç termin değişti", saha_muaf: "Saha formu muafiyeti değişti",
  aktarim: "1.x'ten aktarıldı", siparis_onay: "Sipariş onaylandı", musteri_onay: "Müşteri onayı kaydedildi", survey_planla: "Survey planlandı",
  survey_tamam: "Survey tamamlandı", survey_atla: "Survey atlandı", sevk: "Sevk edildi", kargo_kapat: "Kargo kapatıldı", montaj_kapat: "Montaj kapatıldı",
  fark_ac: "Fark kartı açıldı", fark_karar: "Fark kartı karara bağlandı", hakedis_ilerle: "Hakediş durumu değişti", ek_kalem: "Ek kalem eklendi",
};
const DOSYA_TIP: Record<string, string> = { cizim: "Üretim Çizimi", onay_belgesi: "Müşteri Onay Belgesi", diger: "Diğer" };
const kalemDurum = (z: Kalem): [string, string] =>
  z.tur === "hizmet" ? ["Hizmet", "bg-tile text-muted-foreground"]
    : z.teslim > 0 ? ["Teslim Edildi", "bg-done-soft text-done"]
    : z.sevk > 0 ? ["Sevk Edildi", "bg-done-soft text-done"]
    : z.hazir > 0 && z.hazir >= (z.parca_toplam ?? 0) ? ["Hazır", "bg-navy-soft text-foreground"]
    : z.uretimde > 0 || z.hazir > 0 ? ["Üretimde", "bg-done-soft text-done"]
    : ["Bekliyor", "bg-tile text-muted-foreground"];

function Kart({ baslik: b, yan, children, id, className }: { baslik: string; yan?: React.ReactNode; children: React.ReactNode; id?: string; className?: string }) {
  return (
    <section id={id} className={cn("scroll-mt-24 rounded-2xl bg-yuz shadow-kabarik", className)}>
      <header className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 px-5 py-2">
        <h2>{b}</h2>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">{yan}</div>
      </header>
      {children}
    </section>
  );
}
function Satir({ ad, children, bos = "girilmedi" }: { ad: string; children?: React.ReactNode; bos?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t px-5 py-2.5 text-sm">
      <dt className="shrink-0 text-muted-foreground">{ad}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children || <span className="font-normal text-muted-foreground">{bos}</span>}</dd>
    </div>
  );
}

type Arama = Promise<{ yeni?: string; uyari?: string }>;

async function Detay({ params, sp }: { params: Promise<{ id: string }>; sp: Arama }) {
  const id = +(await params).id;
  const { yeni, uyari } = await sp;
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sb = await sunucuSb();
  const { data: x0 } = await sb.from("satis_liste").select("*").eq("siparis_id", id).maybeSingle();
  if (!x0) notFound();
  const x = x0 as Siparis;

  const [ben, s, K, D, sv, F, O, H, kg, mo, cizimciler, ekipler] = await Promise.all([
    benKimim(),
    sb.from("siparis").select("sorumlu_id,cizimci_id,fatura_musteri_id,siparis_tarihi,olusturma,saha_muaf_neden").eq("id", id).maybeSingle(),
    sb.from("kalem_durum").select("*").eq("siparis_id", id).order("kalem_id"),
    sb.from("dosya").select("id,tip,yol,surum,at").eq("siparis_id", id).order("at", { ascending: false }),
    sb.from("survey").select("id,durum,tarih,atlama_sebebi,survey_olcu(alan,genislik_cm,yukseklik_cm),survey_foto(id,yol,at)").eq("siparis_id", id).maybeSingle(),
    sb.from("fark_karti").select("id,aciklama,durum,acildi_at,karar_at,eski_surum,acan_id,karar_veren,kalem!inner(siparis_id,urun(kod,ad))").eq("kalem.siparis_id", id).order("id", { ascending: false }),
    sb.from("olay").select("at,tip,kisi_id").eq("siparis_id", id).neq("tip", "miktar").order("at", { ascending: false }).limit(30),
    sb.from("hakedis").select("durum,tutar,fatura_no,gonderildi_at,odendi_at").eq("siparis_id", id).order("id", { ascending: false }).limit(1),
    sb.from("kargo").select("firma,kargo_no,fatura_no").eq("siparis_id", id).limit(1),
    sb.from("musteri_onay").select("onaylayan,onay_tarihi,aciklama").eq("siparis_id", id).order("id", { ascending: false }).limit(1),
    sb.from("kisi").select("id,ad").eq("rol", "cizim").eq("aktif", true).order("ad"),
    sb.from("ekip").select("id,ad").order("ad"),
  ]);
  const S = (s.data ?? {}) as { sorumlu_id?: number; cizimci_id?: number; fatura_musteri_id?: number; siparis_tarihi?: string; olusturma?: string; saha_muaf_neden?: string | null };
  const kalemler = (K.data ?? []) as Kalem[];
  // Montaj ziyaretleri ve kalem bazında takılan toplamı.
  const [ZR, ZD] = await Promise.all([
    sb.from("montaj_ziyaret").select("id,gun,notu,bos_sebep,ekip(ad),kisi(ad),montaj_ziyaret_kalem(takilan,hasarli,gelmeyen)").eq("siparis_id", id).order("gun").order("id"),
    sb.from("montaj_kalem_durum").select("miktar,takilan,hasarli,gelmeyen").eq("siparis_id", id),
  ]);
  const ziyaretler = (ZR.data ?? []) as unknown as { id: number; gun: string; notu: string | null; bos_sebep: string | null; ekip: { ad: string } | null; kisi: { ad: string } | null; montaj_ziyaret_kalem: { takilan: number; hasarli: number; gelmeyen: number }[] }[];
  const mTop = ((ZD.data ?? []) as { miktar: number; takilan: number; hasarli: number; gelmeyen: number }[]).reduce((a, d) => ({ miktar: a.miktar + +d.miktar, takilan: a.takilan + +d.takilan, hasarli: a.hasarli + +d.hasarli, gelmeyen: a.gelmeyen + +d.gelmeyen }), { miktar: 0, takilan: 0, hasarli: 0, gelmeyen: 0 });
  const dosyalar = ((D.data ?? []) as Dosya[]);
  const belgeler = dosyalar.filter((d) => d.tip !== "montaj_foto");
  const survey = sv.data as { durum: string; tarih: string | null; atlama_sebebi: string | null; survey_olcu: { alan: string | null; genislik_cm: number | null; yukseklik_cm: number | null }[]; survey_foto: { id: number; yol: string }[] } | null;
  const fotolar = [...(survey?.survey_foto ?? []).map((f) => ({ yol: f.yol, grup: "Survey" })), ...dosyalar.filter((d) => d.tip === "montaj_foto").map((d) => ({ yol: d.yol, grup: "Montaj" }))];
  const farklar = (F.data ?? []) as unknown as Fark[];
  const olaylar = (O.data ?? []) as { at: string; tip: string; kisi_id: number | null }[];
  const hk = H.data?.[0] as { durum: string; tutar: number | null; fatura_no: string | null; gonderildi_at: string | null; odendi_at: string | null } | undefined;
  const kargo = kg.data?.[0] as { firma: string | null; kargo_no: string | null; fatura_no: string | null } | undefined;
  const onay = mo.data?.[0] as { onaylayan: string | null; onay_tarihi: string | null; aciklama: string | null } | undefined;

  const kisiIds = [...new Set([S.sorumlu_id, S.cizimci_id, ...olaylar.map((o) => o.kisi_id), ...farklar.flatMap((f) => [f.acan_id, f.karar_veren])].filter(Boolean))] as number[];
  const yollar = [...belgeler.map((d) => d.yol), ...fotolar.flatMap((f) => [f.yol, f.yol + ".th.jpg"])];
  const [kisiR, bayiR, firmaR, imzaR] = await Promise.all([
    kisiIds.length ? sb.from("kisi").select("id,ad").in("id", kisiIds) : Promise.resolve({ data: [] as { id: number; ad: string }[] }),
    sb.from("bayi").select("id,ad,il,ilce,adres,yetkili,telefon,musteri_id").eq("id", x.bayi_id).maybeSingle(),
    S.fatura_musteri_id ? sb.from("musteri").select("id,ad,vergi_dairesi,vergi_no,fatura_adresi").eq("id", S.fatura_musteri_id).maybeSingle() : Promise.resolve({ data: null }),
    yollar.length ? sb.storage.from(KOVA).createSignedUrls(yollar, 3600) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
  ]);
  const kisi = new Map((kisiR.data ?? []).map((k) => [k.id, baslik(k.ad)]));
  const bayi = bayiR.data as { id: number; ad: string; il: string | null; ilce: string | null; adres: string | null; yetkili: string | null; telefon: string | null } | null;
  const firma = firmaR.data as { ad: string; vergi_dairesi: string | null; vergi_no: string | null; fatura_adresi: string | null } | null;
  const imza = new Map<string, string>((imzaR.data ?? []).filter((z) => z.path && z.signedUrl).map((z) => [z.path as string, z.signedUrl as string]));
  // Toplu indirme: belgeler ve fotoğraflar (küçük önizlemeler hariç) tek ZIP'e girer.
  const indirilecek = [...belgeler, ...fotolar].filter((d) => imza.get(d.yol)).map((d) => ({ ad: dosyaAdi(d.yol), url: imza.get(d.yol)! }));

  const bugun = bugunTr();
  const a = aciliyet(x, bugun), g = kalanGun(x.termin, bugun);
  // Montajlı iş çizimci atanmadan üretime aktarılamaz; bu son anda değil, baştan söylenir.
  const en = engel(x, bugun) ?? (x.durum === "taslak" && x.teslim === "montajli" && !S.cizimci_id ? "Çizimci atanmadı; üretime aktarmadan önce atanmalı" : null);
  const sure = a === "kapanis" ? "Kapandı" : g === null ? "Termin Girilmedi" : g < 0 ? `${-g} Gün Gecikti` : g === 0 ? "Termin Bugün" : `${g} Gün Kaldı`;
  const sira = ADIM_SIRA[x.asama] ?? -1;
  const vergiGorur = ben?.rol === "satis" || ben?.rol === "yonetici";
  const acik = x.durum === "taslak" || x.durum === "onayli";
  // Ek Kalem penceresi için fiyat listeleri; yalnız kalem eklenebilen siparişte okunur.
  const urunler: Urun[] = acik || x.durum === "kapandi" ? (await hepsi<{ id: number; kod: string; ad: string; katalog: string | null; birim: string | null; tur: string | null }>((q) => q.from("urun").select("id,kod,ad,katalog,birim,tur").eq("aktif", true).order("id"), sb))
    .map((u) => ({ id: u.id, kod: u.kod, ad: u.ad, katalog: u.katalog ?? "Diğer", birim: u.birim ?? "adet", tur: u.tur ?? "" })) : [];
  const montajli = x.teslim === "montajli";
  const sd = survey?.durum ?? (x.asama === "survey" ? "bekliyor" : null);
  const bugunSaat = `${bugun}T09:00`;

  const adimlar: [string, string][] = [
    ["Survey", sd === "yapildi" ? tarih(survey?.tarih) ?? "yapıldı" : sd === "atlandi" ? "atlandı" : x.survey_gerekli === false ? "gerekmiyor" : sd === "planlandi" ? `planlandı · ${tarih(survey?.tarih) ?? ""}` : "bekleniyor"],
    ["Müşteri Onayı", x.onay_kayitli ? (x.onay_at ? tarih(x.onay_at)! : "kaydedildi") : x.survey_gerekli === false ? "gerekmiyor" : x.onay_at ? tarih(x.onay_at)! : "bekleniyor"],
    ["Üretim", x.parca_toplam ? `${x.parca_hazir ?? 0} / ${x.parca_toplam} hazır` : "bekleniyor"],
    ["Sevk", x.sevk_sayisi ? `${x.sevk_sayisi} çıkış` : "bekleniyor"],
    montajli ? ["Montaj", x.montaj_ekip ? baslik(x.montaj_ekip) : x.montaj_randevu ? tarih(x.montaj_randevu)! : "ekip atanmadı"] : ["Kargo", x.kargo_no ?? "girilmedi"],
    ["Hakediş", HAKEDIS_AD[x.hakedis_durum ?? ""]?.toLocaleLowerCase("tr") ?? "bekleniyor"],
  ];

  const planAlan: Alan[] = [{ k: "tarih", etiket: "Tarih ve Saat", tip: "datetime-local", zorunlu: true, ilk: bugunSaat }, { k: "ekip", etiket: "Ekip", tip: "select", secenek: [["", "Ekip seçilmedi"], ...(ekipler.data ?? []).map((e) => [String(e.id), baslik(e.ad)] as [string, string])] }];
  // Aşamaya göre tek birincil işlem; ikincil olanlar yanında durur.
  const islemler = (
    <>
      {x.asama === "uretim" && (ben?.rol === "yonetici" || ben?.rol === "uretim_mudur") ? ["md:hidden", "max-md:hidden"].map((g, i) => (
        <Link key={g} href={`/uretim?ac=${id}#${i ? "s" : "t-"}${id}`} className={cn("dugme inline-flex items-center justify-center gap-2 rounded-md bg-navy px-3.5 text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 max-sm:order-first max-sm:w-full", g)}><FastForward className="size-4" aria-hidden />Üretimi İlerlet</Link>)) : null}
      {x.asama === "survey" && sd !== "planlandi" ? (
        <>
          <Islem gorunum="birincil" baslik="Survey Planla" aciklama={`${x.no} için keşif günü ve ekibi seç.`} alanlar={planAlan} onay="Planla" islem={surveyPlanla.bind(null, id)}><CalendarClock aria-hidden /> Survey Planla</Islem>
          <Islem baslik="Survey Atla" aciklama="Survey yapılmayacak. Sebep sipariş geçmişine yazılır." alanlar={[{ k: "sebep", etiket: "Sebep", tip: "textarea", zorunlu: true, ipucu: "ör. Ölçüler elimizde, aynı istasyonda daha önce çalıştık" }]} onay="Atla" islem={surveyAtla.bind(null, id)}>Atla</Islem>
        </>
      ) : null}
      {x.asama === "survey" && sd === "planlandi" ? (
        <>
          <Islem gorunum="birincil" baslik="Survey Sonucu" aciklama="Ölçüleri gir. Fotoğraf yüklediysen ölçüleri boş bırakabilirsin." alanlar={[{ k: "olcu", etiket: "Ölçüler", tip: "olcu" }]} onay="Surveyi Tamamla" islem={surveyTamamla.bind(null, id)}><Check aria-hidden /> Survey Sonucunu Gir</Islem>
          <Islem baslik="Survey Tarihini Değiştir" alanlar={planAlan} onay="Kaydet" islem={surveyPlanla.bind(null, id)}>Tarihi Değiştir</Islem>
          <Islem baslik="Survey Atla" aciklama="Survey yapılmayacak. Sebep sipariş geçmişine yazılır." alanlar={[{ k: "sebep", etiket: "Sebep", tip: "textarea", zorunlu: true }]} onay="Atla" islem={surveyAtla.bind(null, id)}>Atla</Islem>
        </>
      ) : null}
      {x.asama === "onay" && !x.onay_kayitli && x.survey_gerekli !== false ? (
        <Islem gorunum="birincil" baslik="Müşteri Onayı" aciklama="Onayı müşteri verir, sen kayda işlersin. Belgeyi Dosyalar bölümünden ekle." alanlar={[{ k: "kim", etiket: "Onaylayan Kişi", zorunlu: true }, { k: "tarih", etiket: "Onay Tarihi", tip: "date", ilk: bugun }, { k: "aciklama", etiket: "Açıklama", tip: "textarea" }]} islem={musteriOnayKaydet.bind(null, id)}><Check aria-hidden /> Müşteri Onayını Kaydet</Islem>
      ) : null}
      {x.asama === "onay" && (x.onay_kayitli || x.survey_gerekli === false) ? (
        <Islem gorunum="birincil" baslik="Siparişi Onayla" aciklama={`${x.no} üretime geçecek: parçalar ve rota adımları oluşur, termin bugünden başlar. Bu işlem geri alınamaz.`} onay="Onayla ve Üretime Aktar" islem={siparisOnayla.bind(null, id)}><Send aria-hidden /> Onayla ve Üretime Aktar</Islem>
      ) : null}
      {acik && x.durum === "taslak" && montajli && !S.cizimci_id ? (
        <Islem baslik="Çizimci Ata" aciklama="Montajlı iş çizimci atanmadan üretime aktarılamaz." alanlar={[{ k: "cizimci", etiket: "Çizimci", tip: "select", zorunlu: true, secenek: [["", "Çizimci seç"], ...(cizimciler.data ?? []).map((c) => [String(c.id), baslik(c.ad)] as [string, string])] }]} onay="Ata" islem={cizimciAta.bind(null, id)}><UserRoundPen aria-hidden /> Çizimci Ata</Islem>
      ) : null}
      {x.durum === "onayli" && montajli && (x.asama === "sevk" || x.asama === "montaj") && (ben?.rol === "yonetici" || ben?.rol === "montaj") ? <MontajBitti sid={id} no={x.no} ad={baslik(x.bayi)} sevk={x.asama === "sevk"} /> : null}
      <Link href={`/siparis/${id}/form`} className="dugme inline-flex items-center gap-1.5 rounded-[9px] border border-border bg-card px-3.5 text-foreground hover:bg-tile"><FileText className="size-4" aria-hidden />Formlar</Link>
      {acik && vergiGorur && montajli ? (
        <Islem baslik="Saha Formu Muafiyeti" aciklama="Küçük işte saha güvenlik formu gerekmez. Sebebi yaz; İK bunu Saha Dosyaları listesinde görür. Muafiyeti kaldırmak için sebebi boş bırak." alanlar={[{ k: "neden", etiket: "Sebep", tip: "textarea", ilk: S.saha_muaf_neden ?? "", ipucu: "ör. Tek tabela değişimi, yüksekte çalışma yok" }]} onay="Kaydet" islem={sahaMuaf.bind(null, id)}>{S.saha_muaf_neden ? "Saha Formu: Muaf" : "Saha Formu Gerekmez"}</Islem>
      ) : null}
      {acik && vergiGorur ? (
        <Islem baslik="Termini Değiştir" aciklama={`${x.no} için müşteri termini. Neden sipariş geçmişine yazılır${x.durum === "onayli" ? ", üretim müdürüne bildirim gider" : ""}.`} alanlar={[{ k: "termin", etiket: "Yeni Termin", tip: "date", zorunlu: true, ilk: x.termin?.slice(0, 10) ?? bugun }, { k: "neden", etiket: "Neden", tip: "textarea", zorunlu: true, ipucu: "ör. Müşteri açılışı erteledi" }]} onay="Termini Kaydet" islem={terminDegistir.bind(null, id)}>Termini Değiştir</Islem>
      ) : null}
      {acik && vergiGorur ? (
        <Islem gorunum="tehlike" baslik="Siparişi İptal Et" aciklama={x.durum === "onayli" ? `${x.no} iptal edilir: bütün parçaları üretim kuyruğundan ve depodan düşer, başlanmış ya da bitmiş parçalar stoğa alınmaz. Üretim müdürüne bildirim gider. Sevki ya da gönderilmiş hakedişi olan iş iptal edilemez. Bu işlem geri alınamaz.` : `${x.no} iptal edilir, listelerden düşer; kaydı ve nedeni saklanır. Bu işlem geri alınamaz.`} alanlar={[{ k: "neden", etiket: "İptal Nedeni", tip: "textarea", zorunlu: true, ipucu: "ör. Müşteri vazgeçti" }]} onay="İptal Et" islem={siparisIptal.bind(null, id)}>İptal Et</Islem>
      ) : null}
      {x.asama === "kargo" ? (
        <Islem gorunum="birincil" baslik="Kargo Girişi" aciklama="Kayıttan sonra sipariş kapanır ve hakedişe düşer." alanlar={[{ k: "firma", etiket: "Kargo Firması", tip: "select", zorunlu: true, secenek: KARGO }, { k: "no", etiket: "Kargo / Takip No", zorunlu: true }, { k: "fatura", etiket: "Fatura No" }]} onay="Kargoyu Kapat" islem={kargoKapat.bind(null, id)}><PackageCheck aria-hidden /> Kargoyu Kapat</Islem>
      ) : null}
      {x.asama === "hakedis" || (x.asama === "tamam" && x.hakedis_durum === "gonderildi") ? (
        <Link href={`/hakedis/${id}`} className={cn("dugme inline-flex shrink-0 items-center justify-center gap-2 px-3.5 outline-none focus-visible:ring-2 focus-visible:ring-navy [&_svg]:size-4", x.hakedis_durum === "gonderildi" ? "bg-card ring-1 ring-border ring-inset hover:bg-tile" : "bg-primary text-primary-foreground")}><Pencil aria-hidden /> Hakediş Kalemleri</Link>
      ) : null}
      {x.asama === "hakedis" ? (
        <Islem gorunum="ikincil" baslik="Hakediş Gönderildi" aciklama={`${x.no} hakedişi gönderildi olarak işaretlenecek ve iş kapanacak.`} alanlar={[{ k: "fatura", etiket: "Fatura No" }]} onay="İşaretle" islem={hakedisIlerle.bind(null, id, "gonderildi")}><Send aria-hidden /> Hakedişi Gönderildi İşaretle</Islem>
      ) : null}
    </>
  );

  return (
    <>
      <Link href="/satis" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden /> Açık Siparişler</Link>
      {yeni ? (
        <p role="status" className="mt-3 rounded-2xl bg-done-soft px-4 py-3 text-sm text-done">
          <b className="font-semibold">{x.no}</b> taslak olarak kaydedildi.{uyari ? ` Not: ${uyari}.` : ""} Sıradaki adım üstteki siyah düğmede.
        </p>
      ) : null}

      <div className="mt-3 overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
        <div className="flex flex-wrap items-center justify-between gap-4 border-t-[3px] px-5 py-4" style={{ borderTopColor: katHex(x.kategori) }}>
          <div className="min-w-0">
            <p className="t-etiket">{[x.kategori, TESLIM_AD[x.teslim ?? ""], baslik(x.musteri)].filter(Boolean).join(" · ")}</p>
            <h1 className="sayi">{x.no}</h1>
            <p>{[baslik(x.bayi), x.il ? baslik(x.il) : null].filter(Boolean).join(", ")}</p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>button]:flex-1"><Link href={`/mesaj?s=${x.siparis_id}`} className="dugme flex items-center gap-2 rounded-md border border-border bg-card px-3.5 hover:bg-tile"><MessageSquare className="size-4" aria-hidden />Mesajlar</Link>{islemler}</div>
        </div>
        <dl className="grid grid-cols-2 divide-x divide-y border-t md:grid-cols-5 md:divide-y-0">
          {[
            ["Şu An", ASAMA_AD[x.asama] ?? x.asama],
            ["Sıradaki İşlem", siradaki(x)],
            ["Sorumlu", kisi.get(S.sorumlu_id ?? 0) ?? null],
            ["Termin", x.termin ? tarih(x.termin, true) : null],
          ].map(([ad, v]) => (
            <div key={ad} className="px-5 py-3.5">
              <dt className="t-etiket">{ad}</dt>
              <dd className="mt-1 text-sm font-semibold">{v ?? <span className="font-normal text-muted-foreground">{ad === "Sorumlu" ? "atanmadı" : "girilmedi"}</span>}
                {ad === "Termin" && x.termin && a !== "gecikti" ? <span className={cn("rozet ml-2 align-middle", HAP[a])}>{sure}</span> : null}
              </dd>
            </div>
          ))}
          <div className="px-5 py-3.5 max-md:col-span-2">
            <dt className="t-etiket">Engel</dt>
            <dd className={cn("mt-1 text-sm font-semibold", a === "gecikti" ? "text-late" : !en && "text-done")}>{en ?? "Yok"}</dd>
          </div>
        </dl>
      </div>

      {/* Aşama hattı (Atölye Beyazı · C): noktaları ince çizgi bağlar; biten yeşil, şu anki antrasit halka, kalanlar gri. */}
      <ol aria-label="Sipariş aşamaları" className="mt-4 grid grid-cols-3 gap-y-4 rounded-2xl bg-card px-4 py-4 shadow-kabarik-kucuk md:grid-cols-6">
        {adimlar.map(([ad, alt], i) => (
          <li key={ad} aria-current={i === sira ? "step" : undefined} className="relative min-w-0 px-2">
            <span aria-hidden className="relative flex h-4 items-center">
              {i ? <i className={cn("absolute top-1/2 h-[1.5px] -translate-y-1/2 max-md:hidden", i <= sira ? "bg-done" : "bg-cubuk")} style={{ left: "calc(-50% + 12px)", right: "calc(50% + 12px)" }} /> : null}
              <i className={cn("relative mx-auto grid size-4 place-items-center rounded-full", i < sira ? "bg-done text-white" : i === sira ? "bg-card ring-[3px] ring-inset ring-navy" : "bg-cubuk")}>{i < sira ? <Check className="size-2.5" aria-hidden /> : null}</i>
            </span>
            <span className={cn("mt-2 block text-center text-sm font-semibold", i > sira && "text-muted-foreground")}>{ad}</span>
            <span className="block truncate text-center t-kucuk" title={alt}>{i < sira && alt === "bekleniyor" ? "kayıt yok" : alt}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
          <Kart baslik="Kalemler" yan={<>
            <span>{kalemler.length} kalem</span>
            {acik || x.durum === "kapandi" ? <EkKalem siparis={id} onayli={x.durum !== "taslak"} kapali={x.durum === "kapandi"} hakedisGitti={x.hakedis_durum === "gonderildi" || x.hakedis_durum === "odendi"} katalog={x.kategori} urunler={urunler} ekli={urunler.filter((u) => kalemler.some((k) => k.kod === u.kod)).map((u) => u.id)} /> : null}
          </>}>
            {kalemler.length ? <div aria-hidden className="grid h-8 items-center gap-x-4 border-t bg-tile px-5 t-etiket max-md:hidden md:grid-cols-[136px_minmax(0,1fr)_104px_132px_128px]"><span>Kod</span><span>Ürün</span><span className="text-right">Miktar</span><span>Hazır</span><span className="text-right">Durum</span></div> : null}
            <ul className="divide-y border-t">
              {kalemler.map((z) => {
                const adetAzaltir = x.durum === "onayli" && (ben?.rol === "yonetici" || ben?.rol === "satis");
                const [etiket, renk] = kalemDurum(z), top = z.parca_toplam ?? 0, biten = z.hazir + z.sevk + z.teslim;
                return (
                  <li key={z.kalem_id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-5 py-3 text-sm md:grid-cols-[136px_minmax(0,1fr)_104px_132px_128px]">
                    <span className="sayi [overflow-wrap:anywhere] max-md:order-1">{z.kod}</span>
                    <span className="min-w-0 max-md:order-3 max-md:col-span-2"><b>{baslik(z.ad)}</b>{z.su_an_bolum ? <span className="block t-yan">Şu an: {baslik(z.su_an_bolum)}</span> : null}</span>
                    <span className="flex items-center gap-1 max-md:order-4 md:justify-end">{z.miktar} {baslik(z.birim)}
                      {adetAzaltir && z.miktar > 1 && z.sevk + z.teslim < top ? <Islem gorunum="ikon" className="size-7 ring-0 print:hidden" baslik="Adedi Azalt" aciklama={`${z.kod} şu an ${z.miktar} ${baslik(z.birim)}. Fazla parçalar üretim kuyruğundan düşer; başlanmış olanlar stoğa alınmaz, üretim müdürüne bildirilir.`} onay="Azalt" islem={adetAzalt.bind(null, z.kalem_id)}
                        alanlar={[{ k: "yeni", etiket: "Yeni Adet", zorunlu: true, ipucu: `${z.miktar} değerinden küçük` }, { k: "neden", etiket: "Neden", zorunlu: true, ipucu: "ör. Bayi iki totemden vazgeçti" }]}><Minus aria-label={`${z.kod} adedini azalt`} /></Islem> : null}</span>
                    <span className="max-md:order-5 max-md:justify-self-end">
                      {z.tur !== "hizmet" && top > 0 ? (
                        <span className="flex items-center gap-2"><span className="h-1.5 w-16 overflow-hidden rounded-full bg-cubuk" role="img" aria-label={`${biten} / ${top} parça hazır`}><span className="block h-full bg-done" style={{ width: `${Math.min(100, (100 * biten) / top)}%` }} /></span>{biten}/{top}</span>
                      ) : null}
                    </span>
                    <span className={cn("rozet justify-self-end max-md:order-2", renk)}>{etiket}</span>
                  </li>
                );
              })}
              {!kalemler.length ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">Bu siparişte kalem yok. Ek Kalem ile ürün ekle.</li> : null}
            </ul>
          </Kart>

          <Kart id="dosyalar" baslik="Dosyalar" yan={<span className="flex flex-wrap justify-end gap-2"><TopluIndir ad={`${x.no} Dosyalar`} dosyalar={indirilecek} /><Yukle sid={id} kabul="image/*,.pdf,.dwg,.dxf,.ai,.cdr,.xlsx,.xls,.docx,.zip"><Upload aria-hidden /> Dosya Yükle</Yukle></span>}>
            <ul className="divide-y border-t">
              {belgeler.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{dosyaAdi(d.yol)}</span><span className="t-yan">{DOSYA_TIP[d.tip] ?? baslik(d.tip)}{d.surum ? ` · v${d.surum}` : ""}{d.at ? ` · ${tarih(d.at)}` : ""}</span></span>
                  {imza.get(d.yol) ? <a href={imza.get(d.yol)} target="_blank" rel="noopener noreferrer" className="dugme inline-flex items-center rounded-md px-3 text-foreground bg-card ring-1 ring-border ring-inset hover:bg-tile">Aç</a> : <span className="t-yan">açılamıyor</span>}
                </li>
              ))}
              {!belgeler.length ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">Henüz dosya yok. Çizimi ya da müşteri onay belgesini buradan yükle.</li> : null}
            </ul>
          </Kart>

          {x.teslim === "montajli" && (ziyaretler.length || (x.durum === "onayli" && ["sevk", "montaj"].includes(x.asama))) ? (
            <Kart id="ziyaret" baslik="Montaj Ziyaretleri" yan={x.durum !== "onayli" ? (ziyaretler.length ? <Link href={`/siparis/${id}/ozet`} className="dugme inline-flex items-center gap-2 rounded-md px-3.5 text-foreground bg-card ring-1 ring-border ring-inset hover:bg-tile">İş Özeti</Link> : null) : <span className="flex gap-2">{ziyaretler.length ? <Link href={`/siparis/${id}/ozet`} className="dugme inline-flex items-center gap-2 rounded-md px-3.5 text-foreground bg-card ring-1 ring-border ring-inset hover:bg-tile">İş Özeti</Link> : null}<Link href={`/montaj/ziyaret/${id}`} className="dugme inline-flex items-center gap-2 rounded-md bg-navy px-3.5 text-white hover:opacity-90"><Plus className="size-4" aria-hidden />Ziyaret Yaz</Link></span>}>
              <div className="px-5 pb-4">
                {ziyaretler.length ? (
                  <>
                    <p className="mb-2 text-sm"><span className="sayi font-semibold">{mTop.takilan} / {mTop.miktar}</span> takıldı{mTop.hasarli ? <span className="text-late"> · {mTop.hasarli} hasarlı</span> : null}{mTop.gelmeyen ? <span className="text-warn"> · {mTop.gelmeyen} gelmedi</span> : null}
                      {mTop.takilan >= mTop.miktar && x.durum === "onayli" ? <span className="ml-2 font-medium text-done">Bütün kalemler takıldı; iş kapatılabilir.</span> : null}</p>
                    <ul className="divide-y divide-border rounded-xl border border-border">
                      {ziyaretler.map((z) => { const t = z.montaj_ziyaret_kalem.reduce((a, k) => ({ t: a.t + +k.takilan, h: a.h + +k.hasarli, g: a.g + +k.gelmeyen }), { t: 0, h: 0, g: 0 }); return (
                        <li key={z.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
                          <span className="sayi font-medium">{tarih(z.gun, true)}</span>
                          <span className="text-muted-foreground">{baslik(z.ekip?.ad ?? z.kisi?.ad ?? "")}</span>
                          <span><span className="sayi font-semibold text-done">{t.t}</span> takıldı{t.h ? <> · <span className="sayi font-semibold text-late">{t.h}</span> hasarlı</> : null}{t.g ? <> · <span className="sayi font-semibold text-warn">{t.g}</span> gelmedi</> : null}</span>
                          {z.bos_sebep ? <span className="rozet bg-warn-soft text-warn">İş yapılamadı · {z.bos_sebep}</span> : null}
                          {z.notu ? <span className="basis-full text-muted-foreground">{z.notu}</span> : null}
                        </li>); })}
                    </ul>
                  </>
                ) : <p className="text-sm text-muted-foreground">Henüz ziyaret yazılmadı. Ekip sahada kalem kalem ne taktığını buradan yazar; hepsi takılınca iş kapanır.</p>}
              </div>
            </Kart>
          ) : null}
          <Kart id="foto" baslik="Fotoğraflar" yan={<>
            <PdfYap ad={`${x.no} Fotoğraflar`} resimler={fotolar.filter((f) => imza.get(f.yol)).map((f) => ({ ad: dosyaAdi(f.yol), url: imza.get(f.yol)! }))} />
            {survey && (x.asama === "survey" || x.asama === "onay") ? <Yukle sid={id} tip="survey_foto" kabul="image/*"><ImagePlus aria-hidden /> Survey Fotoğrafı</Yukle> : null}
            {x.teslim === "montajli" && ["sevk", "montaj", "hakedis"].includes(x.asama) ? <Yukle sid={id} tip="montaj_foto" kabul="image/*"><ImagePlus aria-hidden /> Montaj Fotoğrafı</Yukle> : null}
            {!survey && !["sevk", "montaj", "hakedis"].includes(x.asama) ? <span className="text-xs">Survey ya da montaj aşamasında yüklenir</span> : null}
          </>}>
            {fotolar.length ? (
              <ul className="grid grid-cols-3 gap-2 border-t p-4 sm:grid-cols-4 md:grid-cols-6">
                {fotolar.map((f) => (
                  <li key={f.yol}>
                    <a href={imza.get(f.yol)} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl bg-yuz shadow-gomuk" title={`${f.grup} · ${dosyaAdi(f.yol)}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- imzalı, kısa ömürlü depo adresi */}
                      <img src={imza.get(f.yol + ".th.jpg") ?? imza.get(f.yol)} alt={`${f.grup} fotoğrafı: ${dosyaAdi(f.yol)}`} loading="lazy" className="aspect-square w-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : <p className="border-t px-5 py-8 text-center text-sm text-muted-foreground">Henüz fotoğraf yok. Hepsi tek yerden yüklenir, kategori seçilmez.</p>}
          </Kart>

          <Kart baslik="Çizim Değişiklikleri" yan={<>
            <span>{farklar.filter((f) => f.durum === "bekliyor").length ? `${farklar.filter((f) => f.durum === "bekliyor").length} karar bekliyor` : `${farklar.length} kayıt`}</span>
            {x.durum === "onayli" && kalemler.length ? <Islem gorunum="hayalet" baslik="Çizim Değişikliği (Fark Kartı)" aciklama="Seçtiğin kalemin açık üretim adımları durur ve üretim müdürünün kararını bekler."
              alanlar={[{ k: "kalem", etiket: "Kalem", tip: "select", zorunlu: true, secenek: kalemler.filter((k) => k.tur !== "hizmet").map((k) => [String(k.kalem_id), `${k.kod ?? ""} · ${baslik(k.ad).slice(0, 50)}`] as [string, string]) }, { k: "aciklama", etiket: "Ne Değişti", tip: "textarea", zorunlu: true, ipucu: "ör. Ölçü 20 cm uzadı, yeni çizim v2" }]}
              onay="Kartı Aç" islem={farkAc.bind(null, id)}><Plus aria-hidden /> Fark Kartı Aç</Islem> : null}
          </>}>
            <ul className="grid grid-cols-1 gap-3 border-t p-4 empty:hidden">
              {farklar.map((f) => {
                const bek = f.durum === "bekliyor", onayli = f.durum === "onay";
                const once = belgeler.find((d) => d.tip === "cizim" && d.surum === f.eski_surum), sonra = belgeler.find((d) => d.tip === "cizim" && d.surum === f.eski_surum + 1);
                return (
                  <li key={f.id} className={cn("overflow-hidden rounded-2xl bg-card", bek && "ring-2 ring-primary/40")}>
                    <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
                      <p className="min-w-0 text-sm"><b className="sayi font-semibold text-primary">{f.kalem?.urun?.kod}</b> <span className="font-medium">{baslik(f.kalem?.urun?.ad ?? "")}</span>
                        <span className="block t-yan">{[kisi.get(f.acan_id ?? 0) ? `${kisi.get(f.acan_id ?? 0)} açtı` : null, tarih(f.acildi_at), f.karar_at ? `karar ${tarih(f.karar_at)}${kisi.get(f.karar_veren ?? 0) ? ` · ${kisi.get(f.karar_veren ?? 0)}` : ""}` : null].filter(Boolean).join(" · ")}</span></p>
                      <Etiket ton={bek ? "turuncu" : onayli ? "yesil" : "kirmizi"}>{bek ? "Karar Bekliyor" : onayli ? "Onaylandı" : "Reddedildi"}</Etiket>
                    </div>
                    <p className="px-4 pb-3 text-sm"><span className="block t-yan">Ne Değişti</span>{f.aciklama}</p>
                    <div className="grid grid-cols-2 gap-2 px-4 pb-3">
                      {[["Önce", f.eski_surum, once], ["Sonra", f.eski_surum + 1, sonra] as const].map(([ad, v, d]) => (
                        d && imza.get((d as Dosya).yol) ? (
                          <a key={ad as string} href={imza.get((d as Dosya).yol)} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-yuz shadow-gomuk px-3 py-2.5 text-sm hover:bg-accent">
                            <span className="block t-yan">{ad as string} · v{v as number}</span><span className="block truncate font-medium">{dosyaAdi((d as Dosya).yol)}</span>
                          </a>
                        ) : (
                          <p key={ad as string} className="rounded-xl bg-yuz shadow-gomuk px-3 py-2.5 text-sm text-muted-foreground"><span className="block text-xs">{ad as string} · v{v as number}</span>{ad === "Önce" ? "çizim dosyası yok" : "yeni çizim yüklenmedi"}</p>
                        )
                      ))}
                    </div>
                    {bek ? (
                      <div className="flex flex-wrap items-center gap-2 border-t bg-warn-soft px-4 py-3">
                        <p className="min-w-0 flex-1 basis-full text-xs text-foreground/80 sm:basis-0">Onaylanırsa çizim v{f.eski_surum + 1} geçerli olur ve durdurulan adımlar sıraya girer. Reddedilirse çizim değişmez.</p>
                        <Islem gorunum="tehlike" baslik="Değişikliği Reddet" aciklama="Çizim sürümü değişmez, bekleyen adımlar yeniden sıraya girer." onay="Reddet" islem={farkKarar.bind(null, f.id, false)}>Reddet</Islem>
                        <Islem gorunum="yesil" baslik="Değişikliği Onayla" aciklama="Çizim sürümü bir artar ve bekleyen adımlar yeniden sıraya girer." onay="Onayla" islem={farkKarar.bind(null, f.id, true)}><Check aria-hidden /> Onayla</Islem>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {!farklar.length ? <p className="border-t px-5 py-8 text-center text-sm text-muted-foreground">Çizim değişikliği yok. Müşteri ya da saha değişiklik isterse buradan Fark Kartı açılır.</p> : null}
          </Kart>

          <Kart baslik="Etkinlik Günlüğü" yan={<span>{olaylar.length ? `son ${olaylar.length} kayıt` : "kayıt yok"}</span>}>
            <ul className="divide-y border-t">
              {olaylar.map((o, i) => (
                <li key={i} className="flex gap-3 px-5 py-2.5 text-sm">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                  <span><span className="block font-medium">{OLAY[o.tip] ?? baslik(o.tip.replace(/_/g, " "))}</span><span className="t-yan">{[kisi.get(o.kisi_id ?? 0), new Date(o.at).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" })].filter(Boolean).join(" · ")}</span></span>
                </li>
              ))}
              {!olaylar.length ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">Bu sipariş için henüz hareket kaydı yok.</li> : null}
            </ul>
          </Kart>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <Kart baslik="Teslim Adresi" yan={bayi ? <Islem gorunum="hayalet" baslik="Yetkili Bilgisi" aciklama="İstasyon yetkilisi ve telefonu." alanlar={[{ k: "yetkili", etiket: "Yetkili", ilk: bayi.yetkili ?? "" }, { k: "telefon", etiket: "Telefon", tip: "tel", ilk: bayi.telefon ?? "" }]} islem={yetkiliGuncelle.bind(null, bayi.id)}><Pencil aria-hidden /> Düzenle</Islem> : null}>
            <dl>
              <Satir ad="İstasyon">{baslik(bayi?.ad ?? x.bayi)}</Satir>
              <Satir ad="İl / İlçe">{[baslik(bayi?.il ?? x.il), baslik(bayi?.ilce ?? null)].filter(Boolean).join(" / ")}</Satir>
              <Satir ad="Açık Adres">{bayi?.adres}</Satir>
              <Satir ad="Yetkili">{baslik(bayi?.yetkili ?? x.yetkili)}</Satir>
              <Satir ad="Telefon">{(bayi?.telefon ?? x.telefon) ? <a href={`tel:${(bayi?.telefon ?? x.telefon)!.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 text-primary hover:underline"><Phone className="size-3.5" aria-hidden />{bayi?.telefon ?? x.telefon}</a> : null}</Satir>
            </dl>
          </Kart>

          <Kart baslik="Fatura Firması">
            <dl>
              <Satir ad="Firma">{baslik(firma?.ad ?? null)}</Satir>
              {vergiGorur ? (<><Satir ad="Vergi Dairesi">{firma?.vergi_dairesi}</Satir><Satir ad="Vergi No">{firma?.vergi_no}</Satir><Satir ad="Fatura Adresi">{firma?.fatura_adresi}</Satir></>) : <p className="border-t px-5 py-2.5 t-yan">Vergi bilgisi yalnız Satış ve Yönetici rolünde görünür.</p>}
            </dl>
          </Kart>

          <Kart baslik="Survey" yan={sd ? <span>{SURVEY_AD[sd] ?? sd}</span> : null}>
            <dl>
              {x.survey_gerekli === false && !survey ? <p className="border-t px-5 py-2.5 text-sm text-muted-foreground">Bu iş için survey gerekmiyor.</p> : <Satir ad="Tarih" bos="planlanmadı">{tarih(survey?.tarih, true)}</Satir>}
              {sd === "atlandi" ? <Satir ad="Atlama Sebebi">{survey?.atlama_sebebi}</Satir> : null}
              {(survey?.survey_olcu ?? []).map((o, i) => <Satir key={i} ad={o.alan ?? "Alan"}>{`${o.genislik_cm ?? "—"} × ${o.yukseklik_cm ?? "—"} cm`}</Satir>)}
              {survey && !survey.survey_olcu.length && sd !== "atlandi" ? <Satir ad="Ölçüler" bos="girilmedi" /> : null}
            </dl>
          </Kart>

          <Kart baslik="Kayıt Bilgisi">
            <dl>
              <Satir ad="Sipariş Tarihi">{tarih(S.siparis_tarihi ?? S.olusturma, true)}</Satir>
              <Satir ad="Müşteri Onayı" bos={x.survey_gerekli === false ? "gerekmiyor" : "bekleniyor"}>{onay ? `${baslik(onay.onaylayan)}${onay.onay_tarihi ? ` · ${tarih(onay.onay_tarihi)}` : ""}` : null}</Satir>
              <Satir ad="Çizimci" bos={montajli ? "atanmadı" : "gerekmiyor"}>{kisi.get(S.cizimci_id ?? 0)}</Satir>
              {montajli ? (<><Satir ad="Montaj Ekibi" bos="atanmadı">{baslik(x.montaj_ekip)}</Satir><Satir ad="Montaj Randevusu" bos="verilmedi">{tarih(x.montaj_randevu, true)}</Satir><Satir ad="Saha Dosyası"><Link href={`/saha/${id}`} className="underline underline-offset-4">Aç</Link></Satir></>) : (<><Satir ad="Kargo Firması">{kargo?.firma}</Satir><Satir ad="Kargo No">{kargo?.kargo_no ?? x.kargo_no}</Satir></>)}
              <Satir ad="Hakediş" bos="bekleniyor">{hk ? `${HAKEDIS_AD[hk.durum] ?? hk.durum}${hk.fatura_no ? ` · Fatura ${hk.fatura_no}` : ""}` : null}</Satir>
              <Satir ad="Hakediş Tutarı" bos="fiyat girilmedi">{hk?.tutar != null ? `${Number(hk.tutar).toLocaleString("tr-TR")} ₺` : null}</Satir>
            </dl>
          </Kart>
        </div>
      </div>
    </>
  );
}

export default function SiparisDetay({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Arama }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}>
      <Detay params={params} sp={searchParams} />
    </Suspense>
  );
}

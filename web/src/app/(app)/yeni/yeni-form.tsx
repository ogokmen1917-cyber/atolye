"use client";
import { useActionState, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, FileSpreadsheet, PencilLine, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { IstasyonAra } from "./istasyon-ara";
import { istasyonEkle, kaydet, markaEkle, urunHizliEkle, type KayitDurum } from "./actions";
import { excelOku } from "@/lib/hakedis-excel";
import { MIKTAR } from "@/lib/para";

export type Musteri = { id: number; ad: string; ust: number | null; vd?: string; vn?: string; fa?: string };
export type Istasyon = { id: number; ad: string; musteri: number; uhk?: string; il?: string; ilce?: string; adres?: string; yetkili?: string; telefon?: string };
import { UrunSec, type Urun } from "@/components/urun-sec";
export type { Urun };


const TESLIM = [
  { k: "Montajlı", s: "Survey, Çizim, Üretim, Sevk, Montaj" },
  { k: "Kargo", s: "Üretim, Sevk, Kargo Kapanışı" },
  { k: "Fabrika Teslim", s: "Üretim, Müşteri Teslim Alır" },
];
const SECIM = "!h-11 w-full bg-card text-base md:text-sm";
const YERLI = "h-11 w-full border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm";
const BIRIM_AD: Record<string, string> = { adet: "Adet", takim: "Takım", m2: "m²", mtul: "Metretül", km: "Km", is: "İş" };

function Bolum({ baslik, aciklama, children }: { baslik: string; aciklama: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-10 gap-y-4 border-t px-4 py-6 first:border-t-0 md:px-7 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-base font-semibold">{baslik}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{aciklama}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Alan({ id, etiket, hata, not, className, ...p }: { id: string; etiket: string; hata?: string; not?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>{etiket}</Label>
      <Input id={id} aria-invalid={!!hata} aria-describedby={hata ? id + "-h" : undefined} className="h-11 bg-card text-base md:text-sm" {...p} />
      {hata ? <p id={id + "-h"} className="text-xs text-late">{hata}</p> : not ? <p id={id + "-n"} aria-live="polite" className="sayi text-xs text-muted-foreground">{not}</p> : null}
    </div>
  );
}

export function YeniForm({ temsilci, musteriler, istasyonlar, urunler: listeUrun, cizimciler, onerilenNo, bugun }: {
  temsilci: string; musteriler: Musteri[]; istasyonlar: Istasyon[]; urunler: Urun[]; cizimciler: { id: number; ad: string }[]; onerilenNo: string; bugun: string;
}) {
  const router = useRouter();
  const [durum, action, bekliyor] = useActionState<KayitDurum, FormData>(kaydet, {});
  const [pencere, setPencere] = useState<null | "marka" | "ist">(null);
  const [pHata, setPHata] = useState("");
  const [ekleniyor, baslat] = useTransition();

  // Listede olmayıp bu formda elle açılan ürünler; sayfa yenilenene kadar listeye eklenmiş sayılır.
  const [ekUrun, setEkUrun] = useState<Urun[]>([]);
  const urunler = useMemo(() => [...listeUrun, ...ekUrun.filter((e) => !listeUrun.some((u) => u.id === e.id))], [listeUrun, ekUrun]);
  const [cizimci, setCizimci] = useState("");
  const [elle, setElle] = useState(false);
  const [elleHata, setElleHata] = useState("");
  const [elleIslem, setElleIslem] = useState("");
  const excel = useRef<HTMLInputElement>(null);
  const firmalar = musteriler.filter((m) => !m.ust);
  const kataloglar = useMemo(() => [...new Set(listeUrun.map((u) => u.katalog))], [listeUrun]);
  const [no, setNo] = useState(onerilenNo);
  const [firma, setFirma] = useState<string | null>(null);
  const [marka, setMarka] = useState<number | null>(null);
  const [ist, setIst] = useState<string | null>(null);
  const [teslim, setTeslim] = useState("Montajlı");
  const [surveyYok, setSurveyYok] = useState(false);
  const [katalog, setKatalog] = useState<string | null>(kataloglar[0] ?? null);
  const [urunAcik, setUrunAcik] = useState(false);
  const [kalem, setKalem] = useState<Record<number, number>>({});
  const [tg, setTg] = useState("21");
  // Termin, sipariş onaylandığı günden sayılır (takvim günü). Bugün onaylanırsa düşeceği tarih gösterilir.
  const terminNot = useMemo(() => {
    const g = Math.trunc(+tg);
    if (!g || g < 1 || g > 999) return undefined;
    const d = new Date(bugun + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + g);
    return "Bugün onaylanırsa " + d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "UTC" });
  }, [tg, bugun]);

  const f = firmalar.find((m) => String(m.id) === firma);
  // Seçili firmanın kendisi ve alt markaları önce gelir; marka fatura firmasından bağımsız da seçilebilir.
  const aile = (m: Musteri) => !!f && (m.id === f.id || m.ust === f.id);
  const markalar = [...musteriler.filter(aile), ...musteriler.filter((m) => !aile(m))].slice(0, 12);
  const istListe = marka ? istasyonlar.filter((i) => i.musteri === marka) : [];
  const secIst = istasyonlar.find((i) => String(i.id) === ist);
  const secMarka = musteriler.find((m) => m.id === marka);
  /** Marka seçimi. Fatura firması boşsa markanın üst firması seçilir; fiyat listesi o firmanın adıyla başlıyorsa ona geçilir. Elle yapılan seçim ezilmez. */
  const kok = (m: Musteri) => (m.ust ? musteriler.find((x) => x.id === m.ust) ?? m : m);
  const markaSec = (m: Musteri) => {
    setMarka(m.id); setIst(null);
    const k = kok(m);
    if (!firma && firmalar.some((x) => x.id === k.id)) setFirma(String(k.id));
    const ad = k.ad.split(/\s+/)[0].toLocaleLowerCase("tr");
    if (!katalog?.toLocaleLowerCase("tr").startsWith(ad)) { const uy = kataloglar.find((x) => x.toLocaleLowerCase("tr").startsWith(ad)); if (uy) setKatalog(uy); }
  };
  const secili = urunler.filter((u) => u.id in kalem);
  const hata = durum.alan ?? {};

  function elleEkle(fd: FormData) {
    setElleHata("");
    const adet = +String(fd.get("adet") ?? "1").replace(",", ".");
    const v = { ad: String(fd.get("ad") ?? ""), katalog: katalog ?? "", birim: String(fd.get("birim") ?? "adet"), tur: String(fd.get("tur") ?? "uretim"), islem: elleIslem };
    baslat(async () => {
      const r = await urunHizliEkle(v);
      if (r.hata || !r.id) { setElleHata(r.hata ?? "Eklenemedi"); return; }
      setEkUrun((E) => [...E, { id: r.id!, kod: r.kod ?? "", ad: v.ad.trim(), katalog: v.katalog, tur: v.tur, birim: BIRIM_AD[v.birim] ?? v.birim }]);
      setKalem((k) => ({ ...k, [r.id!]: adet > 0 ? adet : 1 }));
      setElle(false);
      toast.success(v.tur === "uretim" ? "Ürün kartı açıldı. Rotası girilince üretime aktarılabilir." : "Ürün kartı açıldı, siparişe eklendi.");
    });
  }
  /** Excel'deki Kod ve Miktar sütunlarını okur; kodu listede olanları siparişe ekler, olmayanları söyler. */
  async function excelYukle(d: File | undefined) {
    if (!d) return;
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sayfalar = (await readXlsxFile(d)) as unknown as { data: unknown[][] }[];
      let r = excelOku([]);
      for (const sy of sayfalar) { r = excelOku(sy?.data ?? []); if (!r.hata) break; }
      if (r.hata) { toast.error(r.hata); return; }
      const kodla = (k: string) => k.trim().toLocaleUpperCase("tr");
      const yeni: Record<number, number> = {}; const yok: string[] = [];
      for (const x of r.satirlar) {
        const A = urunler.filter((u) => kodla(u.kod) === kodla(x.kod));
        const u = A.find((y) => y.katalog === katalog) ?? A[0];
        const n = Number(x.miktar) / 10 ** MIKTAR;
        if (u && n > 0) yeni[u.id] = (yeni[u.id] ?? 0) + n; else if (!u) yok.push(x.kod);
      }
      const n = Object.keys(yeni).length;
      if (n) setKalem((k) => ({ ...k, ...yeni }));
      if (yok.length) toast.warning(`${n} kalem eklendi. Listede olmayan ${yok.length} kod atlandı: ${yok.slice(0, 6).join(", ")}${yok.length > 6 ? " ve diğerleri" : ""}`, { duration: 12000 });
      else if (n) toast.success(`${n} kalem Excel'den eklendi`);
      else toast.error("Dosyada eklenecek kalem bulunamadı.");
    } catch { toast.error("Dosya okunamadı. Excel (.xlsx) dosyası seç."); }
    finally { if (excel.current) excel.current.value = ""; }
  }

  function ekle(fd: FormData) {
    setPHata("");
    baslat(async () => {
      const r = pencere === "marka"
        ? await markaEkle(String(fd.get("ad") ?? ""), f?.id ?? null)
        : await istasyonEkle({ ad: String(fd.get("ad") ?? ""), il: String(fd.get("il") ?? ""), ilce: String(fd.get("ilce") ?? ""), adres: String(fd.get("adres") ?? ""), marka: marka ?? 0, markaAd: secMarka?.ad ?? "" });
      if (r.hata || !r.id) { setPHata(r.hata ?? "Eklenemedi"); return; }
      if (pencere === "marka") { setMarka(r.id); setIst(null); } else setIst(String(r.id));
      setPencere(null);
      router.refresh();
    });
  }

  return (
    <>
      <form action={action} className="pb-24">
        <input type="hidden" name="firma" value={firma ?? ""} />
        <input type="hidden" name="marka" value={marka ?? ""} />
        <input type="hidden" name="ist" value={ist ?? ""} />
        <input type="hidden" name="teslim" value={teslim} />
        <input type="hidden" name="survey_yok" value={teslim === "Montajlı" && surveyYok ? "1" : ""} />
        <input type="hidden" name="katalog" value={katalog ?? ""} />
        <input type="hidden" name="cizimci" value={teslim === "Montajlı" ? cizimci : ""} />
        <input type="hidden" name="kalem" value={JSON.stringify(secili.map((u) => ({ id: u.id, adet: kalem[u.id] })))} />

        <Link href="/satis" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden /> Satış
        </Link>
        <div className="mt-2 mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="t-sayfa">Yeni Kayıt</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sipariş no elle girilir, kayıt taslak olarak açılır</p>
          </div>
          <span>
            <input ref={excel} type="file" accept=".xlsx" className="sr-only" aria-label="Kalemleri yükleyeceğin Excel dosyası" onChange={(e) => excelYukle(e.target.files?.[0])} />
            <Button type="button" variant="outline" className="h-10 bg-card px-4" title="Kod ve Miktar sütunu olan Excel dosyasındaki kalemleri siparişe ekler" onClick={() => excel.current?.click()}>
              <FileSpreadsheet aria-hidden /> Excel ile Yükle
            </Button>
          </span>
        </div>

        {durum.hata ? <p role="alert" className="mb-4 rounded-xl border border-late/30 bg-late-soft px-4 py-3 text-sm text-late">{durum.hata}</p> : null}
        <div className="rounded-2xl bg-yuz shadow-kabarik">
          <Bolum baslik="Sipariş" aciklama="Taslak için zorunlu alanlar: sipariş no, marka ve istasyon.">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Alan id="no" name="no" etiket="Sipariş No" value={no} onChange={(e) => setNo(e.target.value)} hata={hata.no} className="[&_input]:font-semibold [&_input]:text-primary" />
              <Alan id="tem" etiket="Müşteri Temsilcisi" value={temsilci} readOnly className="[&_input]:bg-tile" />
              <Alan id="tg" name="tg" etiket="Termin (Gün)" type="number" min={1} value={tg} onChange={(e) => setTg(e.target.value)} hata={hata.tg} not={terminNot} />
              <Alan id="tarih" name="tarih" etiket="Sipariş Tarihi" type="date" defaultValue={bugun} />
            </div>
          </Bolum>

          <Bolum baslik="Fatura Firması" aciklama="Faturanın kesileceği üst firma. Vergi bilgisi firma kaydına işlenir.">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div className="grid grid-cols-1 content-start gap-2 sm:col-span-2">
                <Label htmlFor="firma">Firma</Label>
                <Select value={firma} onValueChange={(v) => setFirma(v)} items={firmalar.map((m) => ({ value: String(m.id), label: m.ad }))}>
                  <SelectTrigger id="firma" className={SECIM}><SelectValue placeholder="Firma seç" /></SelectTrigger>
                  <SelectContent>{firmalar.map((m) => <SelectItem key={m.id} value={String(m.id)}>{m.ad}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Alan id="vd" name="vd" key={"vd" + firma} etiket="Vergi Dairesi" defaultValue={f?.vd ?? ""} />
              <Alan id="vn" name="vn" key={"vn" + firma} etiket="Vergi No" defaultValue={f?.vn ?? ""} inputMode="numeric" />
              <Alan id="fa" name="fa" key={"fa" + firma} etiket="Fatura Adresi" defaultValue={f?.fa ?? ""} className="sm:col-span-2" />
            </div>
          </Bolum>

          <Bolum baslik="Marka ve İstasyon" aciklama="Üretim ve montaj işi istasyon adıyla görür. Adres, Survey ve sevkiyata buradan gider.">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <fieldset className="grid grid-cols-1 gap-2 sm:col-span-2">
                <legend className="mb-2 text-sm font-medium">Marka</legend>
                <div className="flex flex-wrap gap-2">
                  {markalar.map((m) => (
                    <button key={m.id} type="button" aria-pressed={marka === m.id} onClick={() => markaSec(m)}
                      className={cn("h-10 rounded-md bg-yuz px-4 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", marka === m.id && "bg-navy text-white")}>
                      {m.ad}
                    </button>
                  ))}
                  <Button type="button" variant="ghost" className="h-9 px-3" onClick={() => { setPHata(""); setPencere("marka"); }}><Plus aria-hidden /> Yeni Marka</Button>
                </div>
                {hata.marka ? <p className="text-xs text-late">{hata.marka}</p> : null}
              </fieldset>
              <div className="grid grid-cols-1 content-start gap-2 sm:col-span-2">
                <Label htmlFor="ist">İstasyon</Label>
                <IstasyonAra liste={istListe} secili={secIst ?? null} sec={setIst} hata={!!hata.ist} kapali={!marka} />
                {hata.ist ? <p className="text-xs text-late">{hata.ist}</p> : null}
                {marka ? <Button type="button" variant="ghost" className="h-9 justify-self-start px-2 text-done" onClick={() => { setPHata(""); setPencere("ist"); }}><Plus aria-hidden /> Yeni İstasyon</Button> : null}
              </div>
              <Alan id="il" name="il" key={"il" + ist} etiket="İl" defaultValue={secIst?.il ?? ""} />
              <Alan id="ilce" name="ilce" key={"ilce" + ist} etiket="İlçe" defaultValue={secIst?.ilce ?? ""} />
              <Alan id="adr" name="adr" key={"adr" + ist} etiket="Açık Adres" defaultValue={secIst?.adres ?? ""} className="sm:col-span-2" />
              <Alan id="yet" name="yet" key={"yet" + ist} etiket="Yetkili" defaultValue={secIst?.yetkili ?? ""} />
              <Alan id="tel" name="tel" key={"tel" + ist} etiket="Telefon" type="tel" defaultValue={secIst?.telefon ?? ""} />
            </div>
          </Bolum>

          <Bolum baslik="Teslim Şekli" aciklama="İşin izleyeceği yolu belirler. Montajlı işte çizimci ve Survey gerekir.">
            <div role="radiogroup" aria-label="Teslim şekli" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {TESLIM.map((t) => (
                <button key={t.k} type="button" role="radio" aria-checked={teslim === t.k} onClick={() => setTeslim(t.k)}
                  className={cn("rounded-2xl bg-yuz shadow-kabarik-kucuk p-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50", teslim === t.k && "border-done bg-done-soft ring-1 ring-done")}>
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span className={cn("grid size-4 place-items-center rounded-full border border-input", teslim === t.k && "border-done")}>
                      {teslim === t.k ? <span className="size-2 rounded-full bg-done" /> : null}
                    </span>
                    {t.k}
                  </span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">{t.s}</span>
                </button>
              ))}
            </div>
            {teslim === "Montajlı" ? (
              <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-md bg-tile px-3 py-2 text-sm shadow-gomuk">
                <input type="checkbox" className="size-4 shrink-0 accent-[var(--primary)]" checked={surveyYok} onChange={(e) => setSurveyYok(e.target.checked)} />
                <span><span className="font-medium">Survey yok</span> <span className="text-muted-foreground">· yerinde ölçü gerekmiyor, iş Survey beklemeden çizime geçer</span></span>
              </label>
            ) : null}
            {teslim === "Montajlı" ? (
              <div className="mt-4 grid grid-cols-1 gap-2 sm:w-72">
                <Label htmlFor="cizimci">Çizimci</Label>
                <select id="cizimci" value={cizimci} onChange={(e) => setCizimci(e.target.value)} className={YERLI}>
                  <option value="">Sonra atanacak</option>
                  {cizimciler.map((c) => <option key={c.id} value={c.id}>{c.ad}</option>)}
                </select>
                <p className="text-xs text-muted-foreground">Montajlı iş çizimci atanmadan üretime aktarılamaz. Burada seçersen ayrı adım çıkmaz.</p>
              </div>
            ) : null}
          </Bolum>

          <Bolum baslik="Kalemler" aciklama="Ürün Ekle ile fiyat listesi açılır. Listeden seç ya da arayarak bul, sonra adedi gir.">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid grid-cols-1 w-full gap-2 sm:w-60">
                <Label htmlFor="kat">Fiyat Listesi</Label>
                <Select value={katalog} onValueChange={(v) => setKatalog(v)}>
                  <SelectTrigger id="kat" className={SECIM}><SelectValue /></SelectTrigger>
                  <SelectContent>{kataloglar.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button type="button" className="h-11 px-5 max-sm:w-full" onClick={() => setUrunAcik(true)}>
                <Plus aria-hidden /> Ürün Ekle
              </Button>
              <Button type="button" variant="outline" className="h-11 bg-card px-4 max-sm:w-full" onClick={() => { setElleHata(""); setElleIslem(crypto.randomUUID()); setElle(true); }}>
                <PencilLine aria-hidden /> Listede Yok, Elle Ekle
              </Button>
            </div>
            <h3 className="mt-6 text-sm font-semibold">Siparişe Eklenenler</h3>
            <ul className="mt-2 divide-y divide-background overflow-hidden rounded-2xl bg-card">
              {secili.map((u) => (
                <li key={u.id} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 px-4 py-3 text-sm md:grid-cols-[90px_1fr_60px_110px_auto]">
                  <span className="sayi font-medium text-primary">{u.kod}</span>
                  <span className="col-span-2 min-w-0 md:col-span-1 md:truncate max-md:order-3 max-md:font-medium">{u.ad}</span>
                  <span className="text-muted-foreground max-md:order-4">{u.birim}</span>
                  <Input type="number" min={0} aria-label={u.ad + " adedi"} value={kalem[u.id]} onChange={(e) => setKalem({ ...kalem, [u.id]: +e.target.value })} className="h-10 w-24 justify-self-end bg-card text-right text-base max-md:order-5 md:text-sm" />
                  <Button type="button" variant="ghost" size="icon" aria-label={u.ad + " kalemini çıkar"} className="size-10 justify-self-end text-muted-foreground max-md:order-2"
                    onClick={() => { const k = { ...kalem }; delete k[u.id]; setKalem(k); }}><Trash2 aria-hidden /></Button>
                </li>
              ))}
              {!secili.length ? <li className="px-4 py-8 text-center text-sm text-muted-foreground">Henüz kalem yok. Ürün Ekle ile listeden seç.</li> : null}
            </ul>
          </Bolum>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card md:left-(--menu-en)">
          <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 text-sm text-muted-foreground"><b className="font-semibold text-foreground">{secili.length} Kalem</b><span className="max-sm:hidden"> · Taslak, onaylanana kadar üretime düşmez</span></p>
            <Link href="/satis" className="dugme inline-flex items-center rounded-md px-4 text-foreground hover:bg-navy-soft/80 bg-card ring-1 ring-border ring-inset hover:bg-tile">Vazgeç</Link>
            <Button type="submit" disabled={bekliyor} className="h-11 px-5">{bekliyor ? "Kaydediliyor…" : "Taslağı Kaydet"}</Button>
          </div>
        </div>
      </form>

      <UrunSec acik={urunAcik} kapat={() => setUrunAcik(false)} urunler={urunler} katalog={katalog} ekli={Object.keys(kalem).map(Number)}
        sec={(U, m) => { setKalem({ ...kalem, ...Object.fromEntries(U.map((u) => { const v = +String(m[u.id] ?? "").replace(",", "."); return [u.id, v > 0 ? v : 1]; })) }); setUrunAcik(false); }} />

      <Dialog open={elle} onOpenChange={(a) => { if (!a) setElle(false); }}>
        <DialogContent>
          <form action={elleEkle} className="grid grid-cols-1 gap-4">
            <DialogHeader>
              <DialogTitle>Listede Olmayan Ürün</DialogTitle>
              <DialogDescription>{katalog ?? "Fiyat listesi"} listesine yeni ürün kartı açılır ve siparişe eklenir. Üretilecek ürünün rotasını üretim ya da çizim sonra girer; rota girilmeden üretime aktarılamaz.</DialogDescription>
            </DialogHeader>
            {elleHata ? <p role="alert" className="border border-late/30 bg-late-soft px-3 py-2 text-sm text-late">{elleHata}</p> : null}
            <div className="grid grid-cols-1 gap-2"><Label htmlFor="e-ad">Ürün Adı</Label><Input id="e-ad" name="ad" required maxLength={200} className="h-11 bg-card text-base md:text-sm" /></div>
            <div className="grid grid-cols-3 gap-3">
              <div className="grid grid-cols-1 gap-2"><Label htmlFor="e-tur">Tür</Label><select id="e-tur" name="tur" defaultValue="uretim" className={YERLI}><option value="uretim">Üretim</option><option value="hazir">Hazır Ürün</option><option value="hizmet">Hizmet</option></select></div>
              <div className="grid grid-cols-1 gap-2"><Label htmlFor="e-birim">Birim</Label><select id="e-birim" name="birim" defaultValue="adet" className={YERLI}>{Object.entries(BIRIM_AD).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></div>
              <div className="grid grid-cols-1 gap-2"><Label htmlFor="e-adet">Adet</Label><Input id="e-adet" name="adet" type="number" min={0} step="any" defaultValue={1} className="h-11 bg-card text-right text-base md:text-sm" /></div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" className="h-11 px-5" onClick={() => setElle(false)}>Vazgeç</Button>
              <Button type="submit" className="h-11 px-5" disabled={ekleniyor}>{ekleniyor ? "Ekleniyor…" : "Kartı Aç ve Ekle"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={pencere !== null} onOpenChange={(a) => { if (!a) setPencere(null); }}>
        <DialogContent>
          <form action={ekle} className="grid grid-cols-1 gap-4">
            <DialogHeader>
              <DialogTitle>{pencere === "marka" ? "Yeni Marka" : "Yeni İstasyon"}</DialogTitle>
              <DialogDescription>
                {pencere === "marka" ? (f ? `${f.ad} altına alt marka olarak eklenir.` : "Bağımsız marka olarak eklenir.") : `${secMarka?.ad ?? ""} markasının altına eklenir.`}
              </DialogDescription>
            </DialogHeader>
            {pHata ? <p role="alert" className="rounded-lg bg-late-soft px-3 py-2 text-sm text-late">{pHata}</p> : null}
            <Alan id="p-ad" name="ad" etiket={pencere === "marka" ? "Marka Adı" : "İstasyon Adı"} required autoFocus />
            {pencere === "ist" ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Alan id="p-il" name="il" etiket="İl" />
                  <Alan id="p-ilce" name="ilce" etiket="İlçe" />
                </div>
                <Alan id="p-adres" name="adres" etiket="Açık Adres" />
              </>
            ) : null}
            <DialogFooter>
              <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setPencere(null)}>Vazgeç</Button>
              <Button type="submit" disabled={ekleniyor} className="h-11 px-5">{ekleniyor ? "Ekleniyor…" : "Ekle"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

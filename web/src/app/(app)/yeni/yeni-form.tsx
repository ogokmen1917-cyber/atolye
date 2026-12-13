"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, FileSpreadsheet, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { istasyonEkle, kaydet, markaEkle, type KayitDurum } from "./actions";

export type Musteri = { id: number; ad: string; ust: number | null; vd?: string; vn?: string; fa?: string };
export type Istasyon = { id: number; ad: string; musteri: number; il?: string; ilce?: string; adres?: string; yetkili?: string; telefon?: string };
export type Urun = { id: number; kod: string; ad: string; katalog: string; birim: string; tur: string };

const TUR: [string, string][] = [["", "Tümü"], ["uretim", "Üretim"], ["hazir", "Hazır Ürün"], ["hizmet", "Hizmet"]];

const TESLIM = [
  { k: "Montajlı", s: "Survey, Çizim, Üretim, Sevk, Montaj" },
  { k: "Kargo", s: "Üretim, Sevk, Kargo Kapanışı" },
  { k: "Fabrika Teslim", s: "Üretim, Müşteri Teslim Alır" },
];
const SECIM = "!h-11 w-full bg-card text-base md:text-sm";

function Bolum({ baslik, aciklama, children }: { baslik: string; aciklama: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t px-4 py-6 first:border-t-0 md:px-7 lg:grid-cols-[240px_1fr]">
      <div>
        <h2 className="text-base font-semibold">{baslik}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{aciklama}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Alan({ id, etiket, hata, className, ...p }: { id: string; etiket: string; hata?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={id}>{etiket}</Label>
      <Input id={id} aria-invalid={!!hata} aria-describedby={hata ? id + "-h" : undefined} className="h-11 bg-card text-base md:text-sm" {...p} />
      {hata ? <p id={id + "-h"} className="text-xs text-late">{hata}</p> : null}
    </div>
  );
}

export function YeniForm({ temsilci, musteriler, istasyonlar, urunler, onerilenNo, bugun }: {
  temsilci: string; musteriler: Musteri[]; istasyonlar: Istasyon[]; urunler: Urun[]; onerilenNo: string; bugun: string;
}) {
  const router = useRouter();
  const [durum, action, bekliyor] = useActionState<KayitDurum, FormData>(kaydet, {});
  const [pencere, setPencere] = useState<null | "marka" | "ist">(null);
  const [pHata, setPHata] = useState("");
  const [ekleniyor, baslat] = useTransition();

  const firmalar = musteriler.filter((m) => !m.ust);
  const kataloglar = useMemo(() => [...new Set(urunler.map((u) => u.katalog))], [urunler]);
  const [no, setNo] = useState(onerilenNo);
  const [firma, setFirma] = useState<string | null>(null);
  const [marka, setMarka] = useState<number | null>(null);
  const [ist, setIst] = useState<string | null>(null);
  const [teslim, setTeslim] = useState("Montajlı");
  const [katalog, setKatalog] = useState<string | null>(kataloglar[0] ?? null);
  const [ara, setAra] = useState("");
  const [tur, setTur] = useState("");
  const [urunAcik, setUrunAcik] = useState(false);
  const [secim, setSecim] = useState<number[]>([]);
  const [kalem, setKalem] = useState<Record<number, number>>({});

  const f = firmalar.find((m) => String(m.id) === firma);
  // Seçili firmanın kendisi ve alt markaları önce gelir; marka fatura firmasından bağımsız da seçilebilir.
  const aile = (m: Musteri) => !!f && (m.id === f.id || m.ust === f.id);
  const markalar = [...musteriler.filter(aile), ...musteriler.filter((m) => !aile(m))].slice(0, 12);
  const istListe = marka ? istasyonlar.filter((i) => i.musteri === marka) : [];
  const secIst = istasyonlar.find((i) => String(i.id) === ist);
  const secMarka = musteriler.find((m) => m.id === marka);
  const q = ara.toLocaleLowerCase("tr");
  // Ürün penceresi: ürünü bilmeyen kişi fiyat listesine göz atıp seçebilir; yazınca daralır.
  const listede = urunler.filter((u) => u.katalog === katalog);
  const bulunan = listede.filter((u) => (!tur || u.tur === tur) && (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q)));
  const secili = urunler.filter((u) => u.id in kalem);
  const hata = durum.alan ?? {};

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
        <input type="hidden" name="katalog" value={katalog ?? ""} />
        <input type="hidden" name="kalem" value={JSON.stringify(secili.map((u) => ({ id: u.id, adet: kalem[u.id] })))} />

        <Link href="/satis" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronLeft className="size-4" aria-hidden /> Satış
        </Link>
        <div className="mt-2 mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="t-sayfa">Yeni Kayıt</h1>
            <p className="mt-1 text-sm text-muted-foreground">Sipariş no elle girilir, kayıt taslak olarak açılır</p>
          </div>
          <Button type="button" variant="outline" className="h-10 bg-card px-4" disabled title="Yakında">
            <FileSpreadsheet aria-hidden /> Excel ile Yükle
          </Button>
        </div>

        {durum.hata ? <p role="alert" className="mb-4 rounded-xl border border-late/30 bg-late-soft px-4 py-3 text-sm text-late">{durum.hata}</p> : null}
        <div className="rounded-3xl bg-yuz shadow-kabarik">
          <Bolum baslik="Sipariş" aciklama="Taslak için zorunlu alanlar: sipariş no, marka ve istasyon.">
            <div className="grid gap-5 sm:grid-cols-2">
              <Alan id="no" name="no" etiket="Sipariş No" value={no} onChange={(e) => setNo(e.target.value)} hata={hata.no} className="[&_input]:font-semibold [&_input]:text-primary" />
              <Alan id="tem" etiket="Müşteri Temsilcisi" value={temsilci} readOnly className="[&_input]:bg-tile" />
              <Alan id="tg" name="tg" etiket="Termin (Gün)" type="number" min={1} defaultValue={21} hata={hata.tg} />
              <Alan id="tarih" name="tarih" etiket="Sipariş Tarihi" type="date" defaultValue={bugun} />
            </div>
          </Bolum>

          <Bolum baslik="Fatura Firması" aciklama="Faturanın kesileceği üst firma. Vergi bilgisi firma kaydına işlenir.">
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="grid content-start gap-2 sm:col-span-2">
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
            <div className="grid gap-5 sm:grid-cols-2">
              <fieldset className="grid gap-2 sm:col-span-2">
                <legend className="mb-2 text-sm font-medium">Marka</legend>
                <div className="flex flex-wrap gap-2">
                  {markalar.map((m) => (
                    <button key={m.id} type="button" aria-pressed={marka === m.id} onClick={() => { setMarka(m.id); setIst(null); }}
                      className={cn("h-10 rounded-[20px] bg-yuz px-4 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", marka === m.id && "bg-navy text-white")}>
                      {m.ad}
                    </button>
                  ))}
                  <Button type="button" variant="ghost" className="h-10 px-3 text-done" onClick={() => { setPHata(""); setPencere("marka"); }}><Plus aria-hidden /> Yeni Marka</Button>
                </div>
                {hata.marka ? <p className="text-xs text-late">{hata.marka}</p> : null}
              </fieldset>
              <div className="grid content-start gap-2 sm:col-span-2">
                <Label htmlFor="ist">İstasyon</Label>
                <Select value={ist} onValueChange={setIst} items={istListe.map((i) => ({ value: String(i.id), label: i.ad }))}>
                  <SelectTrigger id="ist" aria-invalid={!!hata.ist} className={SECIM}><SelectValue placeholder={marka ? "İstasyon seç" : "Önce marka seç"} /></SelectTrigger>
                  <SelectContent>{istListe.map((i) => <SelectItem key={i.id} value={String(i.id)}>{i.ad}</SelectItem>)}</SelectContent>
                </Select>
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
            <div role="radiogroup" aria-label="Teslim şekli" className="grid gap-3 sm:grid-cols-3">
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
          </Bolum>

          <Bolum baslik="Kalemler" aciklama="Ürün Ekle ile fiyat listesi açılır. Listeden seç ya da arayarak bul, sonra adedi gir.">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid w-full gap-2 sm:w-60">
                <Label htmlFor="kat">Fiyat Listesi</Label>
                <Select value={katalog} onValueChange={(v) => { setKatalog(v); setTur(""); }}>
                  <SelectTrigger id="kat" className={SECIM}><SelectValue /></SelectTrigger>
                  <SelectContent>{kataloglar.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <Button type="button" className="h-11 px-5 max-sm:w-full" onClick={() => { setAra(""); setTur(""); setSecim([]); setUrunAcik(true); }}>
                <Plus aria-hidden /> Ürün Ekle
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

        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 text-sm text-muted-foreground"><b className="font-semibold text-foreground">{secili.length} Kalem</b><span className="max-sm:hidden"> · Taslak, onaylanana kadar üretime düşmez</span></p>
            <Link href="/satis" className="inline-flex h-10 items-center rounded-[20px] bg-navy-soft px-4 text-sm font-medium text-[#1F2A44] shadow-kabarik-kucuk hover:bg-navy-soft/80">Vazgeç</Link>
            <Button type="submit" disabled={bekliyor} className="h-11 px-5">{bekliyor ? "Kaydediliyor…" : "Taslağı Kaydet"}</Button>
          </div>
        </div>
      </form>

      <Dialog open={urunAcik} onOpenChange={setUrunAcik}>
        <DialogContent className="flex h-[min(720px,calc(100dvh-2rem))] flex-col gap-0 p-0 sm:max-w-2xl">
          <DialogHeader className="gap-3 border-b p-4 pr-12">
            <DialogTitle>Ürün Seç · {katalog}</DialogTitle>
            <DialogDescription className="sr-only">Listeden ürün işaretle, sonra Ekle ile siparişe aktar.</DialogDescription>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="ara" aria-label="Ürün ara" autoFocus value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kod ya da ürün adı" className="h-11 bg-card pl-9 text-base md:text-sm" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Ürün türü" className="flex flex-wrap gap-1.5">
                {TUR.filter(([k]) => !k || listede.some((u) => u.tur === k)).map(([k, ad]) => (
                  <button key={k} type="button" aria-pressed={tur === k} onClick={() => setTur(k)}
                    className={cn("h-9 rounded-[18px] bg-yuz px-3.5 text-sm font-medium text-muted-foreground shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy", tur === k && "bg-navy text-white")}>
                    {ad} <span className={cn("ml-1 text-muted-foreground", tur === k && "text-white/70")}>{k ? listede.filter((u) => u.tur === k).length : listede.length}</span>
                  </button>
                ))}
              </div>
              <p aria-live="polite" className="ml-auto t-yan">{bulunan.length} ürün{q || tur ? " bulundu" : ""}</p>
            </div>
          </DialogHeader>
          <ul aria-label="Fiyat listesindeki ürünler" className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
            {bulunan.map((u) => {
              const ekli = u.id in kalem, isaretli = secim.includes(u.id);
              return (
                <li key={u.id}>
                  <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-yuz", isaretli && "bg-accent hover:bg-accent", ekli && "cursor-default opacity-60 hover:bg-transparent")}>
                    <input type="checkbox" className="size-4 shrink-0 accent-[var(--primary)]" disabled={ekli} checked={ekli || isaretli}
                      onChange={() => setSecim(isaretli ? secim.filter((x) => x !== u.id) : [...secim, u.id])} />
                    <span className="sayi w-20 shrink-0 font-medium text-primary">{u.kod}</span>
                    <span className="min-w-0 flex-1">{u.ad}</span>
                    <span className="shrink-0 t-yan">{ekli ? "Siparişte" : u.birim}</span>
                  </label>
                </li>
              );
            })}
            {!bulunan.length ? <li className="px-4 py-10 text-center text-sm text-muted-foreground">Bu aramaya uyan ürün yok. Yazımı kontrol et ya da türü Tümü yap.</li> : null}
          </ul>
          <div className="flex items-center gap-3 border-t p-4">
            <p className="flex-1 text-sm text-muted-foreground"><b className="font-semibold text-foreground">{secim.length}</b> ürün seçildi</p>
            <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setUrunAcik(false)}>Vazgeç</Button>
            <Button type="button" className="h-11 px-5" disabled={!secim.length}
              onClick={() => { setKalem({ ...kalem, ...Object.fromEntries(secim.map((id) => [id, 1])) }); setUrunAcik(false); }}>
              Siparişe Ekle
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={pencere !== null} onOpenChange={(a) => { if (!a) setPencere(null); }}>
        <DialogContent>
          <form action={ekle} className="grid gap-4">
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
                <div className="grid gap-4 sm:grid-cols-2">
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

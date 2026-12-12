"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, RotateCcw, Search, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Islem } from "@/components/islem";
import { Etiket } from "@/components/parca";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { hakedisBedelsiz, hakedisIlerle, hakedisKaydet, type HakedisSatir } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type Urun = { id: number; kod: string; ad: string; katalog: string | null; birim: string | null; tur: string | null };
/** Ekrandaki bir hakediş satırı. `id` varsa kayıtlıdır; `urunId` varsa bu oturumda eklenmiş, henüz kaydedilmemiştir. */
export type Satir = { id?: number; urunId?: number; anahtar?: string; kaynak: "siparis" | "ek"; kod: string; ad: string; tur: string; birim: string; miktar: string; fiyat: string; dahil: boolean; aciklama: string; sil?: boolean };

const TUR: [string, string][] = [["", "Tümü"], ["uretim", "Üretim"], ["hazir", "Hazır Ürün"], ["hizmet", "Hizmet"]];
const sayi = (v: string) => (v.trim() === "" ? NaN : Number(v.replace(",", ".")));
const para = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) + " ₺";
const ayni = (a: Satir, b: Satir) => a.miktar === b.miktar && a.fiyat === b.fiyat && a.dahil === b.dahil && a.aciklama === b.aciklama && !a.sil;

export function HakedisForm({ hid, sid, no, acik, ilk, urunler, katalog }: { hid: number; sid: number; no: string; acik: boolean; ilk: Satir[]; urunler: Urun[]; katalog: string | null }) {
  const router = useRouter();
  const [S, setS] = useState<Satir[]>(ilk);
  const [bekliyor, baslat] = useTransition();
  const [pencere, setPencere] = useState(false);
  const kataloglar = useMemo(() => [...new Set(urunler.map((u) => u.katalog ?? "Diğer"))], [urunler]);
  const [kat, setKat] = useState<string | null>(katalog && kataloglar.includes(katalog) ? katalog : (kataloglar[0] ?? null));
  const [ara, setAra] = useState("");
  const [tur, setTur] = useState("");
  const [secim, setSecim] = useState<number[]>([]);

  const yaz = (i: number, d: Partial<Satir>) => setS(S.map((x, j) => (j === i ? { ...x, ...d } : x)));
  const gorunen = S.filter((x) => !x.sil);
  const tutar = (x: Satir) => (x.dahil && Number.isFinite(sayi(x.miktar)) && Number.isFinite(sayi(x.fiyat)) ? sayi(x.miktar) * sayi(x.fiyat) : 0);
  const toplam = gorunen.reduce((a, x) => a + tutar(x), 0);
  const fiyatsiz = gorunen.filter((x) => x.dahil && x.fiyat.trim() === "").length;
  // Kaydedilecekler: değişen kayıtlı satırlar, silinen ek işler ve yeni eklenenler.
  const degisen: HakedisSatir[] = S.flatMap((x): HakedisSatir[] => {
    const fiyat = x.fiyat.trim() === "" ? null : sayi(x.fiyat);
    if (x.id) {
      const eski = ilk.find((e) => e.id === x.id)!;
      if (x.sil) return [{ id: x.id, miktar: 0, birim_fiyat: null, sil: true }];
      return ayni(x, eski) ? [] : [{ id: x.id, miktar: sayi(x.miktar), birim_fiyat: fiyat, dahil: x.dahil, aciklama: x.aciklama }];
    }
    return x.sil ? [] : [{ urun_id: x.urunId, miktar: sayi(x.miktar), birim_fiyat: fiyat, aciklama: x.aciklama }];
  });

  function kaydet() {
    baslat(async () => {
      const r = await hakedisKaydet(hid, degisen, crypto.randomUUID());
      if (r.hata) { toast.error(r.hata); return; }
      toast.success(r.mesaj ?? "Kaydedildi");
      router.refresh();
    });
  }
  function ekle() {
    const yeni = urunler.filter((u) => secim.includes(u.id)).map((u): Satir => ({ urunId: u.id, anahtar: `y${u.id}-${S.length}`, kaynak: "ek", kod: u.kod, ad: u.ad, tur: u.tur ?? "", birim: u.birim ?? "adet", miktar: "1", fiyat: "", dahil: true, aciklama: "" }));
    setS([...S, ...yeni]);
    setPencere(false);
  }

  const q = ara.toLocaleLowerCase("tr");
  const listede = urunler.filter((u) => (u.katalog ?? "Diğer") === kat);
  const bulunan = listede.filter((u) => (!tur || u.tur === tur) && (!q || (u.kod + " " + u.ad).toLocaleLowerCase("tr").includes(q)));
  const KUTU = "h-10 bg-card text-right text-base md:text-sm";

  return (
    <div className={acik ? "pb-24" : undefined}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Kalemler <span className="ml-1 text-sm font-normal text-muted-foreground">{gorunen.length} satır</span></h2>
        {acik ? <Button type="button" variant="outline" className="h-10 bg-card px-4" onClick={() => { setAra(""); setTur(""); setSecim([]); setPencere(true); }}><Plus aria-hidden /> Kalem Ekle</Button> : null}
      </div>
      <ul className="divide-y rounded-2xl border bg-card">
        <li aria-hidden className="grid grid-cols-[110px_minmax(0,1fr)_110px_64px_130px_120px_44px] gap-x-3 px-4 py-2 text-xs text-muted-foreground max-md:hidden">
          <span>Kod</span><span>Ürün</span><span className="text-right">Miktar</span><span>Birim</span><span className="text-right">Birim Fiyat</span><span className="text-right">Tutar</span><span />
        </li>
        {S.map((x, i) => x.sil ? null : (
          <li key={x.id ?? x.anahtar} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 text-sm md:grid-cols-[110px_minmax(0,1fr)_110px_64px_130px_120px_44px]", !x.dahil && "bg-tile")}>
            <span className="font-medium text-primary max-md:hidden">{x.kod}</span>
            <div className="min-w-0">
              <p className={cn("font-medium md:truncate", !x.dahil && "text-muted-foreground line-through")}><span className="text-primary md:hidden">{x.kod} · </span>{x.ad}</p>
              <p className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
                {x.kaynak === "ek" ? <Etiket ton="mavi">Ek İş</Etiket> : null}
                {x.tur === "hizmet" ? <Etiket ton="lila">Hizmet</Etiket> : null}
                {!x.dahil ? <Etiket ton="gri">Hakedişten Çıkarıldı</Etiket> : null}
              </p>
            </div>
            <div className="md:order-last">
              {!acik ? null : x.kaynak === "ek" ? (
                <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} ek işini sil`} className="size-10 text-muted-foreground" onClick={() => yaz(i, { sil: true })}><Trash2 aria-hidden /></Button>
              ) : x.dahil ? (
                <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} kalemini hakedişten çıkar`} title="Hakedişten çıkar" className="size-10 text-muted-foreground" onClick={() => yaz(i, { dahil: false })}><X aria-hidden /></Button>
              ) : (
                <Button type="button" variant="ghost" size="icon" aria-label={`${x.ad} kalemini hakedişe geri al`} title="Hakedişe geri al" className="size-10 text-done" onClick={() => yaz(i, { dahil: true })}><RotateCcw aria-hidden /></Button>
              )}
            </div>
            <div className="col-span-2 grid grid-cols-[1fr_auto_1fr_1fr] items-center gap-x-3 md:contents">
              <Input aria-label={`${x.ad} miktarı`} inputMode="decimal" disabled={!acik || !x.dahil} value={x.miktar} onChange={(e) => yaz(i, { miktar: e.target.value })} className={KUTU} />
              <span className="text-muted-foreground">{x.birim}</span>
              <Input aria-label={`${x.ad} birim fiyatı`} inputMode="decimal" placeholder="Fiyat" disabled={!acik || !x.dahil} value={x.fiyat} onChange={(e) => yaz(i, { fiyat: e.target.value })} className={KUTU} />
              <span className="text-right font-medium tabular-nums">{x.dahil ? (x.fiyat.trim() === "" ? <span className="font-normal text-muted-foreground">fiyat yok</span> : para(tutar(x))) : "—"}</span>
            </div>
            {!x.dahil || x.kaynak === "ek" || x.aciklama ? (
              <Input aria-label={`${x.ad} açıklaması`} disabled={!acik} value={x.aciklama} onChange={(e) => yaz(i, { aciklama: e.target.value })}
                placeholder={!x.dahil ? "Neden çıkarıldı? Ör. önceki faturada alındı, sipariş no" : "Açıklama"} className="col-span-2 h-10 bg-card text-base md:col-start-2 md:col-end-7 md:text-sm" />
            ) : null}
          </li>
        ))}
        {!gorunen.length ? <li className="px-4 py-10 text-center text-sm text-muted-foreground">Kalem yok. Kalem Ekle ile listeden seç.</li> : null}
      </ul>

      {acik ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:px-9">
            <p className="flex-1 text-sm text-muted-foreground">
              <b className="text-lg font-semibold text-foreground tabular-nums">{para(toplam)}</b>
              <span className="max-sm:hidden"> · KDV hariç{fiyatsiz ? ` · ${fiyatsiz} kalemin fiyatı yok` : ""}</span>
            </p>
            <Islem gorunum="ikincil" baslik="Bedelsiz Kapat" aciklama={`${no} tutar aranmadan kapanır ve tamamlananlara geçer.`}
              alanlar={[{ k: "neden", etiket: "Neden", tip: "select", secenek: [["garanti", "Garanti Kapsamında"], ["bedelsiz", "Bedelsiz"]], ilk: "garanti" }, { k: "aciklama", etiket: "Açıklama", tip: "textarea", zorunlu: true }]}
              onay="Bedelsiz Kapat" islem={hakedisBedelsiz.bind(null, hid)}>Bedelsiz Kapat</Islem>
            {degisen.length ? (
              <Button type="button" className="h-11 px-5" disabled={bekliyor} onClick={kaydet}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Button>
            ) : (
              <Islem gorunum="koyu" baslik="Hakediş Gönderildi" aciklama={`${no} hakedişi ${para(toplam)} tutarla gönderildi olarak işaretlenecek. Sonrasında kalemler değiştirilemez.`}
                alanlar={[{ k: "fatura", etiket: "Fatura No" }]} onay="İşaretle" islem={hakedisIlerle.bind(null, sid, "gonderildi")}><Send aria-hidden /> Gönderildi</Islem>
            )}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-right text-sm text-muted-foreground">Toplam <b className="ml-2 text-lg font-semibold text-foreground tabular-nums">{para(toplam)}</b> · KDV hariç</p>
      )}

      <Dialog open={pencere} onOpenChange={setPencere}>
        <DialogContent className="flex h-[min(720px,calc(100dvh-2rem))] flex-col gap-0 p-0 sm:max-w-2xl">
          <DialogHeader className="gap-3 border-b p-4 pr-12">
            <DialogTitle>Kalem Ekle</DialogTitle>
            <DialogDescription className="sr-only">Listeden ürün ya da hizmet işaretle, sonra Ekle ile hakedişe aktar.</DialogDescription>
            <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
              <Select value={kat} onValueChange={(v) => { setKat(v); setTur(""); }}>
                <SelectTrigger aria-label="Fiyat listesi" className="!h-11 w-full bg-card text-base md:text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{kataloglar.map((k) => <SelectItem key={k} value={k}>{k}</SelectItem>)}</SelectContent>
              </Select>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                <Input aria-label="Ürün ara" autoFocus value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kod ya da ürün adı" className="h-11 bg-card pl-9 text-base md:text-sm" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Ürün türü" className="flex flex-wrap gap-1.5">
                {TUR.filter(([k]) => !k || listede.some((u) => u.tur === k)).map(([k, ad]) => (
                  <button key={k} type="button" aria-pressed={tur === k} onClick={() => setTur(k)}
                    className={cn("h-8 rounded-full border bg-card px-3 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50", tur === k && "border-ink bg-ink text-white")}>
                    {ad} <span className={cn("ml-1 text-muted-foreground", tur === k && "text-white/70")}>{k ? listede.filter((u) => u.tur === k).length : listede.length}</span>
                  </button>
                ))}
              </div>
              <p aria-live="polite" className="ml-auto text-xs text-muted-foreground">{bulunan.length} ürün</p>
            </div>
          </DialogHeader>
          <ul aria-label="Fiyat listesindeki ürünler" className="min-h-0 flex-1 divide-y overflow-y-auto overscroll-contain">
            {bulunan.slice(0, 300).map((u) => {
              const isaretli = secim.includes(u.id);
              return (
                <li key={u.id}>
                  <label className={cn("flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 text-sm hover:bg-tile", isaretli && "bg-accent hover:bg-accent")}>
                    <input type="checkbox" className="size-4 shrink-0 accent-[var(--primary)]" checked={isaretli} onChange={() => setSecim(isaretli ? secim.filter((x) => x !== u.id) : [...secim, u.id])} />
                    <span className="w-20 shrink-0 font-medium text-primary">{u.kod}</span>
                    <span className="min-w-0 flex-1">{u.ad}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{u.birim}</span>
                  </label>
                </li>
              );
            })}
            {!bulunan.length ? <li className="px-4 py-10 text-center text-sm text-muted-foreground">Bu aramaya uyan ürün yok. Yazımı kontrol et ya da türü Tümü yap.</li> : null}
            {bulunan.length > 300 ? <li className="px-4 py-3 text-center text-xs text-muted-foreground">İlk 300 ürün gösteriliyor. Aramayı daralt.</li> : null}
          </ul>
          <div className="flex items-center gap-3 border-t p-4">
            <p className="flex-1 text-sm text-muted-foreground"><b className="font-semibold text-foreground">{secim.length}</b> kalem seçildi</p>
            <Button type="button" variant="outline" className="h-11 px-4" onClick={() => setPencere(false)}>Vazgeç</Button>
            <Button type="button" className="h-11 px-5" disabled={!secim.length} onClick={ekle}>Hakedişe Ekle</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

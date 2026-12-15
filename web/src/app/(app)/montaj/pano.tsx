"use client";
// Montaj panosu: solda ekip bekleyen işler, sağda ekipler ve her ekibin arkasındaki iş sırası (1.0 kurgusu).
// İş kartı bir ekibin üstüne sürüklenince o ekibe atanır; randevu günü varsa korunur. Telefonda ve klavyede Ekip Ata düğmesi.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCheck, GripVertical, Receipt, Truck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Islem, type Alan } from "@/components/islem";
import { montajEkipAta, montajKapat, montajMasraf, montajSahaya } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type PIs = { sid: number; mid: number | null; no: string; ad: string; il: string; kat: string; asama: string; ekipId: number | null; randevu: string | null; bitis: string | null; sahada: string | null; sevk: string | null; hazir: string };
export type PEkip = { id: number; ad: string; il: string | null };
const MASRAF: [string, string][] = ["Yakıt", "Konaklama", "Yemek", "Malzeme", "Diğer"].map((x) => [x, x]);
const DURUM: Record<string, string> = { uretim: "Üretimde", sevk: "Sevk bekliyor", montaj: "Malzeme gitti" };
const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const gunFark = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);

export function MontajPano({ isler, ekipler, bugun, planlar, kapatir }: { isler: PIs[]; ekipler: PEkip[]; bugun: string; planlar: boolean; kapatir: boolean }) {
  const router = useRouter();
  const [surukle, setSurukle] = useState<number | null>(null);
  const [hedef, setHedef] = useState<number | null>(null);
  const [, baslat] = useTransition();
  const bekleyen = isler.filter((x) => !x.ekipId).sort((a, b) => (a.asama === "uretim" ? 1 : 0) - (b.asama === "uretim" ? 1 : 0) || (a.sevk ?? "9999").localeCompare(b.sevk ?? "9999"));
  const ekipAlan = (x: PIs): Alan[] => [
    { k: "ekip", etiket: "Ekip", tip: "select", zorunlu: true, ilk: x.ekipId ? String(x.ekipId) : "", secenek: ekipler.map((e) => [String(e.id), e.ad + (e.il ? ` · ${e.il}` : "")]) },
    { k: "randevu", etiket: "Sahaya Çıkış Günü (İsteğe Bağlı)", tip: "date", ilk: x.randevu ?? "" },
  ];
  function birak(e: PEkip) {
    const x = isler.find((i) => i.sid === surukle);
    setSurukle(null); setHedef(null);
    if (!x || x.ekipId === e.id) return;
    baslat(async () => {
      const r = await montajEkipAta(x.sid, { ekip: String(e.id), randevu: x.randevu ?? "", arac: "" });
      if (r.hata) toast.error(r.hata); else { toast.success(`${x.no} · ${e.ad} ekibine atandı`); router.refresh(); }
    });
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
      <section aria-label="Ekip bekleyen işler">
        <h2 className="mb-2 flex items-center gap-2 font-medium">Ekip Bekleyen{bekleyen.length ? <span className="inline-flex h-6 items-center rounded-xl bg-late-soft px-2 text-sm text-late"><span className="sayi">{bekleyen.length}</span>&nbsp;iş</span> : null}</h2>
        <ul className="grid gap-2">
          {bekleyen.map((x) => (
            <li key={x.sid} draggable={planlar} onDragStart={(e) => { setSurukle(x.sid); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setSurukle(null); setHedef(null); }}
              className={cn("relative grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2.5 overflow-hidden rounded-2xl bg-card py-3 pr-3 pl-4 shadow-kabarik-kucuk", planlar && "cursor-grab active:cursor-grabbing", surukle === x.sid && "opacity-50")}>
              <i aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: x.kat }} />
              <GripVertical className="size-[18px] text-[#B5B0A6]" aria-hidden />
              <span className="min-w-0"><Link href={`/siparis/${x.sid}`} className="block truncate font-medium hover:underline"><span className="sayi text-primary">{x.no}</span> · {x.ad}</Link>
                <span className="block truncate t-yan">{[x.il, x.sevk ? `sevk ${gunAd(x.sevk)}` : x.asama === "uretim" ? "üretimde" : "sevk günü yok", x.hazir].filter(Boolean).join(" · ")}</span></span>
              {planlar && x.mid ? <Islem gorunum="koyu" className="h-8 px-3" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad} için ekip ve sahaya çıkış günü.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden />Ekip Ata</Islem> : null}
            </li>
          ))}
          {!bekleyen.length ? <li className="rounded-2xl border border-dashed border-[#CFCAC0] px-4 py-6 text-center t-yan">Ekip bekleyen iş yok.</li> : null}
        </ul>
        {planlar && bekleyen.length ? <p className="mt-3 t-kucuk">Kartı tutup bir ekibin üstüne bırak; iş o ekibin sırasına eklenir. Gün sonra Ekip Ata&apos;dan ya da Sevk ve Montaj Planı&apos;ndan verilir.</p> : null}
      </section>

      <section aria-label="Ekipler">
        <h2 className="mb-2 flex items-baseline gap-2 font-medium">Ekipler<span className="t-kucuk font-normal">her ekibin arkasında sıradaki işleri</span></h2>
        <div className="grid gap-3 md:grid-cols-2">
          {ekipler.map((e) => {
            const I = isler.filter((x) => x.ekipId === e.id).sort((a, b) => (a.sahada ? 0 : 1) - (b.sahada ? 0 : 1) || (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999"));
            const saha = I.find((x) => x.sahada && x.asama === "montaj"), ilk = I.find((x) => !x.sahada);
            const [durum, renk] = saha ? [`Sahada · ${gunFark(bugun, saha.sahada!) + 1}. gün`, "bg-done-soft text-done"]
              : ilk?.randevu === bugun ? ["Bugün yola çıkıyor", "bg-[#FFE9E0] text-[#B93A0C]"]
              : ilk?.randevu && gunFark(ilk.randevu, bugun) === 1 ? ["Yarın yola çıkıyor", "bg-[#FFE9E0] text-[#B93A0C]"]
              : I.length ? [`Sırada ${I.length} iş`, "bg-navy-soft text-foreground"] : ["Boşta", "bg-tile text-muted-foreground"];
            return (
              <article key={e.id} aria-label={e.ad} onDragOver={(ev) => { if (surukle !== null) { ev.preventDefault(); setHedef(e.id); } }} onDragLeave={() => setHedef(null)} onDrop={(ev) => { ev.preventDefault(); birak(e); }}
                className={cn("overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk transition-shadow", hedef === e.id && "ring-2 ring-navy")}>
                <header className="flex items-center gap-2.5 px-4 py-3">
                  <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-navy text-xs font-semibold text-white">{e.ad.replace(/^Ekip\s*/i, "E").replace(/^Taşeron\s*/i, "T").slice(0, 3)}</span>
                  <span className="min-w-0"><b className="block truncate font-medium">{e.ad}</b><span className="t-kucuk">{e.il ?? "Merkez"}</span></span>
                  <span className={cn("ml-auto inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium whitespace-nowrap", renk)}>{durum}</span>
                </header>
                <ol>
                  {I.map((x, i) => (
                    <li key={x.sid} draggable={planlar && !x.sahada} onDragStart={() => setSurukle(x.sid)} onDragEnd={() => { setSurukle(null); setHedef(null); }}
                      className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-[#ECE9E3] px-4 py-2">
                      <span className="sayi text-sm text-muted-foreground">{i + 1}</span>
                      <span className="min-w-0"><Link href={`/siparis/${x.sid}`} className="block truncate font-medium hover:underline">{x.ad} <span className="font-normal text-muted-foreground">· {x.il}</span></Link>
                        <span className="block truncate t-yan"><span className="sayi text-primary">{x.no}</span> · {x.sahada ? `sahada ${gunAd(x.sahada)}'den beri` : x.randevu ? `${gunAd(x.randevu)}${x.bitis && x.bitis !== x.randevu ? ` – ${gunAd(x.bitis)}` : ""}` : "gün yok"}{x.asama !== "montaj" ? ` · ${DURUM[x.asama] ?? x.asama}` : ""}</span>
                        <span className="mt-1 flex items-center gap-1">
                        <Link href={`/siparis/${x.sid}#foto`} title="Fotoğraf ve tutanak" aria-label={`${x.no} fotoğraf ve tutanak`} className="grid size-7 place-items-center rounded-lg bg-tile text-muted-foreground hover:bg-navy-soft hover:text-foreground"><Camera className="size-4" aria-hidden /></Link>
                        {planlar && x.mid ? <Islem gorunum="ikincil" className="size-7 rounded-lg px-0 shadow-none" baslik="Montaj Masrafı" aciklama={`${x.no} · işe bağlı masraf. Yalnız yönetici ve montaj sorumlusu görür.`}
                          alanlar={[{ k: "tur", etiket: "Masraf Türü", tip: "select", zorunlu: true, secenek: MASRAF }, { k: "tutar", etiket: "Tutar (TL)", zorunlu: true }, { k: "tarih", etiket: "Tarih", tip: "date", ilk: bugun }, { k: "aciklama", etiket: "Açıklama" }]} islem={montajMasraf.bind(null, x.mid)}><Receipt aria-hidden /><span className="sr-only">{x.no} masraf ekle</span></Islem> : null}
                        {planlar && !x.sahada && x.mid ? <Islem gorunum="ikincil" className="size-7 rounded-lg px-0 shadow-none" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad}: ekibi ya da sahaya çıkış gününü değiştir.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden /><span className="sr-only">{x.no} ekibini değiştir</span></Islem> : null}
                        </span></span>
                      <span className="flex items-center">
                        {kapatir && x.asama === "montaj" && x.sahada ? <Islem gorunum="yesil" className="h-8 px-3" baslik="Montajı Bitir" aciklama={`${x.no} teslim edildi olarak kapanır ve hakedişe düşer. Teslim tutanağı kapanışı engellemez; fotoğraf düğmesinden yüklenir.`} alanlar={[{ k: "ta", etiket: "Teslim Alan Kişi", zorunlu: true }]} onay="Montajı Kapat" islem={montajKapat.bind(null, x.sid)}><CheckCheck aria-hidden />Bitir</Islem>
                          : kapatir && x.asama === "montaj" && x === ilk ? <Islem gorunum="ikincil" className="h-8 px-3" baslik="Sahaya Çıkar" aciklama={`${x.no} · ${e.ad} montaja başlıyor olarak işaretlenir.`} alanlar={[{ k: "gun", etiket: "Sahaya Çıkış Günü", tip: "date", ilk: bugun }]} onay="Sahaya Çıkar" islem={montajSahaya.bind(null, x.sid)}><Truck aria-hidden />Sahaya Çıkar</Islem>
                          : x.asama === "montaj" ? <span className="px-1 t-kucuk">sırada</span> : null}
                      </span>
                    </li>
                  ))}
                  {!I.length ? <li className="border-t border-[#ECE9E3] bg-[repeating-linear-gradient(135deg,#FAF9F6_0_8px,#F5F3EE_8px_16px)] px-4 py-3.5 text-center t-yan">{planlar ? "İşi buraya sürükle" : "Atanmış iş yok"}</li> : null}
                </ol>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

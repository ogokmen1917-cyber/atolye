"use client";
// Montaj panosu: ekranın üçte ikisi ekip bekleyen işler (süzgeçli liste), üçte biri ekipler.
// İş satırı bir ekibin üstüne sürüklenince o ekibe atanır; randevu günü varsa korunur. Telefonda ve klavyede Ekip Ata düğmesi.
// Ekip kartı sade: sahadaki ya da sıradaki ilk iş ve işlemi; kalan işler "+N iş daha" ile açılır.
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCheck, ChevronDown, GripVertical, Receipt, Search, Truck, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { Islem, type Alan } from "@/components/islem";
import { Etiket, type Ton } from "@/components/parca";
import { montajEkipAta, montajKapat, montajMasraf, montajSahaya } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type PIs = { sid: number; mid: number | null; no: string; ad: string; il: string; kat: string; asama: string; ekipId: number | null; randevu: string | null; bitis: string | null; sahada: string | null; sevk: string | null; hazir: string };
export type PEkip = { id: number; ad: string; il: string | null };
const MASRAF: [string, string][] = ["Yakıt", "Konaklama", "Yemek", "Malzeme", "Diğer"].map((x) => [x, x]);
const DURUM: Record<string, [string, Ton]> = { uretim: ["Üretimde", "gri"], sevk: ["Sevk bekliyor", "mavi"], montaj: ["Malzeme gitti", "yesil"] };
const gunAd = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const gunFark = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
const SUZ = [["hepsi", "Tümü"], ["montaj", "Malzeme gitti"], ["sevk", "Sevk bekliyor"], ["uretim", "Üretimde"]] as const;
const GOSTER = 3;

export function MontajPano({ isler, ekipler, bugun, planlar, kapatir }: { isler: PIs[]; ekipler: PEkip[]; bugun: string; planlar: boolean; kapatir: boolean }) {
  const router = useRouter();
  const [surukle, setSurukle] = useState<number | null>(null);
  const [hedef, setHedef] = useState<number | null>(null);
  const [suz, setSuz] = useState<(typeof SUZ)[number][0]>("hepsi");
  const [il, setIl] = useState("");
  const [q, setQ] = useState("");
  const [acikEkip, setAcikEkip] = useState<Set<number>>(new Set());
  const [, baslat] = useTransition();

  const bekleyenHepsi = useMemo(() => isler.filter((x) => !x.ekipId).sort((a, b) =>
    ["montaj", "sevk", "uretim"].indexOf(a.asama) - ["montaj", "sevk", "uretim"].indexOf(b.asama) || (a.sevk ?? "9999").localeCompare(b.sevk ?? "9999") || a.il.localeCompare(b.il, "tr")), [isler]);
  const iller = useMemo(() => [...new Set(bekleyenHepsi.map((x) => x.il))].sort((a, b) => a.localeCompare(b, "tr")), [bekleyenHepsi]);
  const sayi = (a: string) => bekleyenHepsi.filter((x) => a === "hepsi" || x.asama === a).length;
  const aranan = q.trim().toLocaleLowerCase("tr");
  const bekleyen = bekleyenHepsi.filter((x) => (suz === "hepsi" || x.asama === suz) && (!il || x.il === il) && (!aranan || `${x.no} ${x.ad} ${x.il}`.toLocaleLowerCase("tr").includes(aranan)));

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
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(320px,1fr)]">
      <section aria-label="Ekip bekleyen işler" className="min-w-0">
        <header className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="mr-1 flex items-center gap-2 text-base font-semibold">Ekip Bekleyen İşler<span className="sayi inline-flex h-6 items-center rounded-lg bg-late-soft px-2 text-sm font-medium text-late">{bekleyenHepsi.length}</span></h2>
          <div className="anahtar ml-auto max-md:order-3 max-md:ml-0 max-md:w-full max-md:overflow-x-auto" role="group" aria-label="Duruma göre süz">
            {SUZ.map(([k, ad]) => (
              <button key={k} type="button" aria-pressed={suz === k} onClick={() => setSuz(k)} className="anahtar-oge whitespace-nowrap" aria-current={suz === k ? "true" : undefined}>
                {ad}<span className="sayi text-xs opacity-70">{sayi(k)}</span>
              </button>
            ))}
          </div>
        </header>
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">İş ara</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="SIP, istasyon ya da il ara" className="h-10 w-full rounded-xl bg-yuz pr-9 pl-9 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
            {q ? <button type="button" onClick={() => setQ("")} aria-label="Aramayı temizle" className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-tile"><X className="size-4" aria-hidden /></button> : null}
          </label>
          <label className="sr-only" htmlFor="montaj-il">İl</label>
          <select id="montaj-il" value={il} onChange={(e) => setIl(e.target.value)} className="h-10 rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm">
            <option value="">Bütün iller</option>
            {iller.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          <div className="grid grid-cols-[18px_minmax(0,1fr)_auto] gap-3 border-b border-[#E7E4DD] px-4 py-2 t-yan md:grid-cols-[18px_minmax(0,2fr)_minmax(90px,1fr)_minmax(110px,1fr)_auto]" aria-hidden>
            <span /><span>İş</span><span className="max-md:hidden">İl</span><span className="max-md:hidden">Durum</span><span />
          </div>
          <ul className="max-h-[68dvh] overflow-y-auto">
            {bekleyen.map((x) => {
              const [dAd, dTon] = DURUM[x.asama] ?? [x.asama, "gri" as Ton];
              return (
                <li key={x.sid} draggable={planlar} onDragStart={(e) => { setSurukle(x.sid); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setSurukle(null); setHedef(null); }}
                  className={cn("relative grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-3 border-b border-[#F1EFEA] py-2.5 pr-3 pl-4 last:border-0 hover:bg-[#FAF9F6] md:grid-cols-[18px_minmax(0,2fr)_minmax(90px,1fr)_minmax(110px,1fr)_auto]", planlar && "cursor-grab active:cursor-grabbing", surukle === x.sid && "opacity-40")}>
                  <i aria-hidden className="absolute inset-y-1.5 left-0 w-1 rounded-r" style={{ background: x.kat }} />
                  <GripVertical className="size-[18px] text-[#B5B0A6]" aria-hidden />
                  <span className="min-w-0">
                    <Link href={`/siparis/${x.sid}`} className="block truncate font-medium hover:underline" draggable={false}><span className="sayi text-primary">{x.no}</span> · {x.ad}</Link>
                    <span className="block truncate t-yan md:hidden">{x.il} · {dAd}{x.sevk ? ` · sevk ${gunAd(x.sevk)}` : ""}</span>
                  </span>
                  <span className="truncate text-sm max-md:hidden">{x.il}</span>
                  <span className="min-w-0 max-md:hidden">
                    <Etiket ton={dTon}>{dAd}</Etiket>
                    <span className="mt-0.5 block truncate t-yan">{[x.sevk ? `sevk ${gunAd(x.sevk)}` : x.asama === "sevk" ? "sevk günü yok" : "", x.asama !== "montaj" ? x.hazir : ""].filter(Boolean).join(" · ") || "\u00a0"}</span>
                  </span>
                  {planlar && x.mid ? <Islem gorunum="koyu" className="h-8 px-3" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad} için ekip ve sahaya çıkış günü.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden /><span className="max-sm:sr-only">Ekip Ata</span></Islem> : <span />}
                </li>
              );
            })}
            {!bekleyen.length ? <li className="px-4 py-8 text-center t-yan">{bekleyenHepsi.length ? "Bu süzgeçte iş yok." : "Ekip bekleyen iş yok."}</li> : null}
          </ul>
        </div>
        {planlar && bekleyenHepsi.length ? <p className="mt-2 t-kucuk">Satırı tutup sağdaki bir ekibin üstüne bırak; iş o ekibin sırasına eklenir. Gün sonra Ekip Ata&apos;dan ya da Sevk ve Montaj Planı&apos;ndan verilir.</p> : null}
      </section>

      <section aria-label="Ekipler" className="min-w-0 lg:sticky lg:top-24">
        <h2 className="mb-3 flex items-baseline gap-2 text-base font-semibold">Ekipler<span className="t-kucuk font-normal">işi ekibin üstüne bırak</span></h2>
        <div className="grid gap-2.5 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:pr-1">
          {ekipler.map((e) => {
            const I = isler.filter((x) => x.ekipId === e.id).sort((a, b) => (a.sahada ? 0 : 1) - (b.sahada ? 0 : 1) || (a.randevu ?? "9999").localeCompare(b.randevu ?? "9999"));
            const saha = I.find((x) => x.sahada && x.asama === "montaj"), ilk = I.find((x) => !x.sahada);
            const [durum, renk]: [string, Ton] = saha ? [`Sahada · ${gunFark(bugun, saha.sahada!) + 1}. gün`, "yesil"]
              : ilk?.randevu === bugun ? ["Bugün yola çıkıyor", "turuncu"]
              : ilk?.randevu && gunFark(ilk.randevu, bugun) === 1 ? ["Yarın yola çıkıyor", "turuncu"]
              : I.length ? [`Sırada ${I.length} iş`, "mavi"] : ["Boşta", "gri"];
            const acik = acikEkip.has(e.id), G = acik ? I : I.slice(0, GOSTER);
            return (
              <article key={e.id} aria-label={e.ad} onDragOver={(ev) => { if (surukle !== null) { ev.preventDefault(); setHedef(e.id); } }} onDragLeave={() => setHedef(null)} onDrop={(ev) => { ev.preventDefault(); birak(e); }}
                className={cn("overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk transition-shadow", hedef === e.id && "ring-2 ring-navy", surukle !== null && hedef !== e.id && "ring-1 ring-[#CFCAC0]")}>
                <header className="flex items-center gap-2.5 px-3.5 py-2.5">
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-navy text-xs font-semibold text-white">{e.ad.replace(/^Ekip\s*/i, "E").replace(/^Taşeron\s*/i, "T").slice(0, 3)}</span>
                  <span className="min-w-0"><b className="block truncate text-sm font-medium">{e.ad}</b><span className="t-kucuk">{e.il ?? "Merkez"}</span></span>
                  <span className="ml-auto shrink-0"><Etiket ton={renk}>{durum}</Etiket></span>
                </header>
                {I.length ? (
                  <ol className="border-t border-[#E7E4DD]">
                    {G.map((x, i) => (
                      <li key={x.sid} draggable={planlar && !x.sahada} onDragStart={() => setSurukle(x.sid)} onDragEnd={() => { setSurukle(null); setHedef(null); }}
                        className="grid grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[#F1EFEA] px-3.5 py-2 last:border-0">
                        <span className="sayi text-xs text-muted-foreground">{i + 1}</span>
                        <span className="min-w-0">
                          <Link href={`/siparis/${x.sid}`} className="block truncate text-sm font-medium hover:underline"><span className="sayi text-primary">{x.no}</span> · {x.ad}</Link>
                          <span className="block truncate t-kucuk">{x.il} · {x.sahada ? `sahada ${gunAd(x.sahada)}'den beri` : x.randevu ? `${gunAd(x.randevu)}${x.bitis && x.bitis !== x.randevu ? ` – ${gunAd(x.bitis)}` : ""}` : "gün yok"}{x.asama !== "montaj" ? ` · ${DURUM[x.asama]?.[0] ?? x.asama}` : ""}</span>
                        </span>
                        <span className="flex items-center gap-1">
                          {kapatir && x.asama === "montaj" && x.sahada ? <Islem gorunum="yesil" className="h-8 px-2.5" baslik="Montajı Bitir" aciklama={`${x.no} teslim edildi olarak kapanır ve hakedişe düşer. Teslim tutanağı kapanışı engellemez; fotoğraf düğmesinden yüklenir.`} alanlar={[{ k: "ta", etiket: "Teslim Alan Kişi", zorunlu: true }]} onay="Montajı Kapat" islem={montajKapat.bind(null, x.sid)}><CheckCheck aria-hidden />Bitir</Islem>
                            : kapatir && x.asama === "montaj" && x === ilk ? <Islem gorunum="ikincil" className="h-8 px-2.5" baslik="Sahaya Çıkar" aciklama={`${x.no} · ${e.ad} montaja başlıyor olarak işaretlenir.`} alanlar={[{ k: "gun", etiket: "Sahaya Çıkış Günü", tip: "date", ilk: bugun }]} onay="Sahaya Çıkar" islem={montajSahaya.bind(null, x.sid)}><Truck aria-hidden />Sahaya Çıkar</Islem> : null}
                          <details className="relative">
                            <summary aria-label={`${x.no} diğer işlemler`} className="grid size-8 cursor-pointer list-none place-items-center rounded-lg text-muted-foreground hover:bg-tile [&::-webkit-details-marker]:hidden"><ChevronDown className="size-4" aria-hidden /></summary>
                            <div className="absolute right-0 z-20 mt-1 grid w-48 gap-1 rounded-xl bg-card p-1.5 shadow-kabarik">
                              <Link href={`/siparis/${x.sid}#foto`} className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm hover:bg-tile"><Camera className="size-4" aria-hidden />Fotoğraf ve tutanak</Link>
                              {planlar && x.mid ? <Islem gorunum="ikincil" className="h-9 justify-start px-2 shadow-none" baslik="Montaj Masrafı" aciklama={`${x.no} · işe bağlı masraf. Yalnız yönetici ve montaj sorumlusu görür.`}
                                alanlar={[{ k: "tur", etiket: "Masraf Türü", tip: "select", zorunlu: true, secenek: MASRAF }, { k: "tutar", etiket: "Tutar (TL)", zorunlu: true }, { k: "tarih", etiket: "Tarih", tip: "date", ilk: bugun }, { k: "aciklama", etiket: "Açıklama" }]} islem={montajMasraf.bind(null, x.mid)}><Receipt aria-hidden />Masraf ekle</Islem> : null}
                              {planlar && !x.sahada && x.mid ? <Islem gorunum="ikincil" className="h-9 justify-start px-2 shadow-none" baslik="Montaj Ekibi" aciklama={`${x.no} · ${x.ad}: ekibi ya da sahaya çıkış gününü değiştir.`} alanlar={ekipAlan(x)} islem={montajEkipAta.bind(null, x.sid)}><UserPlus aria-hidden />Ekibi ya da günü değiştir</Islem> : null}
                            </div>
                          </details>
                        </span>
                      </li>
                    ))}
                    {I.length > GOSTER ? (
                      <li><button type="button" onClick={() => setAcikEkip((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; })} className="h-9 w-full text-sm font-medium text-navy hover:bg-[#FAF9F6]">
                        {acik ? "Daha az göster" : `+${I.length - GOSTER} iş daha`}</button></li>
                    ) : null}
                  </ol>
                ) : <p className="border-t border-[#E7E4DD] bg-[repeating-linear-gradient(135deg,#FAF9F7_0_8px,#F5F3EE_8px_16px)] px-4 py-3 text-center t-kucuk">{planlar ? "İşi buraya sürükle" : "Atanmış iş yok"}</p>}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

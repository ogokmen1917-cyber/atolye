"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { montajZiyaret } from "@/lib/montaj-islem";
import { cn } from "@/lib/utils";

export type ZKalem = { id: number; kod: string; ad: string; miktar: number; takilan: number };
type Alan = "takilan" | "hasarli" | "gelmeyen";
const ALAN: [Alan, string, string][] = [["takilan", "Takıldı", "text-done"], ["hasarli", "Hasarlı", "text-late"], ["gelmeyen", "Gelmedi", "text-warn"]];

/** Artı ve eksi düğmeli adet kutusu; eldivenle de basılacak boyda. */
function Adet({ etiket, deger, en, renk, degis }: { etiket: string; deger: number; en: number; renk: string; degis: (n: number) => void }) {
  const D = "grid size-11 shrink-0 place-items-center rounded-md border border-border bg-card outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-35";
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={cn("text-sm font-medium", deger > 0 && renk)}>{etiket}</span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={D} disabled={deger <= 0} onClick={() => degis(deger - 1)} aria-label={`${etiket} azalt`}><Minus className="size-4" aria-hidden /></button>
        <output className={cn("sayi w-10 text-center text-lg font-semibold", deger > 0 ? renk : "text-muted-foreground")} aria-label={`${etiket} adedi`}>{deger}</output>
        <button type="button" className={D} disabled={deger >= en} onClick={() => degis(deger + 1)} aria-label={`${etiket} artır`}><Plus className="size-4" aria-hidden /></button>
      </div>
    </div>
  );
}

type SaatK = "cikis" | "baslama" | "bitis" | "donus";
const SAATLER: [SaatK, string][] = [["cikis", "Yola Çıkış"], ["baslama", "İşe Başlama"], ["bitis", "Bitiş"], ["donus", "Dönüş"]];
const GIRIS = "h-11 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy";
const simdi = () => new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Istanbul" });

export function ZiyaretForm({ sid, bugun, kalemler, araclar = [], ilkArac = null, ilkKisi = null }: { sid: number; bugun: string; kalemler: ZKalem[]; araclar?: { id: number; ad: string }[]; ilkArac?: number | null; ilkKisi?: number | null }) {
  const router = useRouter();
  const [gun, setGun] = useState(bugun), [notu, setNotu] = useState(""), [bosSebep, setBosSebep] = useState("");
  const [A, setA] = useState<Record<number, Record<Alan, number>>>(() => Object.fromEntries(kalemler.map((k) => [k.id, { takilan: 0, hasarli: 0, gelmeyen: 0 }])));
  const [arac, setArac] = useState(ilkArac ? String(ilkArac) : ""), [kisi, setKisi] = useState(ilkKisi ?? 0);
  const [saat, setSaat] = useState<Record<SaatK, string>>({ cikis: "", baslama: "", bitis: "", donus: "" });
  const [bekliyor, gecis] = useTransition();
  const islem = useRef(crypto.randomUUID());
  const kalan = (k: ZKalem) => Math.max(0, k.miktar - k.takilan);
  const yaz = (k: ZKalem, a: Alan, n: number) => setA((o) => ({ ...o, [k.id]: { ...o[k.id], [a]: Math.max(0, Math.min(n, kalan(k))) } }));
  const acik = kalemler.filter((k) => kalan(k) > 0), bitmis = kalemler.length - acik.length;
  const dolu = acik.some((k) => A[k.id].takilan + A[k.id].hasarli + A[k.id].gelmeyen > 0);

  const kaydet = () => gecis(async () => {
    const r = await montajZiyaret(sid, gun, notu, acik.map((k) => ({ kalem: k.id, ...A[k.id] })), islem.current, { arac, kisi: kisi ? String(kisi) : "", ...saat, bosSebep: dolu ? "" : bosSebep });
    if (r.hata) { toast.error(r.hata); return; }
    toast.success(r.mesaj ?? "Ziyaret yazıldı");
    router.push(`/siparis/${sid}#ziyaret`); router.refresh();
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); kaydet(); }} className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
        <label className="grid grid-cols-1 gap-1 text-sm font-medium">Ziyaret Günü<input type="date" value={gun} max={bugun} onChange={(e) => setGun(e.target.value)} required className="h-11 rounded-md border border-input bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy" /></label>
        <button type="button" onClick={() => setA(Object.fromEntries(kalemler.map((k) => [k.id, { takilan: kalan(k), hasarli: 0, gelmeyen: 0 }])))} className="dugme flex items-center gap-2 rounded-md border border-border px-3.5 hover:bg-tile"><Check className="size-4" aria-hidden />Kalanların Hepsi Takıldı</button>
      </div>
      <fieldset className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
        <legend className="float-left mb-3 w-full text-sm font-medium">Araç, Ekip ve Saatler <span className="font-normal text-muted-foreground">· isteğe bağlı, iş özetine yazılır</span></legend>
        <div className="grid grid-cols-1 clear-both gap-3 sm:grid-cols-2">
          <label className="grid grid-cols-1 gap-1 text-sm font-medium">Araç
            <select value={arac} onChange={(e) => setArac(e.target.value)} className={GIRIS}>
              <option value="">Araç seçilmedi</option>
              {araclar.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
            </select>
          </label>
          <Adet etiket="Kaç Kişi" renk="text-foreground" deger={kisi} en={30} degis={setKisi} />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          {SAATLER.map(([k, ad]) => (
            <div key={k} className="grid grid-cols-1 gap-1">
              <label htmlFor={`saat-${k}`} className="text-sm font-medium">{ad}</label>
              <div className="flex gap-1.5">
                <input id={`saat-${k}`} type="time" value={saat[k]} onChange={(e) => setSaat((o) => ({ ...o, [k]: e.target.value }))} className={cn(GIRIS, "min-w-0 flex-1 px-2")} />
                <button type="button" onClick={() => setSaat((o) => ({ ...o, [k]: simdi() }))} title="Şimdiki saati yaz" aria-label={`${ad}: şimdiki saati yaz`} className="grid size-11 shrink-0 place-items-center rounded-md border border-border hover:bg-tile"><Clock className="size-4" aria-hidden /></button>
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      {bitmis ? <p className="t-yan">{bitmis} kalem önceki ziyaretlerde tamamlandı; burada görünmez.</p> : null}
      {!acik.length ? <p className="rounded-2xl bg-card p-4 text-sm shadow-kabarik-kucuk">Bütün kalemler takılmış. Siparişe dönüp işi kapatabilirsin.</p> : null}
      <ul className="space-y-3">
        {acik.map((k) => (
          <li key={k.id} className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <p className="min-w-0"><span className="block truncate text-base font-medium">{k.ad}</span><span className="sayi t-kucuk">{k.kod}</span></p>
              <p className="shrink-0 text-right text-sm"><span className="sayi font-semibold">{kalan(k)}</span> kaldı<span className="block t-kucuk">sipariş {k.miktar}{k.takilan ? `, takılan ${k.takilan}` : ""}</span></p>
            </div>
            <div className="space-y-2">
              {ALAN.map(([a, etiket, renk]) => <Adet key={a} etiket={etiket} renk={renk} deger={A[k.id][a]} en={kalan(k)} degis={(n) => yaz(k, a, n)} />)}
            </div>
            {A[k.id].hasarli > 0 ? <p className="mt-2 text-sm text-late">Hasarlı {A[k.id].hasarli} adet için yedek parça üretime düşer.</p> : null}
          </li>
        ))}
      </ul>
      {!dolu ? <label className="grid grid-cols-1 gap-1 rounded-2xl bg-card p-4 text-sm font-medium shadow-kabarik-kucuk">İş Yapılamadıysa Sebebi
        <select value={bosSebep} onChange={(e) => setBosSebep(e.target.value)} className={GIRIS}>
          <option value="">Seç (adet yazdıysan gerekmez)</option>
          {["Yeri hazır değildi", "Bayi ya da yetkili yoktu", "Malzeme eksik geldi", "Hava koşulları", "Araç ya da ekipman sorunu", "Diğer (nota yaz)"].map((s) => <option key={s}>{s}</option>)}
        </select>
        <span className="font-normal text-muted-foreground">Hiçbir şey takılamadıysa sebebi seç; ziyaret boşa giden sefer olarak yazılır.</span>
      </label> : null}
      <label className="grid grid-cols-1 gap-1 rounded-2xl bg-card p-4 text-sm font-medium shadow-kabarik-kucuk">Not
        <textarea value={notu} onChange={(e) => setNotu(e.target.value)} maxLength={1000} rows={3} placeholder="ör. Totem ayağı için beton bekleniyor" className="rounded-md border border-input bg-background px-3 py-2 text-base font-normal outline-none focus-visible:ring-2 focus-visible:ring-navy" />
      </label>
      <div className="sticky bottom-20 z-10 md:bottom-4">
        <button type="submit" disabled={(!dolu && !bosSebep) || bekliyor} aria-busy={bekliyor} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-base font-medium text-primary-foreground shadow-kabarik outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40">{bekliyor ? "Kaydediliyor" : "Ziyareti Kaydet"}</button>
      </div>
    </form>
  );
}

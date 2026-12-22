"use client";
// Haftalık mesai tablosu: üstte iş seçilir, o işe verilen saatler kişi ve gün gün yazılır. Yalnız değişen kutular gönderilir.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KisiAdi } from "@/components/ik";
import { saatOku, sayiYaz, type KisaKisi, type Mesai } from "@/lib/ik";
import { mesaiYaz } from "@/lib/ik-islem";
import { cn } from "@/lib/utils";

type Degisen = { k: string; hata: true } | { k: string; personel: number; gun: string; saat: number; siparis: number | null };

export function MesaiMasa({ kisiler, gunler, gunAd, mesai, isler, bugun, ik }: { kisiler: KisaKisi[]; gunler: string[]; gunAd: string[]; mesai: Mesai[]; isler: { id: number; ad: string }[]; bugun: string; ik: boolean }) {
  const router = useRouter();
  const [is, setIs] = useState(0), [y, setY] = useState<Record<string, string>>({}), [no, setNo] = useState(() => crypto.randomUUID()), [bekliyor, baslat] = useTransition();
  const kayit = (p: number, g: string) => mesai.find((m) => m.personel_id === p && m.gun === g && (m.siparis_id ?? 0) === is);
  const anahtar = (p: number, g: string) => `${is}|${p}|${g}`;
  const degisen = Object.entries(y).flatMap(([k, v]): Degisen[] => { const [i, p, g] = k.split("|"); const e = mesai.find((m) => m.personel_id === +p && m.gun === g && (m.siparis_id ?? 0) === +i); const n = saatOku(v); return n === null ? [{ k, hata: true }] : n === Number(e?.saat ?? 0) && e?.durum !== "red" ? [] : [{ k, personel: +p, gun: g, saat: n, siparis: +i || null }]; });
  const hatali = degisen.some((d) => "hata" in d);
  const toplam = (p: number) => { const T = new Map(mesai.filter((m) => m.personel_id === p && m.durum !== "red").map((m) => [`${m.siparis_id ?? 0}|${p}|${m.gun}`, Number(m.saat)])); for (const d of degisen) if (!("hata" in d) && d.personel === p) T.set(d.k, d.saat); return [...T.values()].reduce((a, b) => a + b, 0); };
  const kaydet = () => baslat(async () => {
    const r = await mesaiYaz(degisen.flatMap((d) => ("hata" in d ? [] : [{ personel: d.personel, gun: d.gun, saat: d.saat, siparis: d.siparis }])), no);
    if (r.hata) { toast.error(r.hata); return; }
    toast.success(r.mesaj); setY({}); setNo(crypto.randomUUID()); router.refresh();
  });
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-3">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm"><span className="shrink-0 text-muted-foreground">Hangi İş</span>
          <select value={is} onChange={(e) => setIs(+e.target.value)} className="h-10 min-w-0 flex-1 rounded-[10px] border border-input bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy md:max-w-md md:text-sm"><option value={0}>Genel İş (siparişe bağlı değil)</option>{isler.map((i) => <option key={i.id} value={i.id}>{i.ad}</option>)}</select></label>
        <button type="button" onClick={kaydet} disabled={bekliyor || !degisen.length || hatali} className="h-10 rounded-[10px] bg-navy px-4 text-sm font-medium text-white outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40">{bekliyor ? "Kaydediliyor…" : degisen.length ? `${degisen.length} Kaydı Kaydet` : "Kaydet"}</button>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-sm"><caption className="sr-only">Haftalık mesai saatleri</caption>
        <thead><tr className="border-b border-border t-kucuk"><th scope="col" className="sticky left-0 z-10 bg-card py-2 pl-3 text-left font-normal">Personel</th>{gunler.map((g, i) => <th key={g} scope="col" className={cn("w-[74px] py-2 text-center font-normal", g === bugun && "font-semibold text-foreground")}>{gunAd[i]} <span className="sayi">{+g.slice(8)}</span></th>)}<th scope="col" className="w-20 py-2 pr-4 text-right font-normal">Toplam</th></tr></thead>
        <tbody>{kisiler.map((p) => (
          <tr key={p.id} className="border-b border-border last:border-b-0"><th scope="row" className="sticky left-0 z-10 max-w-[230px] bg-card py-1.5 pr-2 pl-3 text-left font-normal"><KisiAdi ad={p.ad} alt={p.gorev} /></th>
            {gunler.map((g, i) => { const e = kayit(p.id, g), v = y[anahtar(p.id, g)] ?? (e ? sayiYaz(Number(e.saat)) : ""), diger = mesai.filter((m) => m.personel_id === p.id && m.gun === g && m.durum !== "red" && (m.siparis_id ?? 0) !== is).reduce((t, m) => t + Number(m.saat), 0), kilit = g > bugun || (e?.durum === "onayli" && !ik), kotu = saatOku(v) === null; return (
              <td key={g} className={cn("px-1 py-1.5 text-center align-middle", i > 4 && "bg-tile")}>
                <input inputMode="decimal" aria-label={`${p.ad}, ${gunAd[i]} ${+g.slice(8)}`} aria-invalid={kotu || undefined} disabled={kilit} value={v} onChange={(ev) => setY({ ...y, [anahtar(p.id, g)]: ev.target.value })} title={e?.durum === "onayli" ? "Onaylı" : e?.durum === "red" ? "Geri çevrildi" : e ? "Onay bekliyor" : undefined}
                  className={cn("sayi h-10 w-full rounded-[10px] border border-input bg-card text-center text-base outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:border-transparent disabled:bg-transparent md:text-sm", e?.durum === "onayli" && "text-done", e?.durum === "bekliyor" && "text-warn", (kotu || e?.durum === "red") && "border-late text-late")} />
                {diger ? <span className="sayi block text-xs text-muted-foreground" title="Aynı gün diğer işlere">+{sayiYaz(diger)}</span> : null}
              </td>); })}
            <td className="sayi pr-4 text-right">{sayiYaz(toplam(p.id))} sa</td></tr>))}</tbody></table></div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-4 py-3 t-kucuk"><span>Saat yarım adımla yazılır: 2 ya da 2,5.</span><span className="text-warn">Hardal: onay bekliyor</span><span className="text-done">Yeşil: onaylı</span><span className="text-late">Kırmızı: geri çevrildi</span></p>
      {hatali ? <p role="alert" className="border-t border-border px-4 py-3 text-sm text-late">Kırmızı kutudaki saati düzelt: en çok 12, yarım saat adımla.</p> : null}
    </>
  );
}

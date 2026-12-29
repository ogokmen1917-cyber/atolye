"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { eysYukle } from "@/lib/eys-yukle";
import { urunAra, type Sonuc } from "@/lib/islem";
import { cn } from "@/lib/utils";

export type Alan = {
  k: string;
  etiket: string;
  tip?: "text" | "tel" | "date" | "time" | "datetime-local" | "number" | "textarea" | "select" | "olcu" | "urun" | "dosya";
  secenek?: [string, string][];
  zorunlu?: boolean;
  ilk?: string;
  ipucu?: string;
  /** Tarih ve sayı alanında en küçük değer. */
  enAz?: string;
  /** Kutunun altında küçük açıklama. */
  not?: string;
  katalog?: string | null;
  /** Yalnız dosya alanında: yükleneceği yer, ör. "makine/12". */
  yer?: string;
};

const GORUNUM = {
  birincil: "bg-navy text-white hover:bg-navy/85",
  koyu: "bg-navy text-white hover:bg-navy/85",
  yesil: "bg-primary text-primary-foreground hover:bg-primary/85",
  ikincil: "bg-card text-foreground ring-1 ring-border ring-inset hover:bg-tile",
  ikon: "size-9 rounded-md bg-card px-0 text-foreground ring-1 ring-border ring-inset hover:bg-tile [&_svg]:size-[18px]",
  hayalet: "text-done hover:bg-done-soft",
  tehlike: "bg-card text-late ring-1 ring-late/30 ring-inset hover:bg-late-soft",
};
const KUTU = "w-full rounded-xl bg-yuz px-3 text-base shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy md:text-sm";

function Olcu({ k }: { k: string }) {
  const [r, setR] = useState([{ alan: "", g: "", y: "" }]);
  const yaz = (i: number, a: "alan" | "g" | "y", v: string) => setR(r.map((x, j) => (j === i ? { ...x, [a]: v } : x)));
  return (
    <div className="grid gap-2">
      <input type="hidden" name={k} value={JSON.stringify(r)} />
      {r.map((x, i) => (
        <div key={i} className="grid grid-cols-[1fr_84px_84px_40px] gap-2">
          <Input aria-label={`${i + 1}. alan adı`} placeholder="Alan (ör. Vitrin)" value={x.alan} onChange={(e) => yaz(i, "alan", e.target.value)} className="h-11 text-base md:text-sm" />
          <Input aria-label={`${i + 1}. genişlik cm`} placeholder="En cm" inputMode="decimal" value={x.g} onChange={(e) => yaz(i, "g", e.target.value)} className="h-11 text-base md:text-sm" />
          <Input aria-label={`${i + 1}. yükseklik cm`} placeholder="Boy cm" inputMode="decimal" value={x.y} onChange={(e) => yaz(i, "y", e.target.value)} className="h-11 text-base md:text-sm" />
          <Button type="button" variant="ghost" size="icon" aria-label={`${i + 1}. ölçüyü çıkar`} className="size-10 text-muted-foreground" disabled={r.length === 1} onClick={() => setR(r.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
        </div>
      ))}
      <Button type="button" variant="ghost" className="h-9 justify-self-start px-2 text-done" onClick={() => setR([...r, { alan: "", g: "", y: "" }])}><Plus aria-hidden /> Ölçü Ekle</Button>
    </div>
  );
}

function UrunAra({ k, katalog }: { k: string; katalog?: string | null }) {
  const [q, setQ] = useState("");
  const [L, setL] = useState<{ id: number; kod: string; ad: string }[]>([]);
  const [sec, setSec] = useState<{ id: number; kod: string; ad: string } | null>(null);
  const sira = useRef(0);
  useEffect(() => {
    const n = ++sira.current;
    const t = setTimeout(async () => {
      const r = q.trim().length >= 2 ? await urunAra(q, katalog ?? null) : [];
      if (n === sira.current) setL(r);
    }, 250);
    return () => clearTimeout(t);
  }, [q, katalog]);
  return (
    <div className="grid gap-2">
      <input type="hidden" name={k} value={sec?.id ?? ""} />
      {sec ? (
        <p className="flex items-center gap-2 rounded-lg border bg-tile px-3 py-2 text-sm">
          <b className="font-medium text-primary">{sec.kod}</b><span className="min-w-0 flex-1 truncate">{sec.ad}</span>
          <button type="button" className="text-xs underline" onClick={() => setSec(null)}>Değiştir</button>
        </p>
      ) : (
        <>
          <Input aria-label="Ürün ara" placeholder="Kod ya da ürün adı (en az 2 harf)" value={q} onChange={(e) => setQ(e.target.value)} className="h-11 text-base md:text-sm" />
          <ul className="max-h-48 divide-y overflow-y-auto rounded-lg border empty:hidden">
            {L.map((u) => (
              <li key={u.id}><button type="button" className="flex w-full gap-3 px-3 py-2 text-left text-sm hover:bg-accent" onClick={() => setSec(u)}><b className="w-20 shrink-0 font-medium text-primary">{u.kod}</b><span className="min-w-0 flex-1">{u.ad}</span></button></li>
            ))}
          </ul>
          {q.trim().length >= 2 && !L.length ? <p className="t-yan">Uyan ürün yok.</p> : null}
        </>
      )}
    </div>
  );
}

/** Dosya seçilince hemen yüklenir; forma yalnız yolu yazılır. */
function DosyaAlani({ k, yer }: { k: string; yer: string }) {
  const [yol, setYol] = useState(""), [durum, setDurum] = useState("");
  return (
    <div className="grid gap-1.5">
      <input type="hidden" name={k} value={yol} />
      <input id={"i-" + k} type="file" accept="image/*,.pdf,.docx,.xlsx" className={cn(KUTU, "h-11 pt-2.5")} onChange={async (e) => {
        const d = e.target.files?.[0];
        setYol(""); if (!d) { setDurum(""); return; }
        setDurum("Yükleniyor…");
        const r = await eysYukle(yer, d);
        setYol(r.yol ?? ""); setDurum(r.hata ?? "Yüklendi");
      }} />
      {durum ? <p role="status" className={cn("text-xs", yol ? "text-done" : durum === "Yükleniyor…" ? "text-muted-foreground" : "text-late")}>{durum}</p> : null}
    </div>
  );
}

/** Tek işlemlik düğme: basınca pencere açar, alanları toplar, sunucu işlemini çağırır, sonucu bildirir. */
export function Islem({ children, baslik, aciklama, alanlar = [], onay = "Kaydet", islem, gorunum = "ikincil", className, buyuk }: {
  children: React.ReactNode; baslik: string; aciklama?: string; alanlar?: Alan[]; onay?: string;
  islem: (f: Record<string, string>) => Promise<Sonuc>; gorunum?: keyof typeof GORUNUM; className?: string; buyuk?: boolean;
}) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [no, setNo] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, baslat] = useTransition();

  // onSubmit ile gönderilir: form action olsaydı React, hata dönünce de alanları sıfırlar ve yazılan silinirdi.
  function gonder(fd: FormData) {
    const f: Record<string, string> = { islem: no };
    fd.forEach((v, k) => { if (typeof v === "string") f[k] = v; });
    const eksik = alanlar.find((a) => a.zorunlu && !(f[a.k] ?? "").trim());
    if (eksik) { setHata(`${eksik.etiket} gerekli.`); return; }
    setHata("");
    baslat(async () => {
      const r = await islem(f);
      if (r.hata) { setHata(r.hata); return; }
      setAcik(false);
      toast.success(r.mesaj ?? "Kaydedildi");
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" onClick={() => { setNo(crypto.randomUUID()); setHata(""); setAcik(true); }}
        className={cn("inline-flex shrink-0 items-center justify-center gap-2 rounded-md px-4 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy [&_svg]:size-4", buyuk ? "h-12 px-5" : "h-10", GORUNUM[gorunum], className)}>
        {children}
      </button>
      <Dialog open={acik} onOpenChange={setAcik}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <form onSubmit={(e) => { e.preventDefault(); gonder(new FormData(e.currentTarget)); }} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>{baslik}</DialogTitle>
              {aciklama ? <DialogDescription>{aciklama}</DialogDescription> : null}
            </DialogHeader>
            {hata ? <p role="alert" className="rounded-xl bg-late-soft px-3 py-2 text-sm text-late">{hata}</p> : null}
            {alanlar.map((a) => (
              <div key={a.k} className="grid gap-2">
                <Label htmlFor={"i-" + a.k}>{a.etiket}{a.zorunlu || a.tip === "olcu" || a.tip === "urun" || a.etiket.includes("İsteğe Bağlı") ? "" : " (İsteğe Bağlı)"}</Label>
                {a.tip === "textarea" ? (
                  <textarea id={"i-" + a.k} name={a.k} defaultValue={a.ilk} rows={3} placeholder={a.ipucu} className={cn(KUTU, "py-2")} />
                ) : a.tip === "select" ? (
                  <select id={"i-" + a.k} name={a.k} defaultValue={a.ilk ?? ""} className={cn(KUTU, "h-11")}>
                    {(a.secenek ?? []).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                ) : a.tip === "dosya" ? (
                  <DosyaAlani k={a.k} yer={a.yer ?? ""} />
                ) : a.tip === "olcu" ? (
                  <Olcu k={a.k} />
                ) : a.tip === "urun" ? (
                  <UrunAra k={a.k} katalog={a.katalog} />
                ) : (
                  <Input id={"i-" + a.k} name={a.k} type={a.tip ?? "text"} defaultValue={a.ilk} placeholder={a.ipucu} step={a.tip === "number" ? "any" : undefined} min={a.enAz} className="h-11 text-base md:text-sm" />
                )}
                {a.not ? <p className="t-kucuk">{a.not}</p> : null}
              </div>
            ))}
            <DialogFooter>
              <Button type="button" variant="outline" className="h-10 px-4" onClick={() => setAcik(false)}>Vazgeç</Button>
              <Button type="submit" disabled={bekliyor} className="h-10 px-5">{bekliyor ? "Kaydediliyor…" : onay}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

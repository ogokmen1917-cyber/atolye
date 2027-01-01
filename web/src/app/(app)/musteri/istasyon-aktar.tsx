"use client";
// Müşteriler: OPET/Sunpet aktif istasyon listesini Excel'den 2.0'a aktarma.
// Dosya tarayıcıda okunur, sütunlar başlıklarından bulunur, önizleme gösterilir; onaylanınca tek işlemde yazılır.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { istasyonListesiAktar, type IstasyonSatiri } from "@/lib/islem";

const kucuk = (s: unknown) => String(s ?? "").toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").trim();
// Başlık eşleştirme: ilk uyan sütun alınır. "bayi kodu" ad sütunu sayılmaz.
const SUTUN: [keyof IstasyonSatiri, (h: string) => boolean][] = [
  ["uhk", (h) => /uhk|^kodu?$|istasyon kod/.test(h)],  // yalnız "Kod" yazan sütun da UHK kodu sayılır
  ["bayi_kodu", (h) => /bayi kod|bayi no/.test(h)],
  ["ad", (h) => /(istasyon|bayi) ad|unvan|^ad$|^bayi$|^istasyon$/.test(h) && !/kod|adres/.test(h)],
  ["adres", (h) => /adres/.test(h)],
  ["ilce", (h) => /ilce/.test(h)],
  ["il", (h) => /^il$|^sehir$|^il /.test(h)],
  ["tip", (h) => /tip|marka/.test(h)],
];

export function oku(tablo: unknown[][]): { satirlar: IstasyonSatiri[]; hata?: string } {
  for (let r = 0; r < Math.min(tablo.length, 15); r++) {
    const bas = (tablo[r] ?? []).map(kucuk), yer: Partial<Record<keyof IstasyonSatiri, number>> = {};
    for (const [k, uy] of SUTUN) { const j = bas.findIndex((h, i) => h && uy(h) && !Object.values(yer).includes(i)); if (j >= 0) yer[k] = j; }
    if (yer.ad == null || (yer.uhk == null && yer.il == null)) continue;
    const al = (row: unknown[], k: keyof IstasyonSatiri) => { const v = yer[k] == null ? "" : row[yer[k]!]; return v == null ? "" : String(v).replace(/\.0+$/, "").replace(/\s+/g, " ").trim(); };
    const satirlar = tablo.slice(r + 1).filter((row) => row && al(row, "ad")).map((row) => ({ uhk: al(row, "uhk"), bayi_kodu: al(row, "bayi_kodu"), ad: al(row, "ad"), adres: al(row, "adres"), il: al(row, "il"), ilce: al(row, "ilce"), tip: al(row, "tip") }));
    return { satirlar };
  }
  return { satirlar: [], hata: "Başlık satırı bulunamadı. Dosyada “İstasyon Adı” ile “UHK Kodu” ya da “İl” sütunları olmalı." };
}

export function IstasyonAktar() {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [dosya, setDosya] = useState("");
  const [L, setL] = useState<IstasyonSatiri[]>([]);
  const [hata, setHata] = useState("");
  const [islem, setIslem] = useState("");
  const [bekliyor, baslat] = useTransition();
  async function sec(f: File | undefined) {
    setHata(""); setL([]); setDosya(f?.name ?? "");
    if (!f) return;
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const sayfalar = (await readXlsxFile(f)) as unknown as { data: unknown[][] }[];
      const r = oku(sayfalar[0]?.data ?? []);
      if (r.hata) setHata(r.hata); else if (!r.satirlar.length) setHata("Dosyada istasyon satırı yok."); else { setL(r.satirlar); setIslem(crypto.randomUUID()); }
    } catch { setHata("Dosya okunamadı. Excel (.xlsx) dosyası seç."); }
  }
  const tipler = Object.entries(L.reduce<Record<string, number>>((a, x) => { const t = x.tip || "Tip yok"; a[t] = (a[t] ?? 0) + 1; return a; }, {}));
  const kodsuz = L.filter((x) => !x.uhk).length;
  function aktar() {
    baslat(async () => {
      const r = await istasyonListesiAktar(L, islem);
      if (r.hata) { setHata(r.hata); return; }
      toast.success(r.mesaj ?? "Aktarıldı"); setAcik(false); setL([]); setDosya(""); router.refresh();
    });
  }
  return (
    <>
      <Button variant="secondary" className="h-9 px-3.5" onClick={() => setAcik(true)}><FileSpreadsheet aria-hidden />İstasyon Listesi Aktar</Button>
      <Dialog open={acik} onOpenChange={(o) => { if (!bekliyor) setAcik(o); }}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>İstasyon Listesi Aktar</DialogTitle>
            <DialogDescription>OPET ya da Sunpet’in aktif istasyon listesini seç. Kayıtlı istasyonlar UHK kodundan ya da adından bulunur, yalnız boş bilgileri doldurulur; olmayanlar tipine göre OPET ya da SUNPET altına eklenir. Hiçbir kayıt silinmez.</DialogDescription>
          </DialogHeader>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl bg-tile px-4 py-3 shadow-gomuk outline-none focus-within:ring-2 focus-within:ring-navy">
            <Upload className="size-5 shrink-0 text-navy" aria-hidden />
            <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{dosya || "Excel dosyası seç"}</span><span className="block t-kucuk">Sütunlar: UHK Kodu, Bayi Kodu, İstasyon Adı, Adres, İl, İlçe, İstasyon Tipi</span></span>
            <input type="file" accept=".xlsx" className="sr-only" aria-label="İstasyon listesi dosyası" onChange={(e) => sec(e.target.files?.[0])} />
          </label>
          {L.length ? (
            <div className="grid grid-cols-1 gap-3">
              <p className="text-sm"><b className="sayi">{L.length.toLocaleString("tr-TR")}</b> istasyon okundu · {tipler.map(([t, n]) => `${t} ${n.toLocaleString("tr-TR")}`).join(" · ")}{kodsuz ? <span className="text-warn"> · {kodsuz} satırda UHK kodu yok</span> : null}</p>
              <ul className="max-h-48 overflow-y-auto rounded-xl bg-tile text-sm">
                {L.slice(0, 6).map((x, i) => <li key={i} className="border-b border-border/70 px-3 py-2 last:border-0"><span className="block truncate font-medium">{x.ad}</span><span className="block truncate t-kucuk">{[x.uhk && `UHK ${x.uhk}`, x.bayi_kodu && `Bayi ${x.bayi_kodu}`, [x.il, x.ilce].filter(Boolean).join(" / "), x.tip].filter(Boolean).join(" · ")}</span></li>)}
                {L.length > 6 ? <li className="px-3 py-2 t-kucuk">… ve {(L.length - 6).toLocaleString("tr-TR")} istasyon daha</li> : null}
              </ul>
            </div>
          ) : null}
          {hata ? <p role="alert" className="text-sm text-late">{hata}</p> : null}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAcik(false)} disabled={bekliyor}>Vazgeç</Button>
            <Button onClick={aktar} disabled={!L.length || bekliyor}>{bekliyor ? "Aktarılıyor…" : `${L.length ? L.length.toLocaleString("tr-TR") + " İstasyonu " : ""}Aktar`}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

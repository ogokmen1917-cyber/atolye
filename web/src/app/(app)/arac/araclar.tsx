"use client";
// Üç küçük araç: resimlerden PDF, dosyalardan ZIP, ZIP'i açma. Telefonda kameradan çekilen fotoğraflarla da çalışır.
import { useId, useRef, useState } from "react";
import { Download, FileArchive, FileImage, FolderOpen, X } from "lucide-react";
import { toast } from "sonner";
import { boyut, indir, resimdenPdf, zipAc, zipYap, type Parca } from "@/lib/dosya-arac";

const SINIR = 300 * 1024 * 1024;
const ANA = "inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-navy px-4 text-sm font-medium text-white outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-offset-2 disabled:opacity-40 [&_svg]:size-4";
const IKINCI = "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-border bg-card px-4 text-sm font-medium hover:bg-tile has-focus-visible:ring-2 has-focus-visible:ring-navy [&_svg]:size-4";

function Kart({ ikon, baslik, aciklama, children }: { ikon: React.ReactNode; baslik: string; aciklama: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
      <h2 className="flex items-center gap-2 t-bolum [&_svg]:size-5">{ikon}{baslik}</h2>
      <p className="mt-1 mb-3 t-yan">{aciklama}</p>
      {children}
    </section>
  );
}

function Secici({ kabul, etiket, sec }: { kabul?: string; etiket: string; sec: (f: File[]) => void }) {
  const id = useId(), ref = useRef<HTMLInputElement>(null);
  return (
    <label htmlFor={id} className={IKINCI}>
      <FolderOpen aria-hidden />{etiket}
      <input ref={ref} id={id} type="file" multiple accept={kabul} className="sr-only" onChange={(e) => { sec(Array.from(e.target.files ?? [])); if (ref.current) ref.current.value = ""; }} />
    </label>
  );
}

function Liste({ dosyalar, cikar }: { dosyalar: { ad: string; boy: number }[]; cikar?: (i: number) => void }) {
  if (!dosyalar.length) return null;
  return (
    <ul className="mt-3 max-h-56 overflow-y-auto rounded-xl border border-border">
      {dosyalar.map((d, i) => (
        <li key={i} className="flex min-h-11 items-center gap-2 border-b border-border px-3 last:border-0">
          <span className="min-w-0 flex-1 truncate text-sm">{d.ad}</span><span className="sayi shrink-0 t-kucuk">{boyut(d.boy)}</span>
          {cikar ? <button type="button" onClick={() => cikar(i)} aria-label={`${d.ad} dosyasını çıkar`} className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-tile hover:text-foreground"><X className="size-4" aria-hidden /></button> : null}
        </li>
      ))}
    </ul>
  );
}

const sigar = (F: File[]) => { if (F.reduce((a, f) => a + f.size, 0) > SINIR) { toast.error("Toplam boyut 300 MB sınırını aşıyor."); return false; } return true; };

export function Araclar() {
  const [resim, setResim] = useState<File[]>([]), [dosya, setDosya] = useState<File[]>([]), [ic, setIc] = useState<{ ad: string; parcalar: Parca[] } | null>(null);
  const [durum, setDurum] = useState<Record<string, string>>({});
  const calis = async (k: string, is: () => Promise<void>) => {
    setDurum((d) => ({ ...d, [k]: "Hazırlanıyor" }));
    try { await is(); } catch (e) { toast.error(e instanceof Error ? e.message : "İşlem yapılamadı."); } finally { setDurum((d) => ({ ...d, [k]: "" })); }
  };
  const gun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

  return (
    <div className="grid gap-3 lg:grid-cols-3">
      <Kart ikon={<FileImage aria-hidden />} baslik="Resimden PDF" aciklama="Fotoğrafları seç; her biri bir sayfa olacak şekilde tek PDF yapılır. Sıra, seçtiğin sıradır.">
        <Secici kabul="image/*" etiket="Fotoğraf Seç" sec={(F) => { const y = [...resim, ...F.filter((f) => f.type.startsWith("image/"))]; if (sigar(y)) setResim(y); }} />
        <Liste dosyalar={resim.map((f) => ({ ad: f.name, boy: f.size }))} cikar={(i) => setResim(resim.filter((_, j) => j !== i))} />
        <button type="button" disabled={!resim.length || !!durum.pdf} aria-busy={!!durum.pdf} className={`${ANA} mt-3`}
          onClick={() => calis("pdf", async () => { indir(await resimdenPdf(resim, (n) => setDurum((d) => ({ ...d, pdf: `Sayfa ${n} / ${resim.length}` }))), `Fotograflar ${gun}.pdf`); toast.success(`${resim.length} sayfalık PDF indirildi`); setResim([]); })}>
          <Download aria-hidden />{durum.pdf || (resim.length ? `PDF Yap (${resim.length} sayfa)` : "PDF Yap")}
        </button>
      </Kart>

      <Kart ikon={<FileArchive aria-hidden />} baslik="ZIP Yap" aciklama="Birden çok dosyayı tek ZIP dosyasında toplar; e-postayla ya da mesajla tek parça gönderirsin.">
        <Secici etiket="Dosya Seç" sec={(F) => { const y = [...dosya, ...F]; if (sigar(y)) setDosya(y); }} />
        <Liste dosyalar={dosya.map((f) => ({ ad: f.name, boy: f.size }))} cikar={(i) => setDosya(dosya.filter((_, j) => j !== i))} />
        <button type="button" disabled={!dosya.length || !!durum.zip} aria-busy={!!durum.zip} className={`${ANA} mt-3`}
          onClick={() => calis("zip", async () => { indir(await zipYap(await Promise.all(dosya.map(async (f) => ({ ad: f.name, veri: new Uint8Array(await f.arrayBuffer()) })))), `Dosyalar ${gun}.zip`); toast.success(`${dosya.length} dosya tek ZIP oldu`); setDosya([]); })}>
          <Download aria-hidden />{durum.zip || (dosya.length ? `ZIP Yap (${dosya.length} dosya)` : "ZIP Yap")}
        </button>
      </Kart>

      <Kart ikon={<FolderOpen aria-hidden />} baslik="ZIP Aç" aciklama="Gelen bir ZIP dosyasının içindekileri gösterir; istediğini tek tek indirirsin.">
        <Secici kabul=".zip,application/zip" etiket="ZIP Seç" sec={(F) => { const f = F[0]; if (!f || !sigar([f])) return; void calis("ac", async () => { const P = await zipAc(new Uint8Array(await f.arrayBuffer())); if (!P.length) throw new Error("ZIP dosyası boş."); setIc({ ad: f.name, parcalar: P }); }); }} />
        {durum.ac ? <p className="mt-3 t-yan" role="status">Açılıyor</p> : null}
        {ic ? (
          <>
            <p className="mt-3 text-sm font-medium">{ic.ad} · {ic.parcalar.length} dosya</p>
            <ul className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-border">
              {ic.parcalar.map((p, i) => (
                <li key={i} className="flex min-h-11 items-center gap-2 border-b border-border px-3 last:border-0">
                  <span className="min-w-0 flex-1 truncate text-sm">{p.ad}</span><span className="sayi shrink-0 t-kucuk">{boyut(p.veri.length)}</span>
                  <button type="button" onClick={() => indir(new Blob([p.veri as BlobPart]), p.ad)} aria-label={`${p.ad} dosyasını indir`} className="grid size-9 shrink-0 place-items-center rounded-full text-navy hover:bg-tile"><Download className="size-4" aria-hidden /></button>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Kart>
    </div>
  );
}

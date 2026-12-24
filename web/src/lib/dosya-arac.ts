// Tarayıcıda çalışan dosya araçları: ZIP yapma, ZIP açma, resimlerden PDF. Dosyalar sunucuya gitmez;
// kütüphaneler yalnız düğmeye basılınca indirilir.
export type Parca = { ad: string; veri: Uint8Array };

/** Aynı adlı dosyalar birbirini ezmesin: "foto.jpg", "foto (2).jpg". */
export function benzersiz(adlar: string[]): string[] {
  const gor = new Map<string, number>();
  return adlar.map((a) => {
    const ad = a.replace(/[\\/:*?"<>|]+/g, "_").trim() || "dosya", n = (gor.get(ad.toLocaleLowerCase("tr")) ?? 0) + 1;
    gor.set(ad.toLocaleLowerCase("tr"), n);
    if (n === 1) return ad;
    const i = ad.lastIndexOf(".");
    return i > 0 ? `${ad.slice(0, i)} (${n})${ad.slice(i)}` : `${ad} (${n})`;
  });
}

export async function zipYap(parcalar: Parca[]): Promise<Blob> {
  const { zipSync } = await import("fflate");
  const adlar = benzersiz(parcalar.map((p) => p.ad));
  // Resim, PDF ve ZIP zaten sıkışıktır; yeniden sıkıştırmak yalnız zaman alır.
  const z = zipSync(Object.fromEntries(parcalar.map((p, i) => [adlar[i], [p.veri, { level: /\.(jpe?g|png|webp|pdf|zip|mp4)$/i.test(p.ad) ? 0 : 6 }] as [Uint8Array, { level: 0 | 6 }]])));
  return new Blob([z as BlobPart], { type: "application/zip" });
}

/** ZIP içindeki dosyalar. Klasörler ve işletim sisteminin gizli dosyaları atlanır. */
export async function zipAc(veri: Uint8Array): Promise<Parca[]> {
  const { unzipSync } = await import("fflate");
  const ic = unzipSync(veri, { filter: (f) => !f.name.endsWith("/") && !/(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|\._)/.test(f.name) });
  return Object.entries(ic).map(([yol, v]) => ({ ad: yol.split("/").pop() || yol, veri: v }));
}

/** Resmi JPEG'e çevirir (telefon fotoğrafının yönü korunur, en uzun kenar sınırlanır). */
async function jpeg(veri: Blob, max = 2000): Promise<{ veri: Uint8Array; en: number; boy: number }> {
  const bm = await createImageBitmap(veri, { imageOrientation: "from-image" });
  const r = Math.min(1, max / Math.max(bm.width, bm.height)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bm.width * r)); c.height = Math.max(1, Math.round(bm.height * r));
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height);
  const b = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("Resim işlenemedi"))), "image/jpeg", 0.85));
  return { veri: new Uint8Array(await b.arrayBuffer()), en: c.width, boy: c.height };
}

/** Her resim bir A4 sayfaya sığdırılır; yatay resim yatay sayfaya konur. */
export async function resimdenPdf(resimler: Blob[], ilerleme?: (n: number) => void): Promise<Blob> {
  const { PDFDocument } = await import("pdf-lib");
  const pdf = await PDFDocument.create(), K = 595.28, U = 841.89, PAY = 24;
  let n = 0;
  for (const r of resimler) {
    const j = await jpeg(r), yatay = j.en > j.boy, [w, h] = yatay ? [U, K] : [K, U];
    const s = pdf.addPage([w, h]), img = await pdf.embedJpg(j.veri), o = Math.min((w - 2 * PAY) / j.en, (h - 2 * PAY) / j.boy);
    s.drawImage(img, { x: (w - j.en * o) / 2, y: (h - j.boy * o) / 2, width: j.en * o, height: j.boy * o });
    ilerleme?.(++n);
  }
  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}

export function indir(b: Blob, ad: string) {
  const u = URL.createObjectURL(b), a = document.createElement("a");
  a.href = u; a.download = ad; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 10000);
}

export const boyut = (n: number) => (n >= 1048576 ? `${(n / 1048576).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024)).toLocaleString("tr-TR")} KB`);

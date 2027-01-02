// Sevk Planı'nın PDF'i: A4 yatay, başlık her sayfada, satırlar sığdığı kadar. Tarayıcıda üretilir, dışarıya bir şey gitmez.
import type { PDFFont, PDFPage } from "pdf-lib";
import type { PlanBelge } from "@/lib/plan-ortak";

const EN = 841.89, BOY = 595.28, PAY = 36;
// Sütunlar: sevk günü, istasyon, ne gidiyor, ekip, montaj, hazırlık
const SUTUN: [string, number][] = [["Sevk günü", 92], ["İstasyon", 190], ["Ne gidiyor", 232], ["Ekip", 92], ["Montaj", 70], ["Hazırlık", 93.89]];

/** Metni sütuna sığacak satırlara böler; tek kelime sığmazsa harften böler. */
export function satirla(t: string, en: number, olc: (s: string) => number, enCok = 3): string[] {
  const out: string[] = [];
  let s = "";
  for (const k of t.split(/\s+/).filter(Boolean)) {
    if (olc(s ? `${s} ${k}` : k) <= en) { s = s ? `${s} ${k}` : k; continue; }
    if (s) out.push(s);
    s = k;
    while (olc(s) > en && s.length > 1) { let n = s.length - 1; while (n > 1 && olc(s.slice(0, n)) > en) n--; out.push(s.slice(0, n)); s = s.slice(n); }
  }
  if (s) out.push(s);
  if (out.length <= enCok) return out;
  const L = out.slice(0, enCok);
  let son = L[enCok - 1];
  while (son && olc(`${son}…`) > en) son = son.slice(0, -1);
  L[enCok - 1] = `${son.trimEnd()}…`;
  return L;
}

const al = async (yol: string) => { const r = await fetch(yol); if (!r.ok) throw new Error(`${yol} okunamadı`); return r.arrayBuffer(); };

export async function planPdf(b: PlanBelge, hazirlandi: string): Promise<Blob> {
  const [{ PDFDocument, rgb }, { default: fontkit }, duzB, kalinB, logoB] = await Promise.all([import("pdf-lib"), import("@pdf-lib/fontkit"), al("/yazi/space-grotesk-400.ttf"), al("/yazi/space-grotesk-600.ttf"), al("/osmanli-reklam.png")]);
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  pdf.setTitle(`${b.baslik} · ${b.alt}`); pdf.setAuthor("Osmanlı Reklam"); pdf.setLanguage("tr");
  const duz = await pdf.embedFont(duzB), kalin = await pdf.embedFont(kalinB), logo = await pdf.embedPng(logoB);
  const SIYAH = rgb(0.08, 0.094, 0.11), GRI = rgb(0.35, 0.376, 0.408), KIRMIZI = rgb(0.702, 0.129, 0.11), TURUNCU = rgb(0.604, 0.337, 0), INCE = rgb(0.9, 0.906, 0.886), KOYU = rgb(0.6, 0.61, 0.58), ZEMIN = rgb(0.965, 0.965, 0.949);
  const X = SUTUN.map((_, i) => PAY + SUTUN.slice(0, i).reduce((a, [, w]) => a + w, 0));
  let s!: PDFPage, y = 0;
  const yaz = (t: string, x: number, ty: number, boy: number, f: PDFFont, renk = SIYAH) => s.drawText(t, { x, y: ty, size: boy, font: f, color: renk });
  const cizgi = (ty: number, renk = INCE, x = PAY) => s.drawLine({ start: { x, y: ty }, end: { x: EN - PAY, y: ty }, thickness: 0.6, color: renk });
  const sayfaAc = () => {
    s = pdf.addPage([EN, BOY]);
    const ilk = pdf.getPageCount() === 1;
    yaz(b.baslik, PAY, BOY - PAY - 17, ilk ? 22 : 14, kalin);
    yaz(b.alt, PAY + kalin.widthOfTextAtSize(b.baslik, ilk ? 22 : 14) + 12, BOY - PAY - 17, ilk ? 14 : 11, duz);
    const lw = 104, lh = (lw * logo.height) / logo.width;
    s.drawImage(logo, { x: EN - PAY - lw, y: BOY - PAY - lh + 4, width: lw, height: lh });
    y = BOY - PAY - 17;
    if (ilk) for (const t of satirla(b.cumle, 560, (q) => duz.widthOfTextAtSize(q, 10.5), 2)) { y -= 16; yaz(t, PAY, y, 10.5, duz, GRI); }
    y -= 16;
    s.drawRectangle({ x: PAY, y: y - 20, width: EN - 2 * PAY, height: 20, color: ZEMIN });
    SUTUN.forEach(([ad], i) => yaz(ad, X[i] + 6, y - 13.5, 8.5, duz, GRI));
    y -= 20;
    cizgi(y, KOYU);
  };
  sayfaAc();
  for (const g of b.gruplar) {
    let sayfaBasi = true;
    for (const r of g.satirlar) {
      const sar = (t: string, i: number, boy: number, f: PDFFont, n = 3) => satirla(t, SUTUN[i][1] - 12, (q) => f.widthOfTextAtSize(q, boy), n);
      const ist = sar(r.istasyon, 1, 10.5, kalin, 2), alt = sar(`${r.no} · ${r.il || "İl yok"}`, 1, 8.5, duz, 2), ne = sar(r.ne || "—", 2, 10, duz), ek = sar(r.ekip, 3, 10, duz, 2), hz = sar(r.hazir, 5, 10, duz, 2);
      const boy = Math.max(ist.length * 13 + alt.length * 11, ne.length * 13, ek.length * 13, hz.length * 13 + (r.plan ? 11 : 0), 24) + 13;
      if (y - boy < PAY + 16) { sayfaAc(); sayfaBasi = true; }
      else if (!sayfaBasi) cizgi(y, INCE, X[1]); else if (y < BOY - 120) cizgi(y, KOYU);
      const t = y - 16;
      if (sayfaBasi) yaz(g.baslik, X[0] + 6, t, 11.5, kalin, g.gec ? KIRMIZI : SIYAH);
      if (g.gec) yaz(r.tarih, X[0] + 6, sayfaBasi ? t - 13 : t, 9, duz, GRI); else if (sayfaBasi) yaz(g.alt, X[0] + 6, t - 13, 9, duz, GRI);
      ist.forEach((q, i) => yaz(q, X[1] + 6, t - i * 13, 10.5, kalin));
      const ty = t - ist.length * 13 + 1;
      alt.forEach((q, i) => {
        // Sipariş numarası turuncu, il gri.
        if (!i && q.startsWith(r.no)) { yaz(r.no, X[1] + 6, ty, 8.5, duz, TURUNCU); yaz(q.slice(r.no.length), X[1] + 6 + duz.widthOfTextAtSize(r.no, 8.5), ty, 8.5, duz, GRI); }
        else yaz(q, X[1] + 6, ty - i * 11, 8.5, duz, GRI);
      });
      ne.forEach((q, i) => yaz(q, X[2] + 6, t - i * 13, 10, duz));
      ek.forEach((q, i) => yaz(q, X[3] + 6, t - i * 13, 10, duz, r.ekip === "Ekip yok" ? KIRMIZI : SIYAH));
      yaz(r.montaj, X[4] + 6, t, 10, duz);
      hz.forEach((q, i) => yaz(q, X[5] + 6, t - i * 13, 10, r.uyari ? kalin : duz, r.uyari ? KIRMIZI : SIYAH));
      if (r.plan) yaz(r.plan, X[5] + 6, t - hz.length * 13 + 1, 8.5, duz, GRI);
      y -= boy; sayfaBasi = false;
    }
  }
  if (!b.gruplar.length) yaz("Bu dönemde çıkacak iş yok.", PAY + 6, y - 24, 11, duz, GRI); else cizgi(y, KOYU);
  const P = pdf.getPages();
  P.forEach((p, i) => {
    const n = `${i + 1} / ${P.length}`;
    p.drawText(`Hazırlandı: ${hazirlandi}`, { x: PAY, y: PAY - 12, size: 8.5, font: duz, color: GRI });
    p.drawText(n, { x: EN - PAY - duz.widthOfTextAtSize(n, 8.5), y: PAY - 12, size: 8.5, font: duz, color: GRI });
  });
  return new Blob([(await pdf.save()) as BlobPart], { type: "application/pdf" });
}

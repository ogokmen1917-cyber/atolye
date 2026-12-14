"use client";
// Planı e-postaya koymak için kopyalar: Outlook ya da Gmail'de yeni e-postaya yapıştırınca
// ekibin tablosu aynı sütunlarla, her sevk günü kendi başlığıyla gelir (hücre birleştirme yok).
// E-posta servisi bağlanınca aynı tablo doğrudan gönderilecek.
import { Mail } from "lucide-react";
import { toast } from "sonner";

export type EpostaGrup = { baslik: string; satirlar: string[][] };
const SUTUN = ["No", "Bayi", "İl / İlçe", "Proje Türü", "Durum", "Açıklama", "Ekip", "Sevk", "Montaj", "Hazır Parça"];
const kac = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function PlanEposta({ konu, gruplar }: { konu: string; gruplar: EpostaGrup[] }) {
  const kopyala = async () => {
    const h = "border:1px solid #D5DEE9;padding:4px 8px;font:12px Arial,sans-serif;text-align:left;vertical-align:top";
    const html = `<p style="font:14px Arial,sans-serif"><b>${kac(konu)}</b></p><table style="border-collapse:collapse">`
      + `<tr>${SUTUN.map((s) => `<th style="${h};background:#141B2D;color:#fff">${s}</th>`).join("")}</tr>`
      + gruplar.map((g) => `<tr><td colspan="${SUTUN.length}" style="${h};background:#EAF2FA;font-weight:bold">${kac(g.baslik)}</td></tr>`
        + g.satirlar.map((r) => `<tr>${r.map((c, i) => `<td style="${h}${i === 0 ? ";color:#E8501A;font-weight:bold" : ""}">${kac(c)}</td>`).join("")}</tr>`).join("")).join("")
      + "</table>";
    const duz = [konu, "", SUTUN.join("\t"), ...gruplar.flatMap((g) => [g.baslik, ...g.satirlar.map((r) => r.join("\t"))])].join("\n");
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([duz], { type: "text/plain" }) })]);
      toast.success("Plan kopyalandı. Yeni e-postaya yapıştır; tablo sütunlarıyla gelir.");
    } catch {
      try { await navigator.clipboard.writeText(duz); toast.success("Plan düz metin olarak kopyalandı."); }
      catch { toast.error("Tarayıcı kopyalamaya izin vermedi."); }
    }
  };
  return (
    <button type="button" onClick={kopyala} disabled={!gruplar.length}
      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-2xl bg-white px-3 text-sm font-semibold whitespace-nowrap text-[#141B2D] outline-none hover:bg-[#E6ECF5] focus-visible:ring-2 focus-visible:ring-[#9DBDE8] disabled:opacity-50">
      <Mail className="size-4" aria-hidden />E-posta İçin Kopyala
    </button>
  );
}

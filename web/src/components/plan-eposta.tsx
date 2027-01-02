"use client";
// Planı e-postaya koymak için kopyalar: Outlook ya da Gmail'de yeni e-postaya yapıştırınca
// ekrandaki ve PDF'teki sade tablo gelir; her satırda sevk günü yazar (hücre birleştirme yok).
import { Mail } from "lucide-react";
import { toast } from "sonner";
import type { PlanBelge } from "@/lib/plan-ortak";

const SUTUN = ["Sevk günü", "İstasyon", "Sipariş", "İl / İlçe", "Ne gidiyor", "Ekip", "Montaj", "Hazırlık"];
const kac = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function PlanEposta({ belge, sinif }: { belge: PlanBelge; sinif: string }) {
  const kopyala = async () => {
    const konu = `${belge.baslik} · ${belge.alt}`;
    const S = belge.gruplar.flatMap((g) => g.satirlar.map((r, i) => ({ ilk: i === 0, gec: g.gec, uyari: r.uyari, h: [g.gec ? `${r.tarih} (günü geçti)` : `${g.alt} ${g.baslik}`, r.istasyon, r.no, r.il, r.ne, r.ekip, r.montaj, r.hazir + (r.plan ? ` (${r.plan})` : "")] })));
    const h = "padding:7px 10px;font:13px Arial,sans-serif;text-align:left;vertical-align:top;color:#15181C";
    const html = `<p style="font:600 16px Arial,sans-serif;margin:0 0 4px">${kac(konu)}</p><p style="font:13px Arial,sans-serif;color:#454B52;margin:0 0 10px">${kac(belge.cumle)}</p><table style="border-collapse:collapse;border:1px solid #D8D9D3">`
      + `<tr>${SUTUN.map((s) => `<th style="${h};background:#F6F6F2;color:#5A6068;font-weight:normal">${s}</th>`).join("")}</tr>`
      + S.map((r) => `<tr>${r.h.map((c, i) => `<td style="${h};border-top:1px solid ${r.ilk ? "#9A9C94" : "#E6E7E2"}${i === 1 || (i === 0 && r.ilk) ? ";font-weight:bold" : ""}${i === 2 ? ";color:#9A5600;white-space:nowrap" : ""}${(i === 0 && r.gec) || (i === 7 && r.uyari) ? ";color:#B3211C" : ""}">${kac(c)}</td>`).join("")}</tr>`).join("")
      + "</table>";
    const duz = [konu, belge.cumle, "", SUTUN.join("\t"), ...S.map((r) => r.h.join("\t"))].join("\n");
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([html], { type: "text/html" }), "text/plain": new Blob([duz], { type: "text/plain" }) })]);
      toast.success("Plan kopyalandı. Yeni e-postaya yapıştır; tablo olarak gelir.");
    } catch {
      try { await navigator.clipboard.writeText(duz); toast.success("Plan düz metin olarak kopyalandı."); }
      catch { toast.error("Tarayıcı kopyalamaya izin vermedi."); }
    }
  };
  return <button type="button" onClick={kopyala} disabled={!belge.gruplar.length} className={sinif}><Mail className="size-4 text-navy" aria-hidden />E-posta için kopyala</button>;
}

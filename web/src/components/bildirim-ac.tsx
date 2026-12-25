"use client";
// Telefona bildirim: bu cihazı kullanıcının hesabına abone eder ya da abonelikten çıkarır.
// iPhone ve iPad'de bildirim yalnız uygulama ana ekrana eklenmişse çalışır; eklenmemişse nasıl ekleneceği yazılır.
import { useEffect, useState, useTransition } from "react";
import { BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pushAboneSil, pushAboneYaz, pushDene } from "@/lib/mesaj-islem";

// Açık anahtar gizli değildir; gizli eşi yalnız sunucudadır.
const ACIK_ANAHTAR = "BIU0WrN37V90E1z13Fyu0GgyY3KCnoanbnj3aWyWQjZn26X0xAnWwK6gtg1eJ5saN9AEb7dTooO62uLFESWYSCc";
const cevir = (s: string) => { const b = atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
type Durum = "bakiliyor" | "yok" | "kur" | "engelli" | "kapali" | "acik";

export function BildirimAc() {
  const [durum, setDurum] = useState<Durum>("bakiliyor");
  const [bekliyor, gecis] = useTransition();

  useEffect(() => {
    let canli = true;
    (async () => {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      const kurulu = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return canli && setDurum(ios && !kurulu ? "kur" : "yok");
      if (Notification.permission === "denied") return canli && setDurum("engelli");
      try {
        const kayit = await navigator.serviceWorker.register("/sw.js");
        const abone = await kayit.pushManager.getSubscription();
        if (canli) setDurum(abone && Notification.permission === "granted" ? "acik" : "kapali");
      } catch { if (canli) setDurum("yok"); }
    })();
    return () => { canli = false; };
  }, []);

  const ac = () => gecis(async () => {
    try {
      if ((await Notification.requestPermission()) !== "granted") { setDurum(Notification.permission === "denied" ? "engelli" : "kapali"); return; }
      const kayit = await navigator.serviceWorker.ready;
      const abone = (await kayit.pushManager.getSubscription()) ?? (await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cevir(ACIK_ANAHTAR) }));
      const r = await pushAboneYaz(abone.toJSON() as { endpoint?: string; keys?: Record<string, string> }, navigator.userAgent);
      if (r.hata) { await abone.unsubscribe().catch(() => {}); toast.error(r.hata); return; }
      setDurum("acik"); toast.success(r.mesaj ?? "Bildirim açıldı");
    } catch { toast.error("Bildirim açılamadı. Tarayıcı izin vermedi ya da bağlantı kesildi."); }
  });
  const kapat = () => gecis(async () => {
    try {
      const abone = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (abone) { const r = await pushAboneSil(abone.endpoint); if (r.hata) { toast.error(r.hata); return; } await abone.unsubscribe(); }
      setDurum("kapali"); toast.success("Bu cihazda bildirim kapatıldı");
    } catch { toast.error("Bildirim kapatılamadı."); }
  });
  const dene = () => gecis(async () => { const r = await pushDene(); if (r.hata) toast.error(r.hata); else toast.success(r.mesaj ?? "Gönderildi"); });

  if (durum === "bakiliyor") return null;
  const acik = durum === "acik";
  return (
    <section aria-label="Telefona bildirim" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border border-border bg-card px-3.5 py-2.5">
      {acik ? <BellRing className="size-[18px] shrink-0 text-done" aria-hidden /> : <BellOff className="size-[18px] shrink-0 text-muted-foreground" aria-hidden />}
      <p className="min-w-0 flex-1 basis-48 text-sm">
        <span className="font-medium">{acik ? "Bu cihazda bildirim açık" : "Telefona bildirim"}</span>
        <span className="block t-kucuk">
          {durum === "acik" ? "Yeni mesaj ve bildirimler ekran kapalıyken de gelir."
            : durum === "kapali" ? "Açarsan yeni mesaj ve bildirimler bu cihaza gelir."
            : durum === "engelli" ? "Bu sitenin bildirimleri tarayıcıda engelli. Tarayıcının site ayarlarından izin verip sayfayı yenile."
            : durum === "kur" ? "iPhone'da önce uygulamayı kur: Safari'de Paylaş düğmesi, sonra Ana Ekrana Ekle. Oradan açınca bu düğme gelir."
            : "Bu tarayıcı telefona bildirimi desteklemiyor."}
        </span>
      </p>
      {durum === "kapali" ? <Button onClick={ac} disabled={bekliyor}>Bildirimi Aç</Button> : null}
      {acik ? <><Button variant="outline" onClick={dene} disabled={bekliyor}>Deneme Gönder</Button><Button variant="outline" onClick={kapat} disabled={bekliyor}>Kapat</Button></> : null}
    </section>
  );
}

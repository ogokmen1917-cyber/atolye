"use client";
// Kamerayla QR okutma. Tarayıcının kendi okuyucusu (BarcodeDetector) varsa o, yoksa jsQR kullanılır.
// Etikette adres yazar (…/oku/<kod>); telefonun kendi kamerası da aynı sayfayı açar.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CameraOff } from "lucide-react";

const KOD = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
type Durum = "bekliyor" | "aciliyor" | "okuyor" | "izin" | "yok";
type Algilayici = { detect: (k: CanvasImageSource) => Promise<{ rawValue: string }[]> };

export function QrOkuyucu() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [durum, setDurum] = useState<Durum>("bekliyor");
  const [taninmadi, setTaninmadi] = useState(false);

  useEffect(() => {
    if (durum !== "aciliyor" && durum !== "okuyor") return;
    let akis: MediaStream | null = null, dur = false, kare = 0;
    (async () => {
      try {
        akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } }, audio: false });
      } catch (e) {
        if (!dur) setDurum((e as DOMException)?.name === "NotAllowedError" ? "izin" : "yok");
        return;
      }
      if (dur || !video.current) { akis.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = akis;
      await video.current.play().catch(() => {});
      setDurum("okuyor");
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Algilayici }).BarcodeDetector;
      const yerli = BD ? new BD({ formats: ["qr_code"] }) : null;
      const jsqr = yerli ? null : (await import("jsqr")).default;
      const tuval = document.createElement("canvas"), cx = tuval.getContext("2d", { willReadFrequently: true });
      const bak = async () => {
        if (dur) return;
        const v = video.current;
        if (v && v.readyState >= 2 && v.videoWidth) {
          let metin: string | null = null;
          try {
            if (yerli) metin = (await yerli.detect(v))[0]?.rawValue ?? null;
            else if (jsqr && cx) {
              const o = Math.min(1, 640 / v.videoWidth); // küçültülmüş kare yeter; telefonu yormaz
              tuval.width = Math.round(v.videoWidth * o); tuval.height = Math.round(v.videoHeight * o);
              cx.drawImage(v, 0, 0, tuval.width, tuval.height);
              const g = cx.getImageData(0, 0, tuval.width, tuval.height);
              metin = jsqr(g.data, g.width, g.height, { inversionAttempts: "dontInvert" })?.data ?? null;
            }
          } catch { /* bu kare okunamadı; sıradaki denenir */ }
          if (metin) {
            const kod = metin.match(KOD)?.[0];
            if (kod) { dur = true; navigator.vibrate?.(60); router.push(`/oku/${kod.toLowerCase()}`); return; }
            setTaninmadi(true);
          }
        }
        kare = window.setTimeout(bak, 160);
      };
      void bak();
    })();
    return () => { dur = true; clearTimeout(kare); akis?.getTracks().forEach((t) => t.stop()); };
  }, [durum === "bekliyor" || durum === "izin" || durum === "yok", router]); // eslint-disable-line react-hooks/exhaustive-deps -- kamera yalnız açılıp kapanırken yeniden kurulur

  const acik = durum === "aciliyor" || durum === "okuyor";
  return (
    <div className="grid gap-3">
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px] overflow-hidden rounded-2xl bg-[#1C1C1A] shadow-kabarik">
        <video ref={video} muted playsInline aria-label="Kamera görüntüsü" className={acik ? "size-full object-cover" : "hidden"} />
        {acik ? <span aria-hidden className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/80" /> : (
          <div className="grid size-full place-items-center p-6 text-center text-white">
            <div className="grid justify-items-center gap-3">
              {durum === "bekliyor" ? <Camera className="size-9" aria-hidden /> : <CameraOff className="size-9" aria-hidden />}
              <p className="max-w-xs text-sm">{durum === "izin" ? "Kamera izni verilmedi. Tarayıcının adres çubuğundaki kilit simgesinden kameraya izin ver, sonra tekrar dene." : durum === "yok" ? "Bu cihazda kamera açılamadı. Etiketin altındaki kodu aşağıya yazabilirsin." : "Parçanın üstündeki QR etiketini okut."}</p>
              <button type="button" onClick={() => { setTaninmadi(false); setDurum("aciliyor"); }} className="h-11 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground shadow-[5px_5px_14px_rgb(0_0_0/0.3)] outline-none focus-visible:ring-2 focus-visible:ring-white">{durum === "bekliyor" ? "Kamerayı Aç" : "Tekrar Dene"}</button>
            </div>
          </div>
        )}
      </div>
      <p role="status" className="min-h-5 text-center t-yan">{durum === "aciliyor" ? "Kamera açılıyor…" : durum === "okuyor" ? (taninmadi ? "Bu bir AtOlye parça etiketi değil. Parçanın üstündeki etiketi okut." : "Etiketi çerçevenin içine getir.") : ""}</p>
      {acik ? <button type="button" onClick={() => setDurum("bekliyor")} className="mx-auto h-9 rounded-md bg-yuz px-4 text-sm font-medium shadow-kabarik-kucuk">Kamerayı Kapat</button> : null}
    </div>
  );
}

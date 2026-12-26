"use client";
// Plan onay akışının satırdaki yüzü: durum rozeti ve o an yapılabilecek adımın düğmesi.
// Montaj ve sevkiyat "Onaya Gönder"i, yönetici ve üretim müdürü "Onayla" ile "Geri Gönder"i görür.
import { Check, Send, Undo2 } from "lucide-react";
import { Islem } from "@/components/islem";
import { planDurumDegis } from "@/lib/islem";
import { PLAN_DURUM, type PlanDurum as Durum } from "@/lib/plan-ortak";
import { cn } from "@/lib/utils";

const DUGME = "h-7 gap-1 px-2 text-xs";
export function PlanDurum({ sid, no, durum, not, hazir, yazar, onaylar }: { sid: number; no: string; durum: Durum; not: string; hazir: boolean; yazar: boolean; onaylar: boolean }) {
  const d = PLAN_DURUM[durum];
  return (
    <span className="flex flex-wrap items-center gap-1">
      <span className={cn("rozet", d.renk)} title={not || undefined}>{d.ad}</span>
      {durum === "geri_cevrildi" && not ? <span className="block w-full truncate text-late" title={not}>{not}</span> : null}
      {yazar && (durum === "taslak" || durum === "geri_cevrildi") ? (
        hazir ? <Islem gorunum="birincil" className={DUGME} baslik="Planı Onaya Gönder" aciklama={`${no} planı yöneticinin ve üretim müdürünün onayına gider. Onaylanınca programa girer.`} onay="Onaya Gönder" islem={planDurumDegis.bind(null, sid, "gonder")}><Send aria-hidden /> {durum === "taslak" ? "Onaya Gönder" : "Düzelt ve Gönder"}</Islem>
          : <span className="text-muted-foreground">ekip ve montaj günü yaz</span>
      ) : null}
      {onaylar && durum === "onay_bekliyor" ? (
        <>
          <Islem gorunum="yesil" className={DUGME} baslik="Planı Onayla" aciklama={`${no} planı programa girer.`} onay="Onayla" islem={planDurumDegis.bind(null, sid, "onayla")}><Check aria-hidden /> Onayla</Islem>
          <Islem gorunum="ikincil" className={DUGME} baslik="Planı Geri Gönder" aciklama={`${no} planı düzeltilmek üzere montaja geri döner.`} alanlar={[{ k: "neden", etiket: "Neden", tip: "textarea", zorunlu: true }]} onay="Geri Gönder" islem={planDurumDegis.bind(null, sid, "geri")}><Undo2 aria-hidden /> Geri Gönder</Islem>
        </>
      ) : null}
    </span>
  );
}

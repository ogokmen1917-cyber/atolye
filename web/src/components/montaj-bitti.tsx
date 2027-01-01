// Montajda tek dokunuşla bitirme: Ekip kartı, telefondaki montaj listesi ve sipariş sayfası aynısını kullanır.
import { CheckCheck } from "lucide-react";
import { Islem } from "@/components/islem";
import { montajBitti } from "@/lib/islem";

export function MontajBitti({ sid, no, ad, sevk, sade, className }: { sid: number; no: string; ad: string; /** Sevki henüz işaretlenmemiş. */ sevk: boolean; /** Sık listede çerçeveli, kısa düğme. */ sade?: boolean; className?: string }) {
  return (
    <Islem gorunum={sade ? "ikincil" : "yesil"} className={className} baslik="Montaj Bitti mi?" onay="Evet, Bitti" islem={montajBitti.bind(null, sid)}
      aciklama={`${no} · ${ad} kapanır ve hakedişe düşer. Ziyaret ve tutanak istenmez.${sevk ? " Sevki işaretlenmemiş parçalar da gönderilmiş sayılır." : ""} Bu işlem geri alınamaz.`}>
      <CheckCheck aria-hidden />Bitti<span className="sr-only">: {no}</span></Islem>
  );
}

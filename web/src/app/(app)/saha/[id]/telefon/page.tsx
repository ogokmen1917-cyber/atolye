// Saha adımları: ekip başı telefonda risk kartını doldurur, ıslak imzalı kâğıtların fotoğrafını yükler, işi başlatır ve kapatır.
import { notFound } from "next/navigation";
import { Bekleme } from "@/components/ik";
import { riskSorulari } from "@/lib/eys";
import { kapi } from "@/lib/ik-kapi";
import { sahaVeri } from "@/lib/saha-veri";
import { bugunTr } from "@/lib/satis";
import { SahaTelefon } from "./telefon";

export const metadata = { title: "Saha Adımları · AtOlye 2.0" };
async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { sb } = await kapi("/saha");
  const v = await sahaVeri(sb, +id);
  if (!v) notFound();
  const bugunku = v.d?.risk_at && new Date(v.d.risk_at).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }) === bugunTr();
  return <SahaTelefon sid={v.sid} no={v.no} yer={v.yer} adres={v.adres} telefon={v.c.telefon ?? null} toplanma={v.c.toplanma ?? ""} hastane={v.c.hastane ?? ""} acilstop={v.c.acilstop ?? ""} durum={v.d?.durum ?? "taslak"} sorular={riskSorulari(v.c)} risk={bugunku ? v.d!.risk : null}
    kagit={v.belgeler.filter((b) => b.imza).map((b) => ({ kod: b.kod, no: b.no, ad: b.ad, var: v.ekler.some((e) => e.tip === "imza" && e.kod === b.kod) }))} teslim={v.ekler.filter((e) => e.tip === "teslim").length} />;
}
export default function Sayfa({ params }: { params: Promise<{ id: string }> }) { return <Bekleme><Icerik params={params} /></Bekleme>; }

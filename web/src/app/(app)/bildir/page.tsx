// Bildir: gördüğün sorunu nereye yazacağını düşünmeden bildir. Üç tür, üç büyük düğme; kayıt doğru yere düşer,
// ilgili kişilere bildirim gider.
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, ScanLine, ShieldAlert, TriangleAlert } from "lucide-react";
import { ArizaDugme } from "@/components/makine";
import { OlayDugme } from "@/components/olay-dugme";
import { yerler } from "@/lib/ik-kapi";
import { makineAdlari, type Makine } from "@/lib/makine-veri";
import { benKimim, sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Bildir · AtOlye 2.0" };
const BUYUK = "h-12 w-full justify-center text-base";

function Kart({ ikon, baslik, ne, children }: { ikon: React.ReactNode; baslik: string; ne: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
      <h2 className="flex items-center gap-2 t-bolum [&_svg]:size-5">{ikon}{baslik}</h2>
      <p className="mt-1 mb-4 flex-1 t-yan">{ne}</p>
      {children}
    </section>
  );
}

async function Icerik() {
  const [sb, ben] = await Promise.all([sunucuSb(), benKimim()]);
  if (!ben) redirect("/giris/cikis");
  const [MK, Y] = await Promise.all([sb.from("makine").select("id,ad,tur,bolum_id,marka,model,seri_no,demirbas_kodu,konum,durum").order("ad"), yerler(sb)]);
  const makineler = makineAdlari((MK.data ?? []) as Makine[]);
  const simdi = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 16).replace(" ", "T");
  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Kart ikon={<TriangleAlert aria-hidden />} baslik="Makine Arızası" ne="Makine durdu, ses yapıyor ya da koruyucusu çalışmıyor. Üretim müdürüne ve yöneticiye bildirim gider; duran makine planda kapasiteden düşer.">
        <ArizaDugme id={null} L={makineler} />
      </Kart>
      <Kart ikon={<ShieldAlert aria-hidden />} baslik="Olay ya da Kalite Sorunu" ne="Hatalı parça, müşteri şikâyeti, ramak kala, tehlikeli durum ya da kaza. Kayıt Olay ve Kalite listesine düşer; fotoğraf ekleyebilirsin.">
        <OlayDugme className={BUYUK} benId={ben.id} simdi={simdi} ekipler={Y.ekip} makineler={makineler}><ShieldAlert aria-hidden />Kayıt Aç</OlayDugme>
      </Kart>
      <Kart ikon={<ScanLine aria-hidden />} baslik="Üretimdeki Bir İşte Sorun" ne="Malzeme eksik, çizim hatalı ya da parça bekliyor. Sorun işin kendi adımına yazılır: işin etiketini okut ya da Atölye listesinden aç.">
        <div className="grid grid-cols-2 gap-2">
          <Link href="/oku" className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-navy px-3 text-base font-medium text-white hover:opacity-90"><ScanLine className="size-4" aria-hidden />Etiket Okut</Link>
          <Link href="/uretim" className="flex h-12 items-center justify-center gap-1 rounded-[10px] border border-border px-3 text-base font-medium hover:bg-tile">Atölye<ChevronRight className="size-4" aria-hidden /></Link>
        </div>
      </Kart>
    </div>
  );
}

export default function Sayfa() {
  return (
    <>
      <h1 className="t-sayfa">Bildir</h1>
      <p className="mt-1 mb-4 t-yan">Ne gördüysen buradan yaz. Kimin bakacağını sistem bilir.</p>
      <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-card" aria-busy="true" />}><Icerik /></Suspense>
    </>
  );
}

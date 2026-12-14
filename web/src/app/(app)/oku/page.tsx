// QR Oku: parçanın etiketi okutulur, parçanın sayfası açılır. Kamera yoksa kod elle yazılır.
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { QrOkuyucu } from "@/components/qr-okuyucu";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "QR Oku · AtOlye 2.0" };
const KOD = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

async function koduAc(f: FormData) {
  "use server";
  const yazi = String(f.get("kod") ?? "").trim();
  const kod = yazi.match(KOD)?.[0];
  if (kod) redirect(`/oku/${kod.toLowerCase()}`);
  // Kısa kod: etiketin altındaki "P2481" (parçanın kendi numarası). Büyük/küçük harf ve boşluk fark etmez.
  const id = /^p?\s*(\d{1,9})$/i.exec(yazi)?.[1];
  if (id) {
    const { data } = await (await sunucuSb()).from("parca").select("qr").eq("id", +id).maybeSingle();
    if (data?.qr) redirect(`/oku/${data.qr}`);
  }
  redirect("/oku?hata=1");
}

/** Elle yazılan kod bir parçaya karşılık gelmediyse formun altında söylenir. */
async function Hata({ sp }: { sp: Promise<{ hata?: string }> }) {
  return (await sp).hata ? <p role="alert" className="basis-full text-sm text-late">Bu koda ait parça bulunamadı. Etiketteki P ile başlayan kodu kontrol et.</p> : null;
}

export default function Oku({ searchParams }: { searchParams: Promise<{ hata?: string }> }) {
  return (
    <>
      <header className="mb-3"><h1 className="t-sayfa">QR Oku</h1><p className="t-yan">Parçanın etiketini okut; parçanın rotası ve sıradaki bölüm açılır, bitti bildirimi oradan yapılır.</p></header>
      <QrOkuyucu />
      <form action={koduAc} className="mx-auto mt-4 flex w-full max-w-[560px] flex-wrap items-end gap-2">
        <label htmlFor="kod" className="basis-full t-etiket">Kamera Yoksa: Etiketteki Kısa Kod</label>
        <input id="kod" name="kod" required autoComplete="off" spellCheck={false} placeholder="P2481" autoFocus className="sayi h-10 min-w-0 flex-1 rounded-[20px] bg-yuz px-4 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        <button type="submit" className="h-10 rounded-[20px] bg-navy px-5 text-sm font-medium text-white">Aç</button>
        <Suspense fallback={null}><Hata sp={searchParams} /></Suspense>
      </form>
    </>
  );
}

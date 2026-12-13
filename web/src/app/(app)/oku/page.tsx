// QR Oku: parçanın etiketi okutulur, parçanın sayfası açılır. Kamera yoksa kod elle yazılır.
import { redirect } from "next/navigation";
import { QrOkuyucu } from "@/components/qr-okuyucu";

export const metadata = { title: "QR Oku · AtOlye 2.0" };
const KOD = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

async function koduAc(f: FormData) {
  "use server";
  const kod = String(f.get("kod") ?? "").match(KOD)?.[0];
  redirect(kod ? `/oku/${kod.toLowerCase()}` : "/oku?hata=1");
}

export default function Oku() {
  return (
    <>
      <header className="mb-3"><h1 className="t-sayfa">QR Oku</h1><p className="t-yan">Parçanın etiketini okut; parçanın rotası ve sıradaki bölüm açılır, bitti bildirimi oradan yapılır.</p></header>
      <QrOkuyucu />
      <form action={koduAc} className="mx-auto mt-4 flex w-full max-w-[560px] flex-wrap items-end gap-2">
        <label htmlFor="kod" className="basis-full t-etiket">Kamera Yoksa: Etiketin Altındaki Kod</label>
        <input id="kod" name="kod" required autoComplete="off" spellCheck={false} placeholder="00000000-0000-0000-0000-000000000000" className="sayi h-10 min-w-0 flex-1 rounded-[20px] bg-yuz px-4 text-base shadow-gomuk outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-navy md:text-sm" />
        <button type="submit" className="h-10 rounded-[20px] bg-navy px-5 text-sm font-medium text-white">Aç</button>
      </form>
    </>
  );
}

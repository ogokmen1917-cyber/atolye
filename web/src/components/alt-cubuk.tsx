"use client";
// Telefonun alt çubuğu: en çok kullanılan beş şey başparmağın altında. Masaüstünde görünmez; orada aynı işler üst satırdadır.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderArchive, Home, MessageSquare, Search, TriangleAlert } from "lucide-react";
import { paletAc } from "@/components/palet";
import { cn } from "@/lib/utils";

export function AltCubuk({ acilis, okunmamis }: { acilis: string; okunmamis: number }) {
  const yol = usePathname();
  const icinde = (k: string) => yol === k || yol.startsWith(k + "/");
  const serbest = ["/mesaj", "/bildir", "/arac", "/ara"].some(icinde);
  const OGE = "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium outline-none focus-visible:bg-navy-soft";
  const ton = (secili: boolean) => (secili ? "text-navy" : "text-muted-foreground");
  return (
    <nav aria-label="Hızlı erişim" data-tv-gizle className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(0_0_0/0.06)] md:hidden print:hidden">
      <Link href={acilis} aria-current={!serbest ? "page" : undefined} className={cn(OGE, ton(!serbest))}><Home className="size-5" aria-hidden />İşler</Link>
      <Link href="/ara" onClick={(e) => { e.preventDefault(); paletAc(); }} className={cn(OGE, ton(icinde("/ara")))}><Search className="size-5" aria-hidden />Ara</Link>
      <Link href="/bildir" aria-current={icinde("/bildir") ? "page" : undefined} className={cn(OGE, icinde("/bildir") ? "text-late" : "text-muted-foreground")}><TriangleAlert className="size-5" aria-hidden />Bildir</Link>
      <Link href="/mesaj" aria-current={icinde("/mesaj") ? "page" : undefined} aria-label={okunmamis ? `Mesajlar, ${okunmamis} okunmamış` : undefined} className={cn(OGE, ton(icinde("/mesaj")))}>
        <MessageSquare className="size-5" aria-hidden />Mesajlar
        {okunmamis > 0 ? <span aria-hidden className="sayi absolute top-1.5 left-1/2 ml-2 grid h-4 min-w-4 place-items-center rounded-full bg-late px-1 text-xs leading-none font-semibold text-white">{okunmamis}</span> : null}
      </Link>
      <Link href="/arac" aria-current={icinde("/arac") ? "page" : undefined} className={cn(OGE, ton(icinde("/arac")))}><FolderArchive className="size-5" aria-hidden />Araçlar</Link>
    </nav>
  );
}

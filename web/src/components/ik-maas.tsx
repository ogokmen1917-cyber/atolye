// Personel kartındaki maaş bölümü: net maaş ve yasal oranlarla hesaplanan 12 aylık brüt açılımı.
// Veriyi yalnız maaş yetkisi olan okuyabilir (satır güvenliği); yetkisi olmayanda bu bölüm hiç çizilmez.
import Link from "next/link";
import { Lock } from "lucide-react";
import { KART, KartBasi } from "@/components/ik";
import { Islem } from "@/components/islem";
import { maasYaz } from "@/lib/ik-islem";
import { bordroToplam, bruttenNete, nettenBrute } from "@/lib/bordro";
import { ggaayyyy } from "@/lib/ik";
import { cn } from "@/lib/utils";

export type MaasKayit = { gecerli: string; net: number; tur: "normal" | "cirak" };
const AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const tl = (n: number, k = 2) => n.toLocaleString("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k });

export function Maas({ pid, bugun, kayit, yil, ay, sabit, adres }: { pid: number; bugun: string; kayit: MaasKayit; yil: number; /** İçinde bulunulan ay, 0–11. */ ay: number; /** Yıl boyunca sabit tutulan: net ya da brüt. */ sabit: "net" | "brut"; adres: (s: "net" | "brut") => string }) {
  const net = Number(kayit.net);
  const netli = kayit.tur === "normal" ? nettenBrute(yil, net) : null;
  const aylar = netli && sabit === "brut" ? bruttenNete(yil, netli[0].brut) : netli;
  const T = aylar ? bordroToplam(aylar) : null, bu = aylar?.[ay];
  const ust: [string, string][] = [[`Net maaş${sabit === "brut" && bu ? " · " + AY[ay] : ""}`, tl(bu && sabit === "brut" ? bu.net : net)], ...(bu ? [[`Brüt · ${AY[ay]}`, tl(bu.brut)], [`İşveren maliyeti · ${AY[ay]}`, tl(bu.isverenMaliyet)]] as [string, string][] : [])];
  return (
    <section aria-label="Maaş" className={cn(KART, "mt-3 min-w-0 print:hidden")}>
      <KartBasi baslik={<span className="inline-flex items-center gap-1.5">Maaş<Lock className="size-3.5 text-muted-foreground" aria-label="Yalnız maaş yetkisi olanlar görür" /></span>} sag={<span className="sayi">{ggaayyyy(kayit.gecerli)} itibarıyla</span>} />
      <div className="flex flex-wrap items-end gap-x-7 gap-y-3 border-b border-(--satir-cizgi) px-4 py-3">
        {ust.map(([k, v]) => <div key={k}><div className="t-kucuk">{k}</div><div className="sayi text-2xl font-medium">{v}</div></div>)}
        {aylar ? <div className="ml-auto flex items-center gap-2"><span className="t-kucuk">Sabit tutulan</span>
          <nav aria-label="Sabit tutulan" className="anahtar"><Link href={adres("net")} scroll={false} aria-current={sabit === "net" ? "true" : undefined} className="anahtar-oge">Net</Link><Link href={adres("brut")} scroll={false} aria-current={sabit === "brut" ? "true" : undefined} className="anahtar-oge">Brüt</Link></nav></div> : null}
        <Islem gorunum="ikincil" className={aylar ? undefined : "ml-auto"} baslik="Maaşı Değiştir" aciklama="Yeni net maaş, seçtiğin günden itibaren geçerli olur. Önceki kayıt silinmez." islem={maasYaz.bind(null, pid)}
          alanlar={[{ k: "net", etiket: "Net Maaş (TL)", zorunlu: true, ilk: String(net).replace(".", ",") }, { k: "gecerli", etiket: "Geçerlilik Tarihi", tip: "date", zorunlu: true, ilk: bugun }]}>Maaşı Değiştir</Islem>
      </div>
      {aylar && T ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead><tr className="bg-tile/60 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{["Ay", "Net", "Brüt", "SGK %14", "İşsizlik %1", "Gelir Vergisi", "Damga", "Dilim", "İşveren Maliyeti"].map((b, i) => <th key={b} scope="col" className={cn("border-b px-3.5 py-2 font-semibold", i ? "text-right" : "text-left")}>{b}</th>)}</tr></thead>
            <tbody>{aylar.map((a, i) => {
              const degisti = i > 0 && a.oran !== aylar[i - 1].oran;
              return <tr key={a.ay} className={cn("border-b border-(--satir-cizgi)", degisti && "bg-warn-soft/60")}>
                <th scope="row" className="h-7 px-3.5 text-left font-normal">{AY[i]}</th>
                {[tl(a.net), tl(a.brut), tl(a.sgk), tl(a.issizlik), tl(a.gelirVergisi), tl(a.damgaVergisi), `%${Math.round(a.oran * 100)}`, tl(a.isverenMaliyet)].map((v, j) => <td key={j} className={cn("sayi px-3.5 text-right", j === (sabit === "net" ? 1 : 0) && "font-medium")}>{v}</td>)}
              </tr>;
            })}</tbody>
            <tfoot><tr className="border-t border-foreground bg-tile/60 font-medium"><th scope="row" className="h-8 px-3.5 text-left font-medium">Yıl</th><td className="sayi px-3.5 text-right">{tl(T.net)}</td><td className="sayi px-3.5 text-right">{tl(T.brut)}</td><td colSpan={5} className="px-3.5 text-left font-normal text-muted-foreground">toplam kesinti <span className="sayi">{tl(T.kesinti)}</span></td><td className="sayi px-3.5 text-right">{tl(T.isverenMaliyet)}</td></tr></tfoot>
          </table>
        </div>
      ) : null}
      <p className="px-4 py-2.5 t-kucuk">
        {kayit.tur === "cirak" ? "Çırak ve stajyer ücreti ayrı kurala bağlıdır; brüt açılımı hesaplanmaz, yalnız net gösterilir."
          : aylar ? <>{sabit === "net" ? "Net sabit tutulunca brüt, gelir vergisi dilimi yükseldikçe artar" : "Brüt sabit tutulunca net, gelir vergisi dilimi yükseldikçe azalır"} (renkli satırlar dilimin değiştiği aylar). Hesap {yil} yasal oranlarıyla ve teşviksiz işveren payıyla yapılır; bordronun yerine geçmez.</>
          : `${yil} yılının yasal oranları sisteme girilmediği için brüt açılımı hesaplanmadı; yalnız net gösteriliyor.`}
      </p>
    </section>
  );
}

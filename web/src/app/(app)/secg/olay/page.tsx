// Olaylar: fabrika ve saha rolleri bildirir ve kendi bildirdiğini görür; SEÇ-G birimi hepsini görür, düzeltici faaliyet açar ve kapatır.
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { Bekleme, Durum, KART, SonGun } from "@/components/ik";
import { Islem } from "@/components/islem";
import { BosDurum } from "@/components/parca";
import { OLAY_AD, ggaayyyy, gunEkle } from "@/lib/ik";
import { olayBildir, olayDuzelt, olayKapat } from "@/lib/ik-islem";
import { kapi, yerler } from "@/lib/ik-kapi";
import { baslik, bugunTr } from "@/lib/satis";
import { cn } from "@/lib/utils";

export const metadata = { title: "Olaylar · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string }>;
type Olay = { id: number; tur: string; zaman: string; yer: string | null; aciklama: string; ekip_id: number | null; duzeltme: string | null; sorumlu: string | null; son_gun: string | null; kapandi_at: string | null; bildiren: { ad: string } | null };

async function Icerik({ sp }: { sp: Sorgu }) {
  const kapali = (await sp).g === "kapali";
  const { sb, secg } = await kapi("/secg/olay");
  const bugun = bugunTr();
  const q = sb.from("ik_olay").select("id,tur,zaman,yer,aciklama,ekip_id,duzeltme,sorumlu,son_gun,kapandi_at,bildiren:kisi(ad)");
  const [O, Y] = await Promise.all([(kapali ? q.not("kapandi_at", "is", null) : q.is("kapandi_at", null)).order("zaman", { ascending: false }).limit(200), yerler(sb)]);
  const L = (O.data ?? []) as unknown as Olay[];
  const simdi = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 16).replace(" ", "T");
  const bildir = (c: string) => <Islem gorunum="birincil" className={c} baslik="Olay Bildir" aciklama="Kısa yaz, yeter. Kişinin sağlık bilgisini yazma. Yaralanma varsa önce 112’yi ara." onay="Bildir" islem={olayBildir} alanlar={[{ k: "tur", etiket: "Ne Oldu", tip: "select", zorunlu: true, ilk: "ramak", secenek: [["ramak", "Ramak kala (az kalsın kaza)"], ["tehlike", "Tehlikeli durum"], ["kaza", "Kaza"], ["cevre", "Çevre olayı"]] }, { k: "aciklama", etiket: "Anlat", tip: "textarea", zorunlu: true, ipucu: "ör. Merdiven kaydı, düşen olmadı" }, { k: "yer", etiket: "Yer", ipucu: "ör. Boya hattı ya da istasyon adı" }, { k: "zaman", etiket: "Zaman", tip: "datetime-local", zorunlu: true, ilk: simdi }, { k: "ekip", etiket: "Montaj Ekibi", tip: "select", secenek: [["", "Seçilmedi"], ...Y.ekip.map((e) => [String(e.id), e.ad] as [string, string])] }]}><ShieldAlert aria-hidden />Olay Bildir</Islem>;
  return (
    <><MenuDugme yol="/secg/olay">{bildir("h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]")}</MenuDugme><h1 className="sr-only">Olaylar</h1>
      <nav aria-label="Görünüm" className="anahtar mb-3"><Link href="/secg/olay" aria-current={!kapali ? "true" : undefined} className="anahtar-oge">Açık</Link><Link href="/secg/olay?g=kapali" aria-current={kapali ? "true" : undefined} className="anahtar-oge">Kapanan</Link></nav>
      {!L.length ? <BosDurum baslik={kapali ? "Kapanan Olay Yok" : "Açık Olay Yok"}>{secg ? "Ramak kala, tehlikeli durum ve kaza bildirimleri burada toplanır." : "Gördüğün tehlikeyi Olay Bildir ile yaz; yalnız sen ve SEÇ-G birimi görür."}</BosDurum> : <ul className="grid gap-3">{L.map((o) => (
        <li key={o.id} className={cn(KART, "p-4")}><div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Durum ton={o.tur === "kaza" ? "late" : "yan"}><b className="font-semibold text-foreground">{OLAY_AD[o.tur]}</b></Durum><span className="t-kucuk"><span className="sayi">{ggaayyyy(o.zaman)}</span>{[o.yer, Y.ekip.find((e) => e.id === o.ekip_id)?.ad, baslik(o.bildiren?.ad ?? "")].filter(Boolean).map((x) => " · " + x)}</span><span className="ml-auto">{o.kapandi_at ? <Durum ton="done" sayi>{ggaayyyy(o.kapandi_at)}</Durum> : o.son_gun ? <SonGun gun={o.son_gun} bugun={bugun} /> : <Durum ton="warn">İnceleme Bekliyor</Durum>}</span></div>
          <p className="mt-2 text-sm whitespace-pre-line">{o.aciklama}</p>{o.duzeltme ? <p className="mt-2 rounded-xl bg-tile px-3 py-2 text-sm"><b className="font-medium">Düzeltici Faaliyet:</b> {o.duzeltme}{o.sorumlu ? ` (${o.sorumlu})` : ""}</p> : null}
          {secg && !o.kapandi_at ? <div className="mt-3 flex gap-2"><Islem className="h-9" baslik="Düzeltici Faaliyet" aciklama="Düzeltici faaliyet 30 günde kapanır." islem={olayDuzelt.bind(null, o.id)} alanlar={[{ k: "duzeltme", etiket: "Ne Yapılacak", tip: "textarea", zorunlu: true, ilk: o.duzeltme ?? "" }, { k: "sorumlu", etiket: "Sorumlu", zorunlu: true, ilk: o.sorumlu ?? "" }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true, ilk: o.son_gun ?? gunEkle(bugun, 30) }]}>{o.duzeltme ? "Düzelt" : "Düzeltici Faaliyet Yaz"}</Islem>{o.duzeltme ? <Tikla islem={olayKapat.bind(null, o.id)} className="h-9 rounded-[10px] bg-navy px-3 text-sm font-medium text-white">Kapat</Tikla> : null}</div> : null}</li>))}</ul>}
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

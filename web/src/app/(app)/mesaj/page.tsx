import { BildirimAc } from "@/components/bildirim-ac";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, ChevronLeft, Hash, MessageSquarePlus } from "lucide-react";
import { baslik } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { BildirimListe, Sohbet, type Bildirim, type Mesaj } from "./sohbet";

export const metadata = { title: "Mesajlar · AtOlye 2.0" };
type Sorgu = Promise<{ k?: string; s?: string; kisi?: string; yeni?: string }>;
type Kanal = { kanal_id: number; tur: "genel" | "siparis" | "ozel"; ad: string | null; siparis_id: number | null; son_at: string; son_metin: string | null; son_kim: string | null; okunmamis: number };

const sayi = (v: string | undefined) => (v && /^\d{1,9}$/.test(v) ? +v : null);
const basHarf = (ad: string) => ad.split(" ").map((x) => x[0]).join("").slice(0, 2).toLocaleUpperCase("tr");
/** Bugünse saat, bu yılsa gün ve ay, değilse tam tarih. */
function zaman(t: string, bugun: string) {
  const d = new Date(t), o = { timeZone: "Europe/Istanbul" } as const, gun = d.toLocaleDateString("sv-SE", o);
  return gun === bugun ? d.toLocaleTimeString("tr-TR", { ...o, hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("tr-TR", { ...o, day: "numeric", month: "short", ...(gun.slice(0, 4) === bugun.slice(0, 4) ? {} : { year: "numeric" }) });
}

export default function Sayfa({ searchParams }: { searchParams: Sorgu }) {
  return <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-2xl bg-card" aria-busy="true" />}><Mesajlar sp={searchParams} /></Suspense>;
}

async function Mesajlar({ sp }: { sp: Sorgu }) {
  const p = await sp, sb = await sunucuSb(), ben = await benKimim();
  if (!ben) redirect("/giris/cikis");
  // Sipariş sayfasından ya da kişi seçiminden gelindiyse kanal bulunur (yoksa açılır) ve ona gidilir.
  const sid = sayi(p.s), kid = sayi(p.kisi);
  if (sid) { const { data } = await sb.rpc("mesaj_siparis_kanal", { p_siparis: sid }); if (data) redirect(`/mesaj?k=${data}`); }
  if (kid) { const { data } = await sb.rpc("mesaj_ozel_kanal", { p_kisi: kid }); if (data) redirect(`/mesaj?k=${data}`); }

  const acik = sayi(p.k);
  const [O, K, B, M, S] = await Promise.all([
    sb.rpc("mesaj_ozet"),
    sb.from("kisi").select("id,ad,rol").eq("aktif", true).order("ad"),
    sb.from("bildirim").select("id,tur,baslik,metin,yol,at").is("okundu_at", null).neq("tur", "mesaj").order("id", { ascending: false }).limit(30),
    acik ? sb.from("mesaj").select("id,kisi_id,metin,at").eq("kanal_id", acik).order("id", { ascending: false }).limit(150) : Promise.resolve({ data: [] }),
    acik ? sb.from("mesaj_kanal").select("id,tur,ad,siparis_id").eq("id", acik).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const kanallar = ((O.data ?? []) as Kanal[]), kisiler = ((K.data ?? []) as { id: number; ad: string; rol: string }[]).filter((k) => k.id !== ben.id);
  const bildirimler = (B.data ?? []) as Bildirim[], bugun = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  const adlar = Object.fromEntries(((K.data ?? []) as { id: number; ad: string }[]).map((k) => [k.id, baslik(k.ad)]));
  const secili = S.data as { id: number; tur: Kanal["tur"]; ad: string | null; siparis_id: number | null } | null;
  const is = secili?.siparis_id ? ((await sb.from("satis_liste").select("no,bayi").eq("siparis_id", secili.siparis_id).maybeSingle()).data as { no: string; bayi: string | null } | null) : null;
  const ozet = kanallar.find((k) => k.kanal_id === acik);
  const kanalAd = secili ? (secili.tur === "siparis" ? is?.no ?? ozet?.ad ?? "Sipariş" : secili.tur === "genel" ? secili.ad ?? "Genel" : baslik(ozet?.ad ?? "Özel Mesaj")) : "";
  const yeni = p.yeni === "1";

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-[340px_minmax(0,1fr)]">
      {/* Telefonda kanal açıkken liste gizlenir; sohbet bütün ekranı alır. */}
      <section aria-label="Sohbetler" className={cn("min-w-0", (secili || yeni) && "max-md:hidden")}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h1 className="t-sayfa">Mesajlar</h1>
          <Link href="/mesaj?yeni=1" className="dugme flex items-center gap-2 rounded-md bg-navy px-3.5 text-white hover:opacity-90"><MessageSquarePlus className="size-4" aria-hidden />Yeni Mesaj</Link>
        </div>
        <BildirimAc />
        {bildirimler.length ? <BildirimListe bildirimler={bildirimler.map((b) => ({ ...b, zaman: zaman(b.at, bugun) }))} /> : null}
        <ul className="overflow-hidden rounded-2xl bg-card shadow-kabarik-kucuk">
          {kanallar.map((k) => (
            <li key={k.kanal_id} className="border-b border-border last:border-0">
              <Link href={`/mesaj?k=${k.kanal_id}`} aria-current={k.kanal_id === acik ? "true" : undefined} className={cn("flex min-h-16 items-center gap-3 px-3.5 py-2.5 outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset", k.kanal_id === acik && "bg-satir-secili")}>
                <span aria-hidden className={cn("grid size-10 shrink-0 place-items-center rounded-full text-xs font-semibold", k.tur === "siparis" ? "bg-warn-soft text-primary" : "bg-navy-soft text-navy")}>
                  {k.tur === "genel" ? <Hash className="size-[18px]" /> : k.tur === "siparis" ? "SİP" : basHarf(k.ad ?? "?")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className={cn("truncate text-sm font-medium", k.tur === "siparis" && "sayi text-primary")}>{k.tur === "ozel" ? baslik(k.ad ?? "Özel Mesaj") : k.ad}</span>
                    {k.son_metin ? <span className="sayi shrink-0 t-kucuk">{zaman(k.son_at, bugun)}</span> : null}
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate t-yan">{k.son_metin ? <>{k.son_kim ? `${baslik(k.son_kim).split(" ")[0]}: ` : ""}{k.son_metin}</> : "Henüz mesaj yok"}</span>
                    {k.okunmamis ? <span className="sayi grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-late px-1.5 text-xs font-semibold text-white" aria-label={`${k.okunmamis} okunmamış`}>{k.okunmamis}</span> : null}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-2 t-kucuk">Bir siparişin sohbetini açmak için sipariş sayfasındaki Mesajlar düğmesine bas.</p>
      </section>

      <section aria-label={yeni ? "Yeni mesaj" : "Sohbet"} className={cn("min-w-0", !secili && !yeni && "max-md:hidden")}>
        {yeni ? (
          <div className="rounded-2xl bg-card p-4 shadow-kabarik-kucuk">
            <div className="mb-3 flex items-center gap-2"><Link href="/mesaj" aria-label="Geri" className="grid size-10 place-items-center rounded-full hover:bg-tile md:hidden"><ChevronLeft className="size-5" aria-hidden /></Link><h2 className="t-bolum">Kime Yazacaksın</h2></div>
            <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              {kisiler.map((k) => (
                <li key={k.id}><Link href={`/mesaj?kisi=${k.id}`} className="flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-tile"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-soft text-xs font-semibold text-navy">{basHarf(k.ad)}</span><span className="truncate text-sm font-medium">{baslik(k.ad)}</span></Link></li>
              ))}
            </ul>
            {!kisiler.length ? <p className="t-yan">Henüz başka kullanıcı yok. Ayarlar › Kullanıcılar ekranından hesap açılınca burada görünür.</p> : null}
          </div>
        ) : secili ? (
          <Sohbet key={secili.id} kanal={secili.id} ad={kanalAd} alt={secili.tur === "siparis" ? baslik(is?.bayi ?? "") : secili.tur === "genel" ? "Herkes görür" : "Özel"} siparis={secili.siparis_id} ben={ben.id} adlar={adlar}
            mesajlar={((M.data ?? []) as Mesaj[]).slice().reverse().map((m) => ({ ...m, zaman: zaman(m.at, bugun) }))} okunmamis={ozet?.okunmamis ?? 0} />
        ) : (
          <div className="grid h-[60vh] place-items-center rounded-2xl bg-card text-center shadow-kabarik-kucuk"><div><Bell className="mx-auto mb-2 size-6 text-muted-foreground" aria-hidden /><p className="text-sm font-medium">Bir Sohbet Seç</p><p className="t-yan">Soldan bir sohbet aç ya da yeni mesaj yaz.</p></div></div>
        )}
      </section>
    </div>
  );
}

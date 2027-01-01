// Ürün kartı: kimlik bilgileri, rota ve ürünün açık siparişlerdeki kullanımı.
import { Fragment, Suspense } from "react";
import { YalnizMasaustu } from "@/components/masaustu";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Pencil } from "lucide-react";
import { Islem } from "@/components/islem";
import { KatIkon } from "@/components/parca";
import { urunAktif, urunGuncelle, urunTurDegis } from "@/lib/islem";
import { baslik, katRenk, kisaAd } from "@/lib/satis";
import { benKimim, sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { RotaForm } from "./rota-form";

export const metadata = { title: "Ürün Kartı · AtOlye 2.0" };
const TUR_AD: Record<string, string> = { uretim: "Üretim", hazir: "Hazır Ürün", hizmet: "Hizmet" };
const TUR_GECIS = [
  { tur: "hizmet", dugme: "Hizmet Yap", aciklama: "Bu ürün üretime ve atölye ekranlarına düşmez; siparişte doğrudan satış ve saha tarafında kalır. Kartın rotası ve malzeme bağları silinir. Siparişlerdeki başlanmamış atölye adımları kalkar; başlanmış ve bitmiş işler geçmişte durur." },
  { tur: "hazir", dugme: "Hazır Ürün Yap", aciklama: "Bu ürün üretilmez; yeni siparişlerde stoktan düşer, stok girişi olmadan sevk edilemez. Kartın rotası ve malzeme bağları silinir. Siparişlerdeki başlanmamış atölye adımları kalkar, bekleyen parçalar sevke hazır sayılır." },
  { tur: "uretim", dugme: "Üretime Al", aciklama: "Bu ürün yeniden üretilen ürün olur. Yeni siparişlerde üretime düşmesi için karta rota girmen gerekir. Açık siparişler değişmez." },
];
const BIRIM: [string, string][] = [["adet", "adet"], ["takim", "takım"], ["m2", "m²"], ["mtul", "mtül"], ["km", "km"], ["is", "iş"]];
type U = { id: number; kod: string; ad: string; katalog: string | null; tur: string; birim: string; toplam_sure_dk: number | null; aktif: boolean; olcu: string | null; malzeme: string | null; boya: string | null; isikli: boolean | null };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  if (!Number.isInteger(id)) notFound();
  const [ben, sb] = await Promise.all([benKimim(), sunucuSb()]);
  const [UR, R, B, SB, K, KT, RC] = await Promise.all([
    sb.from("urun").select("id,kod,ad,katalog,tur,birim,toplam_sure_dk,aktif,olcu,malzeme,boya,isikli").eq("id", id).maybeSingle(),
    sb.from("urun_rota").select("sira,bolum_id,plan_dk").eq("urun_id", id).order("sira"),
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("rota_sablon").select("ad,rota").order("sira"),
    sb.from("kalem").select("id,miktar,siparis!inner(id,no,durum,bayi(ad))").eq("urun_id", id).eq("siparis.durum", "onayli").order("id", { ascending: false }).limit(12),
    sb.from("urun").select("katalog").eq("aktif", true),
    sb.from("urun_recete").select("sira,malzeme,grup,olcu,miktar,birim,kaynak,kontrol,modul").eq("urun_id", id).order("sira"),
  ]);
  const recete = (RC.data ?? []) as { sira: number; malzeme: string; grup: string | null; olcu: string | null; miktar: number | null; birim: string | null; kaynak: string | null; kontrol: boolean; modul: string | null }[];
  const u = UR.data as U | null;
  if (!u) notFound();
  const duzenler = ["yonetici", "uretim_mudur", "cizim"].includes(ben?.rol ?? "");
  const bolumler = ((B.data ?? []) as { id: number; kod: string; ad: string }[]).map((b) => ({ ...b, ad: baslik(b.ad) }));
  const rota = ((R.data ?? []) as { bolum_id: number; plan_dk: number | null }[]).map((r) => ({ bolum: r.bolum_id, dk: r.plan_dk ? String(r.plan_dk).replace(".", ",") : "" }));
  const kullanim = ((K.data ?? []) as unknown as { id: number; miktar: number; siparis: { id: number; no: string; bayi: { ad: string } | null } | null }[]).filter((k) => k.siparis).map((k) => ({ ...k, siparis: k.siparis! }));
  const kataloglar = [...new Set(((KT.data ?? []) as { katalog: string | null }[]).map((x) => x.katalog ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const birim = BIRIM.find(([k]) => k === u.birim)?.[1] ?? u.birim;
  const BILGI: [string, React.ReactNode][] = [["Tür", TUR_AD[u.tur] ?? u.tur], ["Birim", birim], ["Ölçü", u.olcu], ["Malzeme", u.malzeme], ["Boya", u.boya], ["Işıklı", u.isikli == null ? null : u.isikli ? "Evet" : "Hayır"]];

  return (
    <>
      <Link href={`/urun?k=${encodeURIComponent(u.katalog ?? "Diğer")}`} className="inline-flex items-center gap-1 t-yan hover:text-foreground"><ChevronLeft className="size-4" aria-hidden /> Ürün Kartları</Link>
      <section className="mt-2 overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
        <header className={cn("flex flex-wrap items-center gap-4 px-5 py-4 md:px-7", katRenk(u.katalog))}>
          <KatIkon kat={u.katalog} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-foreground/70">{u.katalog ?? "Diğer"}{u.aktif ? "" : " · kullanımdan kaldırıldı"}</p>
            <h1 className="t-bolum"><span className="sayi mr-3">{u.kod}</span>{u.ad}</h1>
          </div>
          {duzenler ? (
            <span className="flex flex-wrap gap-2">
              {TUR_GECIS.filter((t) => t.tur !== u.tur).map((t) => (
                <Islem key={t.tur} gorunum="ikincil" baslik={t.dugme} aciklama={t.aciklama} onay={t.dugme} islem={urunTurDegis.bind(null, id, t.tur)}>{t.dugme}</Islem>
              ))}
              <Islem gorunum="ikincil" baslik="Ürün Bilgisi" alanlar={[
                { k: "ad", etiket: "Ürün Adı", zorunlu: true, ilk: u.ad }, { k: "katalog", etiket: "Katalog", tip: "select", ilk: u.katalog ?? "Diğer", secenek: kataloglar.map((k) => [k, k]) },
                { k: "birim", etiket: "Birim", tip: "select", zorunlu: true, ilk: u.birim, secenek: BIRIM },
                { k: "olcu", etiket: "Ölçü", ilk: u.olcu ?? "" }, { k: "malzeme", etiket: "Malzeme", ilk: u.malzeme ?? "" }, { k: "boya", etiket: "Boya", ilk: u.boya ?? "" },
                { k: "isikli", etiket: "Işıklı", tip: "select", ilk: u.isikli ? "evet" : "hayir", secenek: [["hayir", "Hayır"], ["evet", "Evet"]] },
              ]} islem={urunGuncelle.bind(null, id)}><Pencil aria-hidden />Düzenle</Islem>
              <Islem gorunum={u.aktif ? "tehlike" : "ikincil"} baslik={u.aktif ? "Kullanımdan Kaldır" : "Yeniden Kullanıma Aç"} aciklama={u.aktif ? "Ürün yeni siparişlerde seçilemez. Eski siparişlerdeki kayıtları ve geçmişi durur; kart silinmez." : "Ürün yeni siparişlerde yeniden seçilebilir."} onay={u.aktif ? "Kullanımdan Kaldır" : "Kullanıma Aç"} islem={urunAktif.bind(null, id, !u.aktif)}>{u.aktif ? "Kullanımdan Kaldır" : "Kullanıma Aç"}</Islem>
            </span>
          ) : null}
        </header>
        <dl className="grid grid-cols-2 border-t border-(--satir-cizgi) md:grid-cols-3 xl:grid-cols-6">
          {BILGI.map(([ad, v]) => <div key={ad} className="border-(--satir-cizgi) px-5 py-3 xl:border-r xl:last:border-r-0"><dt className="t-kucuk">{ad}</dt><dd className="mt-0.5 font-medium">{v || <span className="font-normal text-muted-foreground">girilmedi</span>}</dd></div>)}
        </dl>
      </section>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-label="Rota" className="overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
          <h2 className="flex items-baseline gap-3 px-5 py-3 t-bolum">Rota <span className="t-yan">{u.tur !== "uretim" ? `${TUR_AD[u.tur]} üretime girmez; rota gerekmez` : rota.length ? <><span className="sayi">{rota.length}</span> bölüm{u.toplam_sure_dk ? <> · toplam <span className="sayi">{Number(u.toplam_sure_dk).toLocaleString("tr-TR")}</span> dk</> : " · süre girilmedi"}</> : "tanımlı değil"}</span></h2>
          <RotaForm key={JSON.stringify(rota)} urun={id} ilk={rota} bolumler={bolumler} sablonlar={(SB.data ?? []) as { ad: string; rota: string }[]} duzenler={duzenler} />
        </section>
        <section aria-label="Açık Siparişlerde Kullanım" className="rounded-2xl bg-yuz shadow-kabarik">
          <h2 className="px-5 py-3 t-bolum">Açık Siparişlerde</h2>
          <ul className="border-t border-(--satir-cizgi)">
            {kullanim.map((k) => (
              <li key={k.id} className="border-b border-(--satir-cizgi) last:border-b-0">
                <Link href={`/uretim/is/${k.siparis.id}`} className="flex items-center gap-3 px-5 py-2 outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset">
                  <span className="min-w-0 flex-1 leading-tight"><b className="block truncate text-sm font-medium">{kisaAd(k.siparis.bayi?.ad ?? null)}</b><span className="sayi t-kucuk font-semibold text-primary">{k.siparis.no}</span></span>
                  <span className="sayi text-sm">{Number(k.miktar).toLocaleString("tr-TR")} <span className="font-sans text-muted-foreground">{birim}</span></span>
                </Link>
              </li>
            ))}
            {!kullanim.length ? <li className="px-5 py-6 t-yan">Bu ürün şu an açık bir siparişte yok.</li> : null}
          </ul>
          {kullanim.length === 12 ? <p className="px-5 py-2.5 t-kucuk">Son 12 sipariş gösteriliyor.</p> : null}
        </section>
      </div>
      <section aria-label="Reçete" className="mt-4 overflow-hidden rounded-2xl bg-yuz shadow-kabarik">
        <h2 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-3 t-bolum">Reçete
          <span className="t-yan">{recete.length ? <><span className="sayi">{recete.length}</span> malzeme · <span className="sayi">{recete.filter((r) => r.miktar != null).length}</span> tanesinin miktarı var</> : "henüz malzeme listesi yok"}</span>
          {recete.some((r) => !r.kontrol) ? <span className="ml-auto inline-flex rounded-lg bg-warn-soft px-2 py-0.5 text-sm font-medium text-warn">Kontrol bekliyor</span> : null}
        </h2>
        {recete.length ? (
          <div className="overflow-x-auto border-t border-(--satir-cizgi)">
            <table className="liste w-full min-w-[720px] text-sm">
              <thead><tr className="text-left t-kucuk"><th className="px-5 py-2 font-medium">Malzeme</th><th className="px-3 py-2 font-medium">Grup</th><th className="px-3 py-2 font-medium">Ölçü</th><th className="px-3 py-2 text-right font-medium">Miktar</th><th className="px-5 py-2 font-medium">Kaynak</th></tr></thead>
              <tbody>
                {recete.map((r, i) => (
                  <Fragment key={r.sira}>
                  {r.modul && r.modul !== recete[i - 1]?.modul ? <tr className="border-t border-(--satir-cizgi) bg-tile"><td colSpan={5} className="px-5 py-1.5 text-sm font-semibold">{r.modul}</td></tr> : null}
                  <tr className="border-t border-(--satir-cizgi) align-top">
                    <td className="max-w-[340px] px-5 py-2 font-medium">{r.malzeme}</td>
                    <td className="px-3 py-2 text-muted-foreground">{r.grup ?? "—"}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{r.olcu ?? "—"}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{r.miktar == null ? <span className="text-warn">bilinmiyor</span> : <><span className="sayi">{Number(r.miktar).toLocaleString("tr-TR")}</span> <span className="text-muted-foreground">{r.birim}</span></>}</td>
                    <td className="max-w-[300px] px-5 py-2 t-kucuk"><span className="line-clamp-2" title={r.kaynak ?? undefined}>{r.kaynak}</span></td>
                  </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {recete.length ? <p className="border-t border-(--satir-cizgi) px-5 py-2.5 t-kucuk">Şartname ve listelerden çıkarıldı; atölye kontrol edene kadar üretim, satın alma ve fiyatta kullanılmaz.</p> : null}
      </section>
    </>
  );
}

export default function UrunKarti({ params }: { params: Promise<{ id: string }> }) {
  return <YalnizMasaustu ad="Ürün Kartı" yerine={[{ href: "/uretim/bolum", ad: "Usta Ekranı" }, { href: "/ana", ad: "Ana Ekran" }]}><Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl bg-yuz" />}><Icerik params={params} /></Suspense></YalnizMasaustu>;
}

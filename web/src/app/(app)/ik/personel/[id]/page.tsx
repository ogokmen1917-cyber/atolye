// Kişinin bütün dosyası: kart, özlük ve SEÇ-G belgeleri, izinler, açık işler.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, LogOut, Pencil, Trash2 } from "lucide-react";
import { BelgeAc } from "@/components/ik-dugme";
import { BelgeGir } from "@/components/ik-belge";
import { BasHarf, Bekleme, BelgeDurumu, Bilgi, Cubuk, Durum, GorevSatir, KART, KartBasi, YAZI } from "@/components/ik";
import { Islem } from "@/components/islem";
import { BELGE_SUTUN, GOREV_SUTUN, IZIN_AD, MESAI_SINIR, PERSONEL_SUTUN, belgeOzet, belgeler, ggaayyyy, kalanIzin, mesaiTon, sayiYaz, type Belge, type BelgeTur, type Gorev, type Izin, type Personel } from "@/lib/ik";
import { izinSil, personelCikis, personelDuzenle } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { bugunTr } from "@/lib/satis";
import { cn } from "@/lib/utils";

export const metadata = { title: "Personel Dosyası · AtOlye 2.0" };

async function Icerik({ params }: { params: Promise<{ id: string }> }) {
  const id = +(await params).id;
  const { sb } = await kapi("/ik/personel");
  if (!Number.isInteger(id)) notFound();
  const bugun = bugunTr(), yil = bugun.slice(0, 4);
  const [K, T, B, I, G, M, Y] = await Promise.all([
    sb.from("ik_personel").select(PERSONEL_SUTUN).eq("id", id).maybeSingle(), sb.from("ik_belge_tur").select("id,ad,grup,zorunlu,sureli,dosya,marka,sira").order("sira"),
    sb.from("ik_belge").select(BELGE_SUTUN).eq("personel_id", id), sb.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").eq("personel_id", id).order("bas", { ascending: false }),
    sb.from("ik_gorev").select(GOREV_SUTUN).eq("personel_id", id).order("son_gun"), sb.from("ik_mesai").select("saat").eq("personel_id", id).eq("durum", "onayli").gte("gun", yil + "-01-01"), yerler(sb),
  ]);
  const x = K.data as Personel | null;
  if (!x) notFound();
  const izin = (I.data ?? []) as Izin[], L = belgeler(x, (T.data ?? []) as BelgeTur[], (B.data ?? []) as Belge[], bugun), o = belgeOzet(L);
  const gorev = ((G.data ?? []) as Gorev[]).sort((a, b) => +!!a.yapildi_at - +!!b.yapildi_at), mesai = ((M.data ?? []) as { saat: number }[]).reduce((t, m) => t + Number(m.saat), 0), mt = mesaiTon(mesai);
  return (
    <>
      <Link href={`/ik/personel?s=${id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ChevronLeft className="size-4" aria-hidden />Personel</Link>
      <header className={cn(KART, "mb-4 flex flex-wrap items-center gap-4 p-4")}>
        <BasHarf ad={x.ad} boy={56} /><div className="min-w-0 flex-1"><h1 className="t-sayfa">{x.ad}</h1><p className="t-yan">{[x.gorev, Y.ad(x)].filter(Boolean).join(" · ")}</p></div>
        {x.cikis ? <Durum ton="yan">Çıkış {ggaayyyy(x.cikis)}</Durum> : <>
          <Islem baslik="Kartı Düzenle" islem={personelDuzenle.bind(null, id)} alanlar={[{ k: "ad", etiket: "Ad Soyad", zorunlu: true, ilk: x.ad }, { k: "gorev", etiket: "Görev", ilk: x.gorev ?? "" }, { k: "yer", etiket: "Bölüm ya da Montaj Ekibi", tip: "select", zorunlu: true, ilk: yerAnahtar(x), secenek: Y.secenek }, { k: "izin", etiket: `Yıllık İzin Bakiyesi (${ggaayyyy(x.izin_bakiye_tarih)} İtibarıyla)`, zorunlu: true, ilk: String(x.izin_bakiye).replace(".", ",") }, { k: "telefon", etiket: "Telefon", tip: "tel", ilk: x.telefon ?? "" }, { k: "beden", etiket: "Beden", ilk: x.beden ?? "" }, { k: "ayakkabi", etiket: "Ayakkabı", ilk: x.ayakkabi ?? "" }, { k: "ehliyet", etiket: "Ehliyet", ilk: x.ehliyet ?? "" }]}><Pencil aria-hidden />Düzenle</Islem>
          <Islem gorunum="tehlike" baslik="İşten Çıkış" aciklama="Kişi listelerden kalkar, dosyası saklanır ve çıkış işleri açılır. SGK bildirimi için son gün, çıkıştan 10 gün sonradır." onay="Çıkışı Yap" islem={personelCikis.bind(null, id)} alanlar={[{ k: "tarih", etiket: "Çıkış Tarihi", tip: "date", zorunlu: true, ilk: bugun }]}><LogOut aria-hidden />İşten Çıkış</Islem></>}
      </header>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid min-w-0 gap-4">
          {(["ozluk", "secg"] as const).map((g) => (
            <section key={g} className={KART}><KartBasi baslik={g === "ozluk" ? "Özlük Belgeleri" : "SEÇ-G Belgeleri"} sag={g === "ozluk" ? `Toplam ${o.toplam} belgenin ${o.tamam} tanesi tamam` : undefined} />
              <ul className="grid px-4 sm:grid-cols-2 sm:gap-x-8">{L.filter((b) => b.tur.grup === g).map((b) => <li key={b.tur.id} className="flex min-h-12 items-center gap-1 border-b border-border"><span className="min-w-0 flex-1 text-sm">{b.tur.ad}</span><BelgeDurumu x={b} />{b.belge?.yol ? <BelgeAc id={b.belge.id} ad={b.tur.ad} /> : null}<BelgeGir pid={id} kisi={x.ad} tur={b.tur} bugun={bugun} alindi={b.belge?.alindi} bitis={b.belge?.bitis} var={!!b.belge} /></li>)}</ul></section>
          ))}
          {gorev.length ? <section className={KART}><KartBasi baslik="İşlemler" sag={`${gorev.filter((g) => !g.yapildi_at).length} açık`} /><ul>{gorev.map((g) => <GorevSatir key={g.id} g={g} bugun={bugun} />)}</ul></section> : null}
        </div>
        <aside className="grid gap-4">
          <section className={cn(KART, "p-4")}><Bilgi L={[["İşe Giriş", <span key="g" className="sayi">{ggaayyyy(x.ise_giris)}</span>], ["Telefon", x.telefon ? <a key="t" href={`tel:${x.telefon.replace(/[^\d+]/g, "")}`} className="sayi underline">{x.telefon}</a> : null], ["Beden, Ayakkabı", [x.beden, x.ayakkabi].filter(Boolean).join(", ")], ["Ehliyet", x.ehliyet], ["Kalan İzin", <span key="k" className="sayi">{sayiYaz(kalanIzin(x, izin))} gün</span>]]} />
            <div className="mt-4 border-t border-border pt-4"><p className="mb-2 flex justify-between text-sm"><span>{yil} Mesaisi</span><span className={cn("sayi", mt ? YAZI[mt] : "text-muted-foreground")}>{sayiYaz(mesai)} / {MESAI_SINIR}</span></p><Cubuk dolu={mesai} toplam={MESAI_SINIR} ton={mt ?? undefined} renk={mt ? undefined : "#C27A3E"} /></div></section>
          <section className={KART}><KartBasi baslik="İzinler" />{izin.length ? <ul>{izin.map((i) => <li key={i.id} className="flex items-center gap-2 border-t border-border py-2 pr-2 pl-4 text-sm first:border-t-0"><span className="min-w-0 flex-1"><span className="block font-medium">{IZIN_AD[i.tur]}</span><span className="sayi block text-xs text-muted-foreground">{ggaayyyy(i.bas)} – {ggaayyyy(i.bit)}</span></span><span className="sayi">{sayiYaz(Number(i.gun))} gün</span><Islem gorunum="ikon" className="ring-0" baslik="İzni Sil" aciklama={`${ggaayyyy(i.bas)} – ${ggaayyyy(i.bit)} ${IZIN_AD[i.tur]} silinsin mi?`} onay="Sil" islem={izinSil.bind(null, i.id)}><Trash2 aria-label="İzni sil" /></Islem></li>)}</ul> : <p className="p-4 t-yan">Kayıtlı izin yok.</p>}</section>
        </aside>
      </div>
    </>
  );
}
export default function Sayfa({ params }: { params: Promise<{ id: string }> }) { return <Bekleme><Icerik params={params} /></Bekleme>; }

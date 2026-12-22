// Personel: liste ve seçili kişinin özeti. Kişinin bütün dosyası /ik/personel/[id] sayfasındadır.
import Link from "next/link";
import { Lock, Plus, Search } from "lucide-react";
import { BelgeAc, MenuDugme } from "@/components/ik-dugme";
import { BelgeGir } from "@/components/ik-belge";
import { BasHarf, Bekleme, BelgeDurumu, Bilgi, Cubuk, Durum, KART, KisiAdi, YAZI } from "@/components/ik";
import { Islem } from "@/components/islem";
import { BosDurum, Sayfalama } from "@/components/parca";
import { BELGE_SUTUN, PERSONEL_SUTUN, YER_AD, belgeOzet, belgeler, ggaayyyy, kalanIzin, sayiYaz, type Belge, type BelgeTur, type Izin, type Personel } from "@/lib/ik";
import { kvkkTamam, personelEkle } from "@/lib/ik-islem";
import { kapi, yerler } from "@/lib/ik-kapi";
import { adres } from "@/lib/liste";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { cn } from "@/lib/utils";

export const metadata = { title: "Personel · AtOlye 2.0" };
type Sorgu = Promise<{ k?: string; q?: string; s?: string; sayfa?: string }>;
const BOY = 25;

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, yonetici } = await kapi("/ik/personel");
  const bugun = bugunTr();
  const [P, T, B, I, Y, A] = await Promise.all([
    hepsi<Personel>((s) => s.from("ik_personel").select(PERSONEL_SUTUN).is("cikis", null).order("ad"), sb),
    sb.from("ik_belge_tur").select("id,ad,grup,zorunlu,sureli,dosya,marka,sira").order("sira"),
    hepsi<Belge>((s) => s.from("ik_belge").select(BELGE_SUTUN).order("id"), sb),
    hepsi<Izin>((s) => s.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").eq("tur", "yillik").order("id"), sb),
    yerler(sb), sb.from("ik_ayar").select("v").eq("k", "kvkk").maybeSingle(),
  ]);
  const acik = A.data?.v === "tamam", turler = (T.data ?? []) as BelgeTur[];
  const S = P.map((x) => { const L = belgeler(x, turler, B, bugun); return { ...x, L, o: belgeOzet(L), saha: L.filter((b) => b.tur.marka && (b.durum === "tamam" || b.durum === "yakin")).map((b) => b.tur.marka).join(", ") }; });
  const k = ["fabrika", "saha", "ofis", "eksik"].includes(p.k ?? "") ? p.k! : "tumu", q = (p.q ?? "").trim().toLocaleLowerCase("tr");
  const uyar = (x: (typeof S)[number], g: string) => g === "tumu" || (g === "eksik" ? x.o.eksik > 0 : x.yer === g);
  const L = S.filter((x) => uyar(x, k) && (!q || x.ad.toLocaleLowerCase("tr").includes(q)));
  const sayfa = Math.min(Math.max(1, +(p.sayfa ?? 1) || 1), Math.max(1, Math.ceil(L.length / BOY)));
  const G = L.slice((sayfa - 1) * BOY, sayfa * BOY), sec = L.find((x) => x.id === +(p.s ?? 0)) ?? G[0];
  const git = (d: Record<string, string | undefined>) => adres("/ik/personel", { k: p.k, q: p.q, sayfa: p.sayfa, ...d });
  const ekle = acik ? (
    <MenuDugme yol="/ik/personel"><Islem gorunum="birincil" className="h-8 px-3 max-sm:size-8 max-sm:px-0 max-sm:text-[0px]" baslik="Yeni Personel" aciklama="T.C. kimlik no, maaş ve sağlık bilgisi yazılmaz." onay="Personeli Ekle" islem={personelEkle}
      alanlar={[{ k: "ad", etiket: "Ad Soyad", zorunlu: true }, { k: "gorev", etiket: "Görev" }, { k: "yer", etiket: "Bölüm ya da Montaj Ekibi", tip: "select", zorunlu: true, secenek: [["", "Seç"], ...Y.secenek] }, { k: "giris", etiket: "İşe Giriş Tarihi", tip: "date", zorunlu: true, ilk: bugun },
        { k: "izin", etiket: "Bugünkü Kalan Yıllık İzin (Gün)", zorunlu: true, ilk: "0" }, { k: "liste", etiket: "İşe Giriş Yapılacaklar Listesi", tip: "select", zorunlu: true, ilk: "evet", secenek: [["evet", "Aç (yeni işe giren)"], ["hayir", "Açma (zaten çalışıyor)"]] }]}><Plus aria-hidden />Yeni Personel</Islem></MenuDugme>
  ) : null;
  if (!P.length) return (
    <>{ekle}<h1 className="sr-only">Personel</h1>
      {acik ? <BosDurum baslik="Henüz Personel Yok">Yeni Personel düğmesiyle ilk kişiyi ekle.</BosDurum> : (
        <section className={cn(KART, "mx-auto mt-6 grid max-w-xl justify-items-center gap-3 p-8 text-center")}>
          <span className="grid size-12 place-items-center rounded-2xl bg-warn-soft text-warn"><Lock className="size-6" aria-hidden /></span>
          <h2 className="t-bolum">Personel Girişi KVKK Adımını Bekliyor</h2>
          <p className="t-yan">Personel bilgisi yurt dışındaki sunucuda duracak. Avukat sözleşme ve bildirim adımını onaylayınca yönetici bu kilidi açar.</p>
          {yonetici ? <Islem gorunum="birincil" baslik="KVKK Adımı Tamam mı?" aciklama="Avukat onayı alındıysa personel girişini aç. Kimin ne zaman açtığı kaydedilir." onay="Evet, Girişi Aç" islem={kvkkTamam}>KVKK Adımı Tamam</Islem> : <Durum ton="warn">Yönetici onayı bekleniyor</Durum>}
        </section>)}
    </>
  );
  const onem = { bitti: 0, eksik: 1, yakin: 2, tamam: 3, yok: 4 };
  return (
    <>{ekle}<h1 className="sr-only">Personel</h1>
      <div className="grid items-start gap-3 lg:grid-cols-[1fr_340px]">
        <section className={cn(KART, "min-w-0")}>
          <header className="flex flex-wrap items-center justify-between gap-2 p-3">
            <nav aria-label="Süzgeç" className="anahtar">{([["tumu", "Tümü"], ["fabrika", "Fabrika"], ["saha", "Montaj"], ["ofis", "Ofis"], ["eksik", "Eksik Belge"]] as const).map(([v, a]) => <Link key={v} href={git({ k: v === "tumu" ? undefined : v, sayfa: undefined, s: undefined })} aria-current={k === v ? "true" : undefined} className="anahtar-oge">{a}<span className="sayi text-xs">{S.filter((x) => uyar(x, v)).length}</span></Link>)}</nav>
            <form role="search" className="relative max-sm:w-full">{p.k ? <input type="hidden" name="k" value={p.k} /> : null}<Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden /><input name="q" defaultValue={p.q} aria-label="İsim ara" placeholder="İsim Ara" className="h-9 w-full rounded-[10px] border border-input bg-card pr-3 pl-9 text-base outline-none focus-visible:ring-2 focus-visible:ring-navy sm:w-48 md:text-sm" /></form>
          </header>
          <div role="table" aria-label="Personel" className="text-sm">
            <div role="row" className="grid grid-cols-[1fr_auto] gap-3 border-b border-border px-3 pb-2 t-kucuk md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_90px_150px_70px]"><span role="columnheader">Personel</span><span role="columnheader" className="max-md:hidden">Bölüm / Ekip</span><span role="columnheader" className="max-md:hidden">Saha</span><span role="columnheader">Özlük Dosyası</span><span role="columnheader" className="text-right max-md:hidden">Kalan İzin</span></div>
            {G.map((x) => (
              <div role="row" key={x.id} className={cn("relative grid min-h-[47px] grid-cols-[1fr_auto] items-center gap-3 border-b border-border px-3 py-1.5 last:border-b-0 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_90px_150px_70px]", x.id === sec?.id ? "bg-satir-secili" : "hover:bg-tile")}>
                <Link href={git({ s: String(x.id) })} scroll={false} aria-label={x.ad} aria-current={x.id === sec?.id ? "true" : undefined} className="absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-navy focus-visible:ring-inset" />
                <span role="cell" className="min-w-0"><KisiAdi ad={x.ad} alt={x.gorev} /></span><span role="cell" className="truncate max-md:hidden">{Y.ad(x)}</span><span role="cell" className={cn("truncate max-md:hidden", !x.saha && "text-muted-foreground")}>{x.yer === "saha" ? x.saha || "Pasaport Yok" : YER_AD[x.yer]}</span>
                <span role="cell" className="flex items-center gap-2.5"><Cubuk dolu={x.o.tamam} toplam={x.o.toplam} ton={x.o.ton} className="w-[74px]" /><span className={cn("sayi", x.o.ton === "done" ? "text-muted-foreground" : YAZI[x.o.ton])}>{x.o.tamam}/{x.o.toplam}</span></span><span role="cell" className="sayi text-right max-md:hidden">{sayiYaz(kalanIzin(x, I))} gün</span>
              </div>
            ))}
            {!L.length ? <p className="px-5 py-10 text-center t-yan">Uyan personel yok.</p> : null}
          </div>
          {L.length > BOY ? <div className="px-3 pb-3"><Sayfalama sayfa={sayfa} toplam={L.length} boy={BOY} git={(n) => git({ sayfa: String(n), s: undefined })} /></div> : null}
        </section>
        {sec ? (
          <aside className={KART} aria-label={sec.ad}>
            <header className="flex items-center gap-3 border-b border-border p-4"><BasHarf ad={sec.ad} boy={52} /><span className="min-w-0 flex-1"><b className="block truncate text-[17px] font-semibold">{sec.ad}</b><span className="t-yan">{sec.gorev ?? "Görev Yazılmadı"}</span></span>{sec.o.eksik ? <Durum ton="late">{sec.o.eksik} Eksik</Durum> : <Durum ton={sec.o.ton}>{sec.o.yakin ? `${sec.o.yakin} Yakında` : "Tamam"}</Durum>}</header>
            <div className="border-b border-border p-4"><Bilgi L={[[sec.yer === "saha" ? "Ekip" : "Bölüm", Y.ad(sec)], ["İşe Giriş", <span key="g" className="sayi">{ggaayyyy(sec.ise_giris)}</span>], ...(sec.yer === "saha" ? [["Çıkabildiği Sahalar", sec.saha] as [string, React.ReactNode]] : []), ["Beden, Ayakkabı", [sec.beden, sec.ayakkabi].filter(Boolean).join(", ")], ["Ehliyet", sec.ehliyet]]} /></div>
            <div className="p-4"><div className="mb-1 flex items-baseline justify-between"><h2 className="font-semibold">Belgeler</h2><span className="t-kucuk">{sec.o.toplam} belgenin {sec.o.tamam} tanesi tamam</span></div>
              <ul>{sec.L.filter((b) => b.durum !== "yok").sort((a, b) => onem[a.durum] - onem[b.durum]).slice(0, 6).map((b) => <li key={b.tur.id} className="flex min-h-9 items-center gap-1 border-b border-border last:border-b-0"><span className="min-w-0 flex-1 truncate text-sm">{b.tur.ad}</span><BelgeDurumu x={b} />{b.belge?.yol && b.durum === "tamam" ? <BelgeAc id={b.belge.id} ad={b.tur.ad} /> : <BelgeGir key={sec.id} pid={sec.id} kisi={sec.ad} tur={b.tur} bugun={bugun} alindi={b.belge?.alindi} bitis={b.belge?.bitis} var={!!b.belge} />}</li>)}</ul>
              <Link href={`/ik/personel/${sec.id}`} className="mt-3 flex h-10 items-center justify-center rounded-[10px] border border-input text-sm font-medium outline-none hover:bg-tile focus-visible:ring-2 focus-visible:ring-navy">Dosyanın Tamamını Aç</Link></div>
          </aside>
        ) : null}
      </div>
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

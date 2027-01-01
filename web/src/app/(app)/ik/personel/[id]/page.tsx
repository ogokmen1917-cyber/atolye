// Personel kartı: belgeler, makine yetkileri, işler, zimmet, okuduğu dokümanlar ve geçmiş. Karttaki her şey kendi kaynağına bağlıdır.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LogOut, Pencil, Plus, Trash2, X, Check } from "lucide-react";
import { DosyaAc } from "@/components/eys-dugme";
import { SatirCizgi, Seviye } from "@/components/eys";
import { BelgeAc, Tikla } from "@/components/ik-dugme";
import { BelgeGir } from "@/components/ik-belge";
import { BasHarf, Bekleme, BelgeDurumu, Cubuk, Durum, GorevSatir, KART, KartBasi, YAZI } from "@/components/ik";
import { Islem } from "@/components/islem";
import { Maas, type MaasKayit } from "@/components/ik-maas";
import { SEVIYE } from "@/lib/eys";
import { yetkiKarar, yetkiOner, zimmetIade, zimmetVer } from "@/lib/eys-islem";
import { BELGE_SUTUN, GOREV_SUTUN, IZIN_AD, MESAI_SINIR, PERSONEL_SUTUN, TUR_SUTUN, belgeOzet, belgeler, ggaayyyy, kalanIzin, mesaiTon, sayiYaz, type Belge, type BelgeTur, type Gorev, type Izin, type Personel } from "@/lib/ik";
import { izinSil, personelCikis, personelDuzenle } from "@/lib/ik-islem";
import { kapi, yerAnahtar, yerler } from "@/lib/ik-kapi";
import { makineAdlari } from "@/lib/makine-veri";
import { bugunTr, kisaAd } from "@/lib/satis";
import { cn } from "@/lib/utils";

export const metadata = { title: "Personel Kartı · AtOlye 2.0" };
type Mes = { gun: string; saat: number; siparis_id: number | null; siparis: { no: string; bayi: { ad: string } | null } | null };

type Sorgu = Promise<{ m?: string }>;
async function Icerik({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Sorgu }) {
  const id = +(await params).id, sabit = (await searchParams).m === "brut" ? "brut" as const : "net" as const;
  const { sb, ik, yonetici } = await kapi("/ik/personel");
  if (!Number.isInteger(id) || !ik) notFound();
  const bugun = bugunTr(), yil = bugun.slice(0, 4), ay = bugun.slice(0, 7);
  const [K, T, B, I, G, M, Y, YT, MK, Z, OK, D, E, MS] = await Promise.all([
    sb.from("ik_personel").select(PERSONEL_SUTUN).eq("id", id).maybeSingle(), sb.from("ik_belge_tur").select(TUR_SUTUN).order("sira"), sb.from("ik_belge").select(BELGE_SUTUN).eq("personel_id", id), sb.from("ik_izin").select("id,personel_id,tur,bas,bit,gun").eq("personel_id", id).order("bas", { ascending: false }),
    sb.from("ik_gorev").select(GOREV_SUTUN).eq("personel_id", id).order("son_gun"), sb.from("ik_mesai").select("gun,saat,siparis_id,siparis(no,bayi(ad))").eq("personel_id", id).eq("durum", "onayli").gte("gun", yil + "-01-01").order("gun", { ascending: false }), yerler(sb),
    sb.from("makine_yetki").select("makine_id,seviye,onay_at").eq("personel_id", id), sb.from("makine").select("id,ad,marka,model,demirbas_kodu").neq("durum", "kullanim_disi").order("id"), sb.from("ik_zimmet").select("id,ad,verildi,yenileme,iade").eq("personel_id", id).order("verildi", { ascending: false }),
    sb.from("ik_okuma").select("dokuman_id,tarih").eq("personel_id", id), sb.from("ik_dokuman").select("id,ad,yol").eq("durum", "yururlukte").eq("herkes", true).order("id"), sb.from("ik_belge_eski").select("id,tur_id,alindi,bitis,yol").eq("personel_id", id).order("alindi", { ascending: false }),
    // Maaş: yetkisi olmayana satır güvenliği boş döner, bölüm çizilmez.
    sb.from("ik_maas").select("gecerli,net,tur").eq("personel_id", id).lte("gecerli", bugun).order("gecerli", { ascending: false }).limit(1),
  ]);
  const maas = ((MS.data ?? []) as MaasKayit[])[0] ?? null;
  const x = K.data as Personel | null;
  if (!x) notFound();
  const izin = (I.data ?? []) as Izin[], tur = (T.data ?? []) as BelgeTur[], L = belgeler(x, tur, (B.data ?? []) as Belge[], bugun), o = belgeOzet(L), gorev = ((G.data ?? []) as Gorev[]).filter((g) => !g.yapildi_at);
  const mes = (M.data ?? []) as unknown as Mes[], top = mes.reduce((t, m) => t + Number(m.saat), 0), ayM = mes.filter((m) => m.gun.startsWith(ay)).reduce((t, m) => t + Number(m.saat), 0), mt = mesaiTon(top);
  const makine = makineAdlari((MK.data ?? []) as { id: number; ad: string; marka: string | null; model: string | null; demirbas_kodu: string | null }[]), yetki = ((YT.data ?? []) as { makine_id: number; seviye: number; onay_at: string | null }[]).map((y) => ({ ...y, ad: makine.find((m) => m.id === y.makine_id)?.ad ?? "Kullanım dışı makine" }));
  const zimmet = (Z.data ?? []) as { id: number; ad: string; verildi: string; yenileme: string | null; iade: string | null }[], okudu = new Map(((OK.data ?? []) as { dokuman_id: number; tarih: string }[]).map((r) => [r.dokuman_id, r.tarih])), dok = (D.data ?? []) as { id: number; ad: string; yol: string | null }[], eski = (E.data ?? []) as { id: number; tur_id: number; alindi: string; bitis: string | null; yol: string | null }[];
  const isler = [...new Map(mes.filter((m) => m.siparis_id).map((m) => [m.siparis_id!, m])).values()].map((m) => ({ ...m, saat: mes.filter((k) => k.siparis_id === m.siparis_id).reduce((t, k) => t + Number(k.saat), 0) }));
  const turAd = new Map(tur.map((t) => [t.id, t.ad])), izinde = izin.find((i) => i.bas <= bugun && i.bit >= bugun);
  const gecmis = [...eski.map((e) => ({ k: "e" + e.id, gun: e.alindi, ad: turAd.get(e.tur_id) ?? "Belge", alt: `Önceki belge${e.bitis ? `, ${ggaayyyy(e.bitis)} tarihine kadar` : ""}`, yol: e.yol })), ...izin.map((i) => ({ k: "i" + i.id, gun: i.bas, ad: IZIN_AD[i.tur], alt: `${sayiYaz(Number(i.gun))} gün`, yol: null })), ...zimmet.flatMap((z) => [{ k: "z" + z.id, gun: z.verildi, ad: "Zimmet", alt: `${z.ad} verildi`, yol: null }, ...(z.iade ? [{ k: "zi" + z.id, gun: z.iade, ad: "Zimmet", alt: `${z.ad} iade alındı`, yol: null }] : [])]), ...yetki.filter((y) => y.onay_at).map((y) => ({ k: "y" + y.makine_id, gun: y.onay_at!.slice(0, 10), ad: "Makine Yetkisi", alt: `${y.ad}, ${SEVIYE[y.seviye]}`, yol: null })), ...mes.slice(0, 12).map((m, i) => ({ k: "m" + i, gun: m.gun, ad: "Mesai", alt: [m.siparis?.no, `${sayiYaz(Number(m.saat))} saat`].filter(Boolean).join(", "), yol: null }))].sort((a, b) => b.gun.localeCompare(a.gun)).slice(0, 25);
  const SAYI: [string, React.ReactNode, string?][] = [["İşe Giriş", x.ise_giris ? ggaayyyy(x.ise_giris) : "–"], ["Belge", `${o.tamam}/${o.toplam}`, o.eksik ? "text-late" : undefined], ["Makine", String(yetki.filter((y) => y.onay_at).length)], ["Bu Ay Mesai", `${sayiYaz(ayM)} sa`], ["Kalan İzin", `${sayiYaz(kalanIzin(x, izin))} gün`]];
  // Üstteki dört özet kutusu: kartın tamamını okumadan kişinin durumu görülsün.
  const yillik = izin.filter((i) => i.tur === "yillik" && i.bas.startsWith(yil)), kullanilan = yillik.reduce((t, i) => t + Number(i.gun), 0);
  const sureli = L.filter((b) => b.belge?.bitis && b.durum !== "yok").sort((a, b) => a.belge!.bitis!.localeCompare(b.belge!.bitis!)), ilkBiten = sureli.find((b) => b.belge!.bitis! >= bugun);
  const secg = L.filter((b) => (b.tur.sutun ?? b.tur.grup) === "secg" && b.durum !== "yok"), secgTamam = secg.filter((b) => b.durum === "tamam" || b.durum === "yakin").length, secgSonraki = secg.filter((b) => b.belge?.bitis && b.belge.bitis >= bugun).sort((a, b) => a.belge!.bitis!.localeCompare(b.belge!.bitis!))[0];
  const OZET: { ad: string; alt: string; yol: string; L: [string, React.ReactNode, string?][] }[] = [
    { ad: "İzin", alt: yil, yol: "#izinler", L: [["Kalan", `${sayiYaz(kalanIzin(x, izin))} gün`], ["Kullanılan", `${sayiYaz(kullanilan)} gün`], ["Son izin", izin[0] ? `${ggaayyyy(izin[0].bas).slice(0, 5)} – ${ggaayyyy(izin[0].bit).slice(0, 5)}` : "–"]] },
    { ad: "Belgeler", alt: `${o.toplam} belge`, yol: "#belgeler", L: [["Geçerli", String(o.tamam)], ["Bitiyor", o.yakin ? `${o.yakin}${ilkBiten ? " · " + ggaayyyy(ilkBiten.belge!.bitis) : ""}` : "0", o.yakin ? "text-warn" : undefined], ["Eksik", String(o.eksik), o.eksik ? "text-late" : undefined]] },
    { ad: "İSG", alt: "SEÇ-G belgeleri", yol: "#belgeler", L: [["Tamam", `${secgTamam}/${secg.length}`, secgTamam < secg.length ? "text-late" : undefined], ["Sıradaki yenileme", secgSonraki ? ggaayyyy(secgSonraki.belge!.bitis) : "–"], ["Zimmetli malzeme", String(zimmet.filter((z) => !z.iade).length)]] },
    { ad: "Mesai", alt: yil, yol: "#mesai", L: [["Bu ay", `${sayiYaz(ayM)} saat`], ["Yıl", `${sayiYaz(top)} / ${MESAI_SINIR}`, mt ? YAZI[mt] : undefined], ["Mesai yaptığı iş", String(isler.length)]] },
  ];
  return (
    <>
      <header className={cn(KART, "mb-3 flex flex-wrap items-center gap-x-4 gap-y-3 p-4")}>
        <Link href={`/ik/personel?s=${id}`} aria-label="Personel listesine dön" className="grid size-9 place-items-center rounded-xl hover:bg-navy-soft"><ArrowLeft className="size-[18px]" aria-hidden /></Link><BasHarf ad={x.ad} boy={48} /><div className="min-w-0 flex-1 basis-40"><h1 className="t-sayfa">{x.ad}</h1><p className="t-yan">{[x.gorev, Y.ad(x)].filter(Boolean).join(", ")}</p></div>
        <dl className="flex flex-wrap gap-x-5 gap-y-2">{SAYI.map(([k, v, r]) => <div key={k} className="border-l border-border pl-4 first:border-l-0 first:pl-0"><dt className="t-kucuk">{k}</dt><dd className={cn("sayi text-sm font-semibold", r)}>{v}</dd></div>)}<div className="border-l border-border pl-4"><dt className="t-kucuk">Bugün</dt><dd>{x.cikis ? <Durum ton="yan">Ayrıldı</Durum> : izinde ? <Durum ton="warn">{IZIN_AD[izinde.tur]}</Durum> : <Durum ton="done">İşte</Durum>}</dd></div></dl>
        {x.cikis ? null : <span className="flex gap-2"><Islem gorunum="ikon" baslik="Kartı Düzenle" islem={personelDuzenle.bind(null, id)} alanlar={[{ k: "ad", etiket: "Ad Soyad", zorunlu: true, ilk: x.ad }, { k: "gorev", etiket: "Görev", ilk: x.gorev ?? "" }, { k: "yer", etiket: "Bölüm ya da Montaj Ekibi", tip: "select", zorunlu: true, ilk: yerAnahtar(x), secenek: Y.secenek }, { k: "izin", etiket: `Yıllık İzin Bakiyesi (${ggaayyyy(x.izin_bakiye_tarih)} İtibarıyla)`, zorunlu: true, ilk: String(x.izin_bakiye).replace(".", ",") }, { k: "telefon", etiket: "Telefon", tip: "tel", ilk: x.telefon ?? "" }, { k: "beden", etiket: "Beden", ilk: x.beden ?? "" }, { k: "ayakkabi", etiket: "Ayakkabı", ilk: x.ayakkabi ?? "" }, { k: "ehliyet", etiket: "Ehliyet", ilk: x.ehliyet ?? "" }]}><Pencil aria-label="Düzenle" /></Islem>
          <Islem gorunum="ikon" className="text-late" baslik="İşten Çıkış" aciklama="Kişi listelerden kalkar, dosyası saklanır ve çıkış işleri açılır. SGK bildirimi için son gün, çıkıştan 10 gün sonradır." onay="Çıkışı Yap" islem={personelCikis.bind(null, id)} alanlar={[{ k: "tarih", etiket: "Çıkış Tarihi", tip: "date", zorunlu: true, ilk: bugun }]}><LogOut aria-label="İşten çıkış" /></Islem></span>}
      </header>
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {OZET.map((k) => (
          <section key={k.ad} aria-label={`${k.ad} özeti`} className={cn(KART, "min-w-0 px-4 py-3")}>
            <h2 className="flex items-baseline gap-2"><a href={k.yol} className="outline-none hover:underline focus-visible:ring-2 focus-visible:ring-navy">{k.ad}</a><span className="t-kucuk font-normal tracking-normal normal-case">{k.alt}</span></h2>
            <dl className="mt-2">{k.L.map(([a, v, r]) => <div key={a} className="flex justify-between gap-3 border-t border-(--satir-cizgi) py-1.5 text-sm"><dt className="text-muted-foreground">{a}</dt><dd className={cn("sayi font-medium", r)}>{v}</dd></div>)}</dl>
          </section>
        ))}
      </div>
      {maas ? <Maas pid={id} bugun={bugun} kayit={maas} yil={+yil} ay={+bugun.slice(5, 7) - 1} sabit={sabit} adres={(m) => `/ik/personel/${id}${m === "brut" ? "?m=brut" : ""}`} /> : null}
      <div className={cn("grid items-start gap-3 md:grid-cols-2 xl:grid-cols-[360px_minmax(0,1fr)_300px]", maas && "mt-3")}>
        <section id="belgeler" className={cn(KART, "min-w-0 scroll-mt-28")}><KartBasi baslik="Belgeler" sag={o.eksik ? <Durum ton="late">{o.eksik} Eksik</Durum> : undefined} />
          {(["ozluk", "secg", "meslek"] as const).map((g) => { const S = L.filter((b) => (b.tur.sutun ?? b.tur.grup) === g); return S.length ? <div key={g} className="px-4 pt-3 last:pb-3"><h3 className="t-kucuk font-medium">{{ ozluk: "Özlük", secg: "SEÇ-G", meslek: "Meslek" }[g]}</h3><ul>{S.map((b) => <li key={b.tur.id} className="flex min-h-10 items-center gap-0.5 border-b border-border last:border-b-0"><span className="min-w-0 flex-1 text-sm leading-snug">{b.tur.ad}</span><BelgeDurumu x={b} />{b.belge?.yol ? <BelgeAc id={b.belge.id} ad={b.tur.ad} /> : null}<BelgeGir pid={id} kisi={x.ad} tur={b.tur} bugun={bugun} alindi={b.belge?.alindi} bitis={b.belge?.bitis} var={!!b.belge} /></li>)}</ul></div> : null; })}</section>
        <div className="grid grid-cols-1 min-w-0 gap-3">
          <section className={KART}><KartBasi baslik="Kullanabildiği Makineler" sag={x.cikis ? undefined : <Islem className="h-9 px-3" baslik="Yetki Ekle" aciklama={yonetici ? "Senin eklediğin yetki hemen geçerli olur." : "Yetki üretim müdürünün onayından sonra geçerli olur."} islem={yetkiOner} alanlar={[{ k: "personel", etiket: "Kişi", tip: "select", zorunlu: true, ilk: String(id), secenek: [[String(id), x.ad]] }, { k: "makine", etiket: "Makine", tip: "select", zorunlu: true, secenek: [["", "Seç"], ...makine.map((m) => [String(m.id), m.ad] as [string, string])] }, { k: "seviye", etiket: "Seviye", tip: "select", zorunlu: true, ilk: "2", secenek: [["1", "Öğreniyor (yanında biriyle)"], ["2", "Kullanır"], ["3", "Öğretir"]] }]}><Plus aria-hidden />Yetki Ekle</Islem>} />
            {yetki.length ? <ul className="px-4">{yetki.map((y) => <SatirCizgi key={y.makine_id} sol={<Link href={`/makine/${y.makine_id}`} className="font-medium underline decoration-border underline-offset-4 hover:decoration-foreground">{y.ad}</Link>} sag={<span className="flex items-center gap-3"><span className="flex items-center gap-2"><Seviye n={y.seviye} />{SEVIYE[y.seviye]}</span>{y.onay_at ? <span className="sayi w-20 text-muted-foreground">{ggaayyyy(y.onay_at)}</span> : <Durum ton="warn">Onay Bekliyor</Durum>}{yonetici && !y.onay_at ? <Tikla islem={yetkiKarar.bind(null, id, y.makine_id, true)} etiket="Onayla" className="grid size-8 place-items-center rounded-lg bg-navy text-white"><Check className="size-4" aria-hidden /></Tikla> : null}{yonetici ? <Tikla islem={yetkiKarar.bind(null, id, y.makine_id, false)} etiket={`${y.ad} yetkisini kaldır`} className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-late-soft hover:text-late"><X className="size-4" aria-hidden /></Tikla> : null}</span>} />)}</ul> : <p className="p-4 t-yan">Makine yetkisi yazılmadı.</p>}</section>
          <section id="mesai" className={cn(KART, "scroll-mt-28")}><KartBasi baslik="Mesai Yaptığı İşler" sag={yil} />{isler.length ? <ul className="px-4">{isler.slice(0, 10).map((m) => <SatirCizgi key={m.siparis_id} sol={<><Link href={`/siparis/${m.siparis_id}`} className="sayi mr-3 font-semibold text-primary hover:underline">{m.siparis?.no}</Link>{kisaAd(m.siparis?.bayi?.ad ?? "")}</>} sag={<span className="sayi">{sayiYaz(m.saat)} sa</span>} />)}</ul> : <p className="p-4 t-yan">Bu yıl siparişe yazılmış mesaisi yok.</p>}
            <div className="border-t border-border p-4"><p className="mb-2 flex justify-between text-sm"><span>{yil} Mesaisi</span><span className={cn("sayi", mt ? YAZI[mt] : "text-muted-foreground")}>{sayiYaz(top)} / {MESAI_SINIR}</span></p><Cubuk dolu={top} toplam={MESAI_SINIR} ton={mt ?? undefined} renk={mt ? undefined : "#C27A3E"} /></div></section>
          {gorev.length ? <section className={KART}><KartBasi baslik="Açık İşler" sag={`${gorev.length} iş`} /><ul>{gorev.map((g) => <GorevSatir key={g.id} g={g} bugun={bugun} />)}</ul></section> : null}
          <section id="izinler" className={cn(KART, "scroll-mt-28")}><KartBasi baslik="İzinler" />{izin.length ? <ul className="px-4">{izin.slice(0, 12).map((i) => <SatirCizgi key={i.id} sol={<b className="font-medium">{IZIN_AD[i.tur]}</b>} alt={<span className="sayi">{ggaayyyy(i.bas)} – {ggaayyyy(i.bit)}</span>} sag={<span className="flex items-center gap-1"><span className="sayi">{sayiYaz(Number(i.gun))} gün</span><Islem gorunum="ikon" className="ring-0" baslik="İzni Sil" aciklama={`${ggaayyyy(i.bas)} – ${ggaayyyy(i.bit)} ${IZIN_AD[i.tur]} silinsin mi?`} onay="Sil" islem={izinSil.bind(null, i.id)}><Trash2 aria-label="İzni sil" /></Islem></span>} />)}</ul> : <p className="p-4 t-yan">Kayıtlı izin yok.</p>}</section>
        </div>
        <aside className="grid grid-cols-1 min-w-0 gap-3 md:max-xl:col-span-2 md:max-xl:grid-cols-2">
          <section className={cn(KART, "p-4")}><ul><SatirCizgi sol="Telefon" sag={x.telefon ? <a href={`tel:${x.telefon.replace(/[^\d+]/g, "")}`} className="sayi underline">{x.telefon}</a> : "–"} /><SatirCizgi sol="Beden, Ayakkabı" sag={[x.beden, x.ayakkabi].filter(Boolean).join(", ") || "–"} /><SatirCizgi sol="Ehliyet" sag={x.ehliyet ?? "–"} /></ul></section>
          <section className={KART}><KartBasi baslik="Zimmet" sag={<Islem gorunum="ikon" className="ring-0" baslik="Zimmet Ver" islem={zimmetVer.bind(null, id)} alanlar={[{ k: "ad", etiket: "Malzeme", zorunlu: true, ipucu: "ör. Emniyet kemeri" }, { k: "verildi", etiket: "Verildiği Gün", tip: "date", zorunlu: true, ilk: bugun }, { k: "yenileme", etiket: "Yenileme Günü", tip: "date" }]}><Plus aria-label="Zimmet ver" /></Islem>} />{zimmet.some((z) => !z.iade) ? <ul className="px-4">{zimmet.filter((z) => !z.iade).map((z) => <SatirCizgi key={z.id} sol={z.ad} alt={z.yenileme ? <span className={cn("sayi", z.yenileme < bugun && "text-late")}>Yenileme {ggaayyyy(z.yenileme)}</span> : undefined} sag={<Islem gorunum="hayalet" className="h-8 px-2 text-muted-foreground" baslik="İade Al" aciklama={`${z.ad} iade alındı olarak yazılsın mı?`} onay="İade Al" islem={zimmetIade.bind(null, z.id)}>İade</Islem>} />)}</ul> : <p className="p-4 t-yan">Üstünde zimmet yok.</p>}</section>
          <section className={KART}><KartBasi baslik="Okuduğu Dokümanlar" sag={<span className="sayi">{dok.filter((d) => okudu.has(d.id)).length}/{dok.length}</span>} /><ul className="max-h-64 overflow-y-auto px-4">{[...dok].sort((a, b) => +okudu.has(a.id) - +okudu.has(b.id)).map((d) => <SatirCizgi key={d.id} sol={<Link href={`/ik/dokuman?s=${d.id}`} className="underline decoration-border underline-offset-4">{d.ad}</Link>} sag={okudu.has(d.id) ? <Durum ton="done" sayi>{ggaayyyy(okudu.get(d.id))}</Durum> : <Durum ton="late">Okumadı</Durum>} />)}</ul></section>
          <section id="gecmis" className={KART}><KartBasi baslik="Geçmiş" />{gecmis.length ? <ul className="px-4">{gecmis.map((g) => <li key={g.k} className="flex gap-3 border-b border-border py-2 text-sm last:border-b-0"><span className="sayi w-[74px] shrink-0 text-xs leading-5 text-muted-foreground">{ggaayyyy(g.gun)}</span><span className="min-w-0"><span className="block font-medium leading-snug">{g.yol ? <DosyaAc kova="ozluk" yol={g.yol} className="text-left underline">{g.ad}</DosyaAc> : g.ad}</span><span className="block t-kucuk">{g.alt}</span></span></li>)}</ul> : <p className="p-4 t-yan">Kayıt yok.</p>}</section>
        </aside>
      </div>
    </>
  );
}
export default function Sayfa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Sorgu }) { return <Bekleme><Icerik params={params} searchParams={searchParams} /></Bekleme>; }

import { Suspense } from "react";
import { IsListesi, IsSatiri } from "@/components/is-satiri";
import { ArrowUpDown, Funnel, Layers } from "lucide-react";
import { Acilir, AcilirSecenek, BosDurum, Grup, SayfaBasi, Sayfalama, Secim, SuzgecEtiketi, SuzgecGrubu } from "@/components/parca";
import { SIRALAR, adres, kategoriyeGore, siraOku, sirala } from "@/lib/liste";
import { ASAMALAR, ASAMA_AD, IS_SUTUN, baslik, katHex, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Açık Siparişler · AtOlye 2.0" };
type Sorgu = Promise<{ kayit?: string; uyari?: string; durum?: string; asama?: string; kat?: string; sor?: string; sira?: string; grup?: string; sayfa?: string }>;
const GRUP_SINIR = 6;
const SAYFA = 20;

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
async function Liste({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const tamam = p.durum === "tamam";
  const [tum, S, B] = await Promise.all([
    hepsi<Is>((s) => (tamam ? s.from("satis_liste").select(IS_SUTUN).eq("asama", "tamam") : s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)")).order("siparis_id"), sb),
    hepsi<{ id: number; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").not("sorumlu_id", "is", null).order("id"), sb),
    hepsi<{ siparis_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
  ]);
  // Üretimdeki işin en çok açık adımı olan bölümü; başka bölümler de varsa sayısı eklenir.
  const yer = new Map<number, string>();
  for (const [sid, L] of Map.groupBy(B, (b) => b.siparis_id)) {
    const ilk = [...L].sort((a, b) => b.adim - a.adim)[0];
    yer.set(sid, baslik(ilk.ad) + (L.length > 1 ? ` +${L.length - 1}` : ""));
  }
  const kategoriler = [...new Set(tum.map((x) => x.kategori ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  // Sorumlu süzgeci: "-" atanmamış işleri gösterir. Kimseye iş atanmadıysa süzgeç hiç görünmez.
  const sorumlu = new Map(S.map((x) => [x.id, x.sorumlu?.ad ?? ""]));
  const kimde = (x: Is) => sorumlu.get(x.siparis_id) ?? "";
  const kisiler = [...new Set(tum.map(kimde).filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
  const sira = siraOku(p.sira);
  const duz = p.grup === "yok" || !!p.kat || !!p.sor || !!p.asama;
  const kat = tum.filter((x) => (!p.kat || (x.kategori ?? "Diğer") === p.kat) && (!p.sor || (p.sor === "-" ? !kimde(x) : kimde(x) === p.sor)));
  const L = sirala(p.asama ? kat.filter((x) => x.asama === p.asama) : kat, sira);
  const git = (d: Record<string, string | undefined>) => adres("/satis", { durum: p.durum, asama: p.asama, kat: p.kat, sor: p.sor, sira: p.sira, grup: p.grup, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);

  return (
    <>
      <SayfaBasi baslik={tamam ? "Kapalı Siparişler" : "Açık Siparişler"} alt={tamam ? `${tum.length} tamamlanan iş` : `${tum.length} aktif iş`}>
        <Acilir ikon={ArrowUpDown} etiket="Sıra" deger={SIRALAR.find(([k]) => k === sira)?.[1].replace(" Göre", "")}>
          {SIRALAR.map(([k, ad]) => <AcilirSecenek key={k} href={git({ sira: k === "termin" ? undefined : k })} secili={sira === k}>{ad}</AcilirSecenek>)}
        </Acilir>
        <Acilir ikon={Layers} etiket="Grup" deger={duz ? "Yok" : "Kategori"}>
          <AcilirSecenek href={git({ grup: undefined, kat: undefined })} secili={!duz}>Kategoriye Göre</AcilirSecenek>
          <AcilirSecenek href={git({ grup: "yok", kat: undefined })} secili={duz && !p.kat}>Gruplama Yok</AcilirSecenek>
        </Acilir>
        <Acilir ikon={Funnel} etiket="Süzgeç" sayi={(p.sor ? 1 : 0) + (p.kat ? 1 : 0) + (tamam ? 1 : 0)} genis>
          <SuzgecGrubu ad="Durum" secenek={[{ href: git({ durum: undefined, asama: undefined }), ad: "Devam Eden", secili: !tamam }, { href: git({ durum: "tamam", asama: undefined }), ad: "Tamamlanan", secili: tamam }]} />
          {kisiler.length ? <SuzgecGrubu ad="Sorumlu" secenek={[{ href: git({ sor: undefined }), ad: "Herkes", secili: !p.sor }, ...kisiler.map((k) => ({ href: git({ sor: k }), ad: baslik(k), secili: p.sor === k })), { href: git({ sor: "-" }), ad: "Atanmamış", secili: p.sor === "-" }]} /> : null}
          <SuzgecGrubu ad="Kategori" secenek={[{ href: git({ kat: undefined }), ad: "Tümü", secili: !p.kat }, ...kategoriler.map((k) => ({ href: git({ kat: k }), ad: k.replace("OPET ", ""), secili: p.kat === k }))]} />
        </Acilir>
      </SayfaBasi>
      {p.kayit ? (
        <p role="status" className="mb-4 rounded-xl bg-done-soft px-4 py-3 text-sm text-[#1F6B45]">
          <b className="font-semibold">{p.kayit}</b> taslak olarak kaydedildi.{p.uyari ? ` Not: ${p.uyari}.` : ""}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {!tamam ? <Secim etiket="Aşama" secenek={[{ href: git({ asama: undefined }), ad: `Tümü ${kat.length}`, secili: !p.asama }, ...ASAMALAR.map(([k, ad]) => ({ href: git({ asama: k }), ad: `${ad} ${kat.filter((x) => x.asama === k).length}`, secili: p.asama === k }))]} /> : null}
        {tamam ? <SuzgecEtiketi href={git({ durum: undefined })}>Tamamlanan</SuzgecEtiketi> : null}
        {p.sor ? <SuzgecEtiketi href={git({ sor: undefined })}>Sorumlu: {p.sor === "-" ? "Atanmamış" : baslik(p.sor)}</SuzgecEtiketi> : null}
        {p.kat ? <SuzgecEtiketi href={git({ kat: undefined })}>{p.kat}</SuzgecEtiketi> : null}
      </div>

      {!L.length ? (
        <BosDurum baslik={p.asama ? `${ASAMA_AD[p.asama] ?? p.asama} aşamasında iş yok` : tamam ? "Tamamlanan iş yok" : "Aktif iş yok"}>{tamam ? "Hakedişi kapanan işler burada birikir." : "Başka bir aşama seç ya da Yeni Kayıt ile iş aç."}</BosDurum>
      ) : duz ? (
        <>
          <Grup renk={p.kat ? katHex(p.kat) : "#D9D5CA"} ad={p.kat ?? "Tüm İşler"} sayi={`${L.length} iş`} hepsi={p.kat ? { href: git({ kat: undefined, grup: undefined }), ad: "Tüm Kategoriler" } : undefined}>
            <IsListesi>{L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA).map((x) => <IsSatiri key={x.siparis_id} is={x} yer={yer.get(x.siparis_id)} />)}</IsListesi>
          </Grup>
          <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
        </>
      ) : (
        kategoriyeGore(L).map(([k, isler]) => (
          <Grup key={k} renk={katHex(k)} ad={k} sayi={`${isler.length} iş`} hepsi={isler.length > GRUP_SINIR ? { href: git({ kat: k }), ad: `${isler.length - GRUP_SINIR} İş Daha` } : undefined}>
            <IsListesi>{isler.slice(0, GRUP_SINIR).map((x) => <IsSatiri key={x.siparis_id} is={x} yer={yer.get(x.siparis_id)} />)}</IsListesi>
          </Grup>
        ))
      )}
    </>
  );
}

export default function Satis({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}>
      <Liste sp={searchParams} />
    </Suspense>
  );
}

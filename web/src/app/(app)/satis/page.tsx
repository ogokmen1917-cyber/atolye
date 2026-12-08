import { Suspense } from "react";
import { Plus } from "lucide-react";
import { IsListesi, IsSatiri } from "@/components/is-satiri";
import { BosDurum, Dugme, Grup, SayfaBasi, Sayfalama, Secim } from "@/components/parca";
import { SatisSekme } from "@/components/satis-sekme";
import { SIRALAR, adres, kategoriyeGore, siraOku, sirala } from "@/lib/liste";
import { ASAMALAR, ASAMA_AD, IS_SUTUN, baslik, katHex, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "İş Listesi · AtOlye 2.0" };
type Sorgu = Promise<{ kayit?: string; uyari?: string; durum?: string; asama?: string; kat?: string; sor?: string; sira?: string; grup?: string; sayfa?: string }>;
const GRUP_SINIR = 6;
const SAYFA = 20;

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
async function Liste({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const tamam = p.durum === "tamam";
  const [tum, S] = await Promise.all([
    hepsi<Is>((s) => (tamam ? s.from("satis_liste").select(IS_SUTUN).eq("asama", "tamam") : s.from("satis_liste").select(IS_SUTUN).not("asama", "in", "(tamam,iptal)")).order("siparis_id"), sb),
    hepsi<{ id: number; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").not("sorumlu_id", "is", null).order("id"), sb),
  ]);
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
      <SayfaBasi baslik="İş Listesi" alt={tamam ? `${tum.length} tamamlanan iş` : `${tum.length} aktif iş`}>
        <Dugme href="/yeni" tur="ana" ikon={Plus}>Yeni Kayıt</Dugme>
      </SayfaBasi>
      <SatisSekme />
      {p.kayit ? (
        <p role="status" className="mb-4 rounded-xl bg-done-soft px-4 py-3 text-sm text-[#1F6B45]">
          <b className="font-semibold">{p.kayit}</b> taslak olarak kaydedildi.{p.uyari ? ` Not: ${p.uyari}.` : ""}
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Secim etiket="Durum" secenek={[{ href: git({ durum: undefined, asama: undefined }), ad: "Devam Eden", secili: !tamam }, { href: git({ durum: "tamam", asama: undefined }), ad: "Tamamlanan", secili: tamam }]} />
        <Secim etiket="Sırala" secenek={SIRALAR.map(([k, ad]) => ({ href: git({ sira: k === "termin" ? undefined : k }), ad, secili: sira === k }))} />
        <Secim etiket="Grupla" secenek={[{ href: git({ grup: undefined, kat: undefined }), ad: "Kategoriye Göre", secili: !duz }, { href: git({ grup: "yok", kat: undefined }), ad: "Gruplama Yok", secili: duz && !p.kat }]} />
      </div>
      {kisiler.length ? (
        <div className="mb-2">
          <Secim etiket="Sorumlu" secenek={[{ href: git({ sor: undefined }), ad: "Herkes", secili: !p.sor }, ...kisiler.map((k) => ({ href: git({ sor: k }), ad: baslik(k), secili: p.sor === k })), { href: git({ sor: "-" }), ad: "Atanmamış", secili: p.sor === "-" }]} />
        </div>
      ) : null}
      {!tamam ? (
        <div className="mb-5">
          <Secim etiket="Aşama" secenek={[{ href: git({ asama: undefined }), ad: `Tümü ${kat.length}`, secili: !p.asama }, ...ASAMALAR.map(([k, ad]) => ({ href: git({ asama: k }), ad: `${ad} ${kat.filter((x) => x.asama === k).length}`, secili: p.asama === k }))]} />
        </div>
      ) : null}

      {!L.length ? (
        <BosDurum baslik={p.asama ? `${ASAMA_AD[p.asama] ?? p.asama} aşamasında iş yok` : tamam ? "Tamamlanan iş yok" : "Aktif iş yok"}>{tamam ? "Hakedişi kapanan işler burada birikir." : "Başka bir aşama seç ya da Yeni Kayıt ile iş aç."}</BosDurum>
      ) : duz ? (
        <>
          <Grup renk={p.kat ? katHex(p.kat) : "#D9D5CA"} ad={p.kat ?? "Tüm İşler"} sayi={`${L.length} iş`} hepsi={p.kat ? { href: git({ kat: undefined, grup: undefined }), ad: "Tüm Kategoriler" } : undefined}>
            <IsListesi>{L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA).map((x) => <IsSatiri key={x.siparis_id} is={x} />)}</IsListesi>
          </Grup>
          <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
        </>
      ) : (
        kategoriyeGore(L).map(([k, isler]) => (
          <Grup key={k} renk={katHex(k)} ad={k} sayi={`${isler.length} iş`} hepsi={isler.length > GRUP_SINIR ? { href: git({ kat: k }), ad: `${isler.length - GRUP_SINIR} İş Daha` } : undefined}>
            <IsListesi>{isler.slice(0, GRUP_SINIR).map((x) => <IsSatiri key={x.siparis_id} is={x} />)}</IsListesi>
          </Grup>
        ))
      )}
    </>
  );
}

export default function Satis({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl border bg-card" />}>
      <Liste sp={searchParams} />
    </Suspense>
  );
}

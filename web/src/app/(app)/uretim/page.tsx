import { Suspense } from "react";
import { IsListesi, IsSatiri } from "@/components/is-satiri";
import { BosDurum, Grup, SayfaBasi, Sayfalama, Secim, type Ton } from "@/components/parca";
import { SIRALAR, adres, kategoriyeGore, siraOku, sirala } from "@/lib/liste";
import { IS_SUTUN, baslik, katHex, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Üretim · AtOlye 2.0" };
type Sorgu = Promise<{ kat?: string; sira?: string; grup?: string; sayfa?: string }>;
const GRUP_SINIR = 8;
const SAYFA = 20;

/** Üretimdeki işlerin temiz listesi. Etikette işin şu an en çok kaleminin bulunduğu bölüm yazar. */
async function Liste({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const [tum, kalem, bolum] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; su_an_bolum: string }>((s) => s.from("kalem_durum").select("siparis_id,su_an_bolum").not("su_an_bolum", "is", null).order("kalem_id"), sb),
    sb.from("bolum").select("kod,ad"),
  ]);
  const bolumAd = new Map((bolum.data ?? []).map((b) => [b.kod as string, baslik(b.ad as string)]));
  // Her sipariş için kalemlerinin en çok bulunduğu bölüm.
  const sayac = new Map<number, Map<string, number>>();
  for (const k of kalem) {
    const m = sayac.get(k.siparis_id) ?? new Map<string, number>();
    m.set(k.su_an_bolum, (m.get(k.su_an_bolum) ?? 0) + 1);
    sayac.set(k.siparis_id, m);
  }
  const etiket = (x: Is): { ton: Ton; ad: string } => {
    const m = sayac.get(x.siparis_id);
    if (m) { const kod = [...m].sort((a, b) => b[1] - a[1])[0][0]; return { ton: "yesil", ad: bolumAd.get(kod) ?? kod }; }
    return x.parca_toplam && (x.parca_hazir ?? 0) >= x.parca_toplam ? { ton: "sari", ad: "Hazır" } : { ton: "gri", ad: "Sırada" };
  };
  const sira = siraOku(p.sira);
  const duz = p.grup === "yok" || !!p.kat;
  const L = sirala(p.kat ? tum.filter((x) => (x.kategori ?? "Diğer") === p.kat) : tum, sira);
  const git = (d: Record<string, string | undefined>) => adres("/uretim", { kat: p.kat, sira: p.sira, grup: p.grup, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);

  return (
    <>
      <SayfaBasi baslik="Üretim" alt={`${tum.length} iş üretimde`} />
      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Secim etiket="Grupla" secenek={[{ href: git({ grup: undefined, kat: undefined }), ad: "Kategoriye Göre", secili: !duz }, { href: git({ grup: "yok", kat: undefined }), ad: "Gruplama Yok", secili: duz && !p.kat }]} />
        <Secim etiket="Sırala" secenek={SIRALAR.map(([k, ad]) => ({ href: git({ sira: k === "termin" ? undefined : k }), ad, secili: sira === k }))} />
      </div>
      {!L.length ? (
        <BosDurum baslik="Üretimde iş yok">Müşteri onayı kaydedilen işler buraya düşer.</BosDurum>
      ) : duz ? (
        <>
          <Grup renk={p.kat ? katHex(p.kat) : "#D9D5CA"} ad={p.kat ?? "Tüm İşler"} sayi={`${L.length} iş`} hepsi={p.kat ? { href: git({ kat: undefined, grup: undefined }), ad: "Tüm Kategoriler" } : undefined}>
            <IsListesi>{L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA).map((x) => <IsSatiri key={x.siparis_id} is={x} etiket={etiket(x)} />)}</IsListesi>
          </Grup>
          <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
        </>
      ) : (
        kategoriyeGore(L).map(([k, isler]) => (
          <Grup key={k} renk={katHex(k)} ad={k} sayi={`${isler.length} iş`} hepsi={isler.length > GRUP_SINIR ? { href: git({ kat: k }), ad: `${isler.length - GRUP_SINIR} İş Daha` } : undefined}>
            <IsListesi>{isler.slice(0, GRUP_SINIR).map((x) => <IsSatiri key={x.siparis_id} is={x} etiket={etiket(x)} />)}</IsListesi>
          </Grup>
        ))
      )}
    </>
  );
}

export default function Uretim({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-2xl border bg-card" />}>
      <Liste sp={searchParams} />
    </Suspense>
  );
}

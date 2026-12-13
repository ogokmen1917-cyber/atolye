import { Suspense } from "react";
import { IsListesi, IsSatiri, type SatirTermin } from "@/components/is-satiri";
import { ArrowUpDown, Layers } from "lucide-react";
import { Acilir, AcilirSecenek, BosDurum, Grup, SayfaBasi, Sayfalama, type Ton } from "@/components/parca";
import { SIRALAR, adres, kategoriyeGore, siraOku, sirala } from "@/lib/liste";
import { IS_SUTUN, baslik, bugunTr, katHex, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Üretim · AtOlye 2.0" };
type Sorgu = Promise<{ kat?: string; sira?: string; grup?: string; sayfa?: string }>;
const GRUP_SINIR = 8;
const SAYFA = 20;

type AcikBolum = { siparis_id: number; ad: string; adim: number };
type IcTermin = { siparis_id: number; ic_termin: string; elle: boolean };

/**
 * Üretimdeki işlerin temiz listesi.
 * Etiket: işin şu an iş yapılabilen bölümü; birden çok bölümde iş varsa en yüklü olan ve "+N".
 * Tarih: iç üretim termini (onay + 12 takvim günü, yetkili elle değiştirebilir); müşteri termini sipariş sayfasında durur.
 */
async function Liste({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const sb = await sunucuSb();
  const [tum, acik, ic] = await Promise.all([
    hepsi<Is>((s) => s.from("satis_liste").select(IS_SUTUN).eq("asama", "uretim").order("siparis_id"), sb),
    hepsi<AcikBolum>((s) => s.from("siparis_acik_bolum").select("siparis_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    hepsi<IcTermin>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin,elle").order("siparis_id"), sb),
  ]);
  const bugun = bugunTr();
  const bolumler = new Map<number, AcikBolum[]>();
  for (const a of acik) bolumler.set(a.siparis_id, [...(bolumler.get(a.siparis_id) ?? []), a]);
  const icTermin = new Map(ic.map((t) => [t.siparis_id, t]));
  const terminOf = (x: Is) => icTermin.get(x.siparis_id)?.ic_termin ?? null;
  const etiket = (x: Is): { ton: Ton; ad: string } => {
    const B = (bolumler.get(x.siparis_id) ?? []).sort((a, b) => b.adim - a.adim);
    if (B.length) return { ton: "yesil", ad: baslik(B[0].ad) + (B.length > 1 ? ` +${B.length - 1}` : "") };
    return x.parca_toplam && (x.parca_hazir ?? 0) >= x.parca_toplam ? { ton: "sari", ad: "Hazır" } : { ton: "gri", ad: "Sırada" };
  };
  const termin = (x: Is): SatirTermin => {
    const t = icTermin.get(x.siparis_id);
    return { gun: t?.ic_termin ?? null, gecikti: !!t && t.ic_termin < bugun, ipucu: t?.elle ? "İç üretim termini (elle verildi)" : "İç üretim termini: onay + 12 gün" };
  };
  const geciken = tum.filter((x) => termin(x).gecikti).length;
  const sira = siraOku(p.sira);
  const duz = p.grup === "yok" || !!p.kat;
  const L = sirala(p.kat ? tum.filter((x) => (x.kategori ?? "Diğer") === p.kat) : tum, sira, terminOf);
  const git = (d: Record<string, string | undefined>) => adres("/uretim", { kat: p.kat, sira: p.sira, grup: p.grup, ...d, sayfa: d.sayfa });
  const sayfa = Math.max(1, +(p.sayfa ?? 1) || 1);

  return (
    <>
      <SayfaBasi baslik="Üretimdeki İşler" alt={`${tum.length} iş üretimde${geciken ? ` · ${geciken} işin iç termini geçti` : ""}`}>
        <Acilir ikon={ArrowUpDown} etiket="Sıra" deger={SIRALAR.find(([k]) => k === sira)?.[1].replace(" Göre", "")}>
          {SIRALAR.map(([k, ad]) => <AcilirSecenek key={k} href={git({ sira: k === "termin" ? undefined : k })} secili={sira === k}>{ad}</AcilirSecenek>)}
        </Acilir>
        <Acilir ikon={Layers} etiket="Grup" deger={duz ? "Yok" : "Kategori"}>
          <AcilirSecenek href={git({ grup: undefined, kat: undefined })} secili={!duz}>Kategoriye Göre</AcilirSecenek>
          <AcilirSecenek href={git({ grup: "yok", kat: undefined })} secili={duz && !p.kat}>Gruplama Yok</AcilirSecenek>
        </Acilir>
      </SayfaBasi>
      {!L.length ? (
        <BosDurum baslik="Üretimde iş yok">Müşteri onayı kaydedilen işler buraya düşer.</BosDurum>
      ) : duz ? (
        <>
          <Grup renk={p.kat ? katHex(p.kat) : "#D9D5CA"} ad={p.kat ?? "Tüm İşler"} sayi={`${L.length} iş`} hepsi={p.kat ? { href: git({ kat: undefined, grup: undefined }), ad: "Tüm Kategoriler" } : undefined}>
            <IsListesi>{L.slice((sayfa - 1) * SAYFA, sayfa * SAYFA).map((x) => <IsSatiri key={x.siparis_id} is={x} etiket={etiket(x)} termin={termin(x)} />)}</IsListesi>
          </Grup>
          <Sayfalama sayfa={sayfa} toplam={L.length} boy={SAYFA} git={(n) => git({ sayfa: String(n) })} />
        </>
      ) : (
        kategoriyeGore(L).map(([k, isler]) => (
          <Grup key={k} renk={katHex(k)} ad={k} sayi={`${isler.length} iş`} hepsi={isler.length > GRUP_SINIR ? { href: git({ kat: k }), ad: `${isler.length - GRUP_SINIR} İş Daha` } : undefined}>
            <IsListesi>{isler.slice(0, GRUP_SINIR).map((x) => <IsSatiri key={x.siparis_id} is={x} etiket={etiket(x)} termin={termin(x)} />)}</IsListesi>
          </Grup>
        ))
      )}
    </>
  );
}

export default function Uretim({ searchParams }: { searchParams: Sorgu }) {
  return (
    <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}>
      <Liste sp={searchParams} />
    </Suspense>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Islem } from "@/components/islem";
import { SatisSekme } from "@/components/satis-sekme";
import { fiyatListeAc } from "@/lib/islem";
import { PARA, kutu, sayidan } from "@/lib/para";
import { bugunTr } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { FiyatForm, type Urun } from "./fiyat-form";

export const metadata = { title: "Fiyat Listeleri · AtOlye 2.0" };
type Arama = Promise<{ l?: string }>;
type Liste = { id: number; musteri_id: number; katalog: string; ad: string; gecerli_bas: string; gecerli_bit: string | null; durum: "taslak" | "yururlukte" | "kapandi"; kaynak_id: number | null };
type Satir = { liste_id: number; urun_id: number; birim_fiyat: number | string };
type KatUrun = Urun & { katalog: string | null };
const DURUM = { taslak: ["Taslak", "bg-navy-soft text-[#1F2A44]"], yururlukte: ["Yürürlükte", "bg-done-soft text-done"], kapandi: ["Kapandı", "bg-tile text-muted-foreground"] } as const;
const SIRA = { taslak: 0, yururlukte: 1, kapandi: 2 };
/** Yılıyla birlikte tam tarih: fiyat listesinde yıl her zaman görünür. */
const gun = (d: string | null) => (d ? new Date(d + "T00:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : null);
const kisa = (ad: string) => (ad.length > 22 ? ad.split(" ")[0] : ad);

async function Icerik({ sp }: { sp: Arama }) {
  const istenen = +((await sp).l ?? 0);
  const sb = await sunucuSb();
  const [L, M, U, S, yetki, rol] = await Promise.all([
    hepsi<Liste>((s) => s.from("fiyat_liste").select("id,musteri_id,katalog,ad,gecerli_bas,gecerli_bit,durum,kaynak_id").order("id", { ascending: false }), sb),
    sb.from("musteri").select("id,ad").eq("aktif", true).order("ad"),
    hepsi<KatUrun>((s) => s.from("urun").select("id,kod,ad,birim,katalog").eq("aktif", true).order("kod"), sb),
    hepsi<Satir>((s) => s.from("fiyat_satir").select("liste_id,urun_id,birim_fiyat").order("urun_id"), sb),
    sb.rpc("yetkili", { p_yetki: "fiyat" }),
    sb.rpc("rol"),
  ]);
  const duzenler = yetki.data === true, onaylar = rol.data === "yonetici";
  const musteri = new Map(((M.data ?? []) as { id: number; ad: string }[]).map((m) => [m.id, m.ad]));
  const kataloglar = [...new Set(U.map((u) => u.katalog ?? "Diğer"))].sort((a, b) => a.localeCompare(b, "tr"));
  const urunSayi = (k: string) => U.filter((u) => (u.katalog ?? "Diğer") === k).length;
  const satirSayi = (id: number) => S.filter((s) => s.liste_id === id).length;
  const sirali = [...L].sort((a, b) => SIRA[a.durum] - SIRA[b.durum] || b.id - a.id);
  const secili = sirali.find((l) => l.id === istenen) ?? sirali[0] ?? null;
  const listesiz = kataloglar.filter((k) => !L.some((l) => l.katalog === k));
  const fiyatlar = (id: number) => Object.fromEntries(S.filter((s) => s.liste_id === id).map((s) => [s.urun_id, kutu(sayidan(s.birim_fiyat, PARA), PARA)]));
  const yururlukte = secili ? L.find((l) => l.durum === "yururlukte" && l.musteri_id === secili.musteri_id && l.katalog === secili.katalog && l.id !== secili.id) : null;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <nav aria-label="Fiyat listeleri" className="grid min-w-0 gap-3">
        {duzenler ? (
          <Islem gorunum="ikincil" baslik="Yeni Fiyat Listesi" aciklama="Boş bir taslak açılır. Fiyatları girip kaydettikten sonra yürürlüğe alınır."
            alanlar={[
              { k: "musteri", etiket: "Müşteri", tip: "select", zorunlu: true, secenek: [...musteri].map(([id, ad]) => [String(id), ad]) },
              { k: "katalog", etiket: "Katalog", tip: "select", zorunlu: true, secenek: kataloglar.map((k) => [k, k]) },
              { k: "ad", etiket: "Liste Adı", zorunlu: true, ipucu: "Ör. 2027 Fiyatları" },
              { k: "bas", etiket: "Başlangıç Tarihi", tip: "date", zorunlu: true, ilk: bugunTr() },
            ]} onay="Taslak Aç" islem={fiyatListeAc.bind(null, null)}><Plus aria-hidden /> Yeni Liste</Islem>
        ) : null}
        {sirali.map((l) => (
          <Link key={l.id} href={`/fiyat?l=${l.id}`} aria-current={secili?.id === l.id ? "true" : undefined}
            className={cn("block rounded-[20px] bg-yuz px-5 py-4 shadow-kabarik outline-none focus-visible:ring-2 focus-visible:ring-navy", secili?.id === l.id && "bg-card ring-2 ring-navy")}>
            <span className="block truncate t-etiket">{kisa(musteri.get(l.musteri_id) ?? "")} · {l.katalog}</span>
            <b className="block truncate font-semibold">{l.ad}</b>
            <span className="mt-2 flex items-center justify-between gap-2">
              <span className={cn("inline-flex h-7 items-center rounded-[14px] px-2.5 text-sm font-medium", DURUM[l.durum][1])}>{DURUM[l.durum][0]}</span>
              <span className="sayi t-yan">{satirSayi(l.id)} / {urunSayi(l.katalog)}</span>
            </span>
          </Link>
        ))}
        {listesiz.map((k) => (
          <div key={k} className="rounded-[20px] bg-yuz px-5 py-4 shadow-gomuk">
            <span className="block t-etiket">{k}</span>
            <b className="block font-semibold">Liste Yok</b>
            <span className="mt-2 flex items-center justify-between gap-2 t-yan"><span>Fiyat Girilmedi</span><span className="sayi">0 / {urunSayi(k)}</span></span>
          </div>
        ))}
      </nav>
      {secili ? (
        <FiyatForm key={`${secili.id}:${secili.durum}:${satirSayi(secili.id)}:${Object.values(fiyatlar(secili.id)).join("")}`}
          liste={{ id: secili.id, ad: secili.ad, durum: secili.durum, musteri: secili.musteri_id, musteriAd: kisa(musteri.get(secili.musteri_id) ?? ""), katalog: secili.katalog,
            bas: gun(secili.gecerli_bas) ?? "", bit: gun(secili.gecerli_bit), kaynakAd: L.find((l) => l.id === secili.kaynak_id)?.ad ?? null }}
          urunler={U.filter((u) => (u.katalog ?? "Diğer") === secili.katalog).map(({ id, kod, ad, birim }) => ({ id, kod, ad, birim }))}
          ilk={fiyatlar(secili.id)} karsi={secili.durum === "taslak" && yururlukte ? fiyatlar(yururlukte.id) : null}
          duzenler={duzenler} onaylar={onaylar} bugun={bugunTr()} />
      ) : (
        <p className="rounded-3xl bg-yuz px-6 py-16 text-center shadow-kabarik t-yan">Henüz fiyat listesi yok. Yeni Liste ile ilk taslağı aç.</p>
      )}
    </div>
  );
}

export default function Fiyat({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <SatisSekme />
      <div className="mb-6 flex flex-wrap items-baseline gap-3">
        <h1 className="t-sayfa">Fiyat Listeleri</h1>
        <p className="t-yan">Tutarlar KDV hariç, TL. Yürürlükteki liste değişmez; zam yeni listeyle yapılır</p>
      </div>
      <Suspense fallback={<div aria-busy="true" className="h-[70dvh] animate-pulse rounded-3xl bg-yuz" />}>
        <Icerik sp={searchParams} />
      </Suspense>
    </>
  );
}

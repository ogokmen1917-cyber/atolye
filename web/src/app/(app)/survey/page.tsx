import { ModulIzi } from "@/components/modul-izi";
import { IlSuzgec, ilSuz } from "@/components/il-suzgec";
import { Suspense } from "react";
import Link from "next/link";
import { CalendarClock, Check } from "lucide-react";
import { Islem, type Alan } from "@/components/islem";
import { surveyAtla, surveyPlanla, surveyTamamla } from "@/lib/islem";
import { SURVEY_AD, TESLIM_AD, baslik, bugunTr, katRenk, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import { sunucuSb } from "@/lib/supabase/server";
import { SipNo } from "@/components/tablo";
import { cn } from "@/lib/utils";

export const metadata = { title: "Survey · AtOlye 2.0" };
type Arama = Promise<{ d?: string; il?: string; ilce?: string }>;
type Satir = Is & { survey_tarih: string | null };
const SEKME = ["bekliyor", "planlandi", "yapildi", "atlandi"];
const HAP: Record<string, string> = { bekliyor: "bg-warn-soft text-warn", planlandi: "bg-navy-soft text-foreground", yapildi: "bg-done-soft text-done", atlandi: "bg-tile text-muted-foreground" };

async function Liste({ sp }: { sp: Arama }) {
  const p = await sp;
  const secili = SEKME.includes(p.d ?? "") ? p.d! : "bekliyor";
  const sb = await sunucuSb();
  const [tum, ekipler] = await Promise.all([
    hepsi<Satir>((s) => s.from("satis_liste").select("siparis_id,no,bayi,il,ilce,kategori,teslim,asama,termin,yetkili,telefon,survey_durum,survey_tarih,montaj_randevu,kargo_no,hakedis_durum,parca_toplam,parca_hazir,parca_sevk").neq("asama", "iptal").order("siparis_id", { ascending: false }), sb),
    sb.from("ekip").select("id,ad").order("ad"),
  ]);
  const durum = (x: Satir) => x.survey_durum ?? (x.asama === "survey" ? "bekliyor" : "");
  const isler = tum.filter((x) => durum(x));
  const sekmedeki = isler.filter((x) => durum(x) === secili);
  const L = ilSuz(sekmedeki, p).sort((a, b) => (a.survey_tarih ?? "9").localeCompare(b.survey_tarih ?? "9"));
  const bugunSaat = `${bugunTr()}T09:00`;
  const planAlan: Alan[] = [{ k: "tarih", etiket: "Tarih ve Saat", tip: "datetime-local", zorunlu: true, ilk: bugunSaat }, { k: "ekip", etiket: "Ekip", tip: "select", secenek: [["", "Ekip seçilmedi"], ...(ekipler.data ?? []).map((e) => [String(e.id), baslik(e.ad)] as [string, string])] }];
  const atlaAlan: Alan[] = [{ k: "sebep", etiket: "Sebep", tip: "textarea", zorunlu: true, ipucu: "ör. Ölçüler elimizde" }];

  return (
    <>
      <nav aria-label="Survey durumuna göre süz" className="mb-4 flex gap-2 -mx-px -mt-px overflow-x-auto px-px py-px [scrollbar-width:none]">
        {SEKME.map((k) => (
          <Link key={k} href={k === "bekliyor" ? "/survey" : `/survey?d=${k}`} aria-current={secili === k ? "true" : undefined}
            className={cn("flex h-[68px] min-w-[120px] flex-1 shrink-0 flex-col justify-center rounded-2xl bg-card shadow-kabarik-kucuk px-5 hover:shadow-kabarik", secili === k && "ring-[1.5px] ring-navy")}>
            <span className="t-yan">{SURVEY_AD[k]}</span>
            <b className="sayi text-[28px] leading-none font-normal ">{isler.filter((x) => durum(x) === k).length}</b>
          </Link>
        ))}
      </nav>
      <IlSuzgec yol="/survey" satirlar={sekmedeki} p={p} sakla={{ d: secili === "bekliyor" ? undefined : secili }} className="mb-3" />
      <ul className="grid gap-2.5">
        {L.map((x) => (
          <li key={x.siparis_id} className="grid grid-cols-1 overflow-hidden rounded-2xl bg-yuz shadow-kabarik md:grid-cols-[200px_minmax(0,1fr)_auto]">
            <div className={cn("flex flex-col justify-center gap-1 px-4 py-3", katRenk(x.kategori))}>
              <span className="text-xs text-foreground/70">{x.kategori}</span>
              <Link href={`/siparis/${x.siparis_id}`} className="sayi text-base leading-tight font-semibold hover:underline"><SipNo no={x.no} /></Link>
            </div>
            <div className="min-w-0 px-4 py-3">
              <p className="truncate text-base font-semibold">{baslik(x.bayi)}</p>
              <p className="truncate t-yan">{[[baslik(x.il), baslik(x.ilce ?? null)].filter(Boolean).join(" / "), TESLIM_AD[x.teslim ?? ""]].filter(Boolean).join(" · ")}</p>
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                <span className={cn("inline-flex h-7 items-center rounded-lg px-2.5 text-sm font-medium whitespace-nowrap", HAP[secili])}>{SURVEY_AD[secili]}</span>
                <span className="text-muted-foreground">{x.survey_tarih ? tarih(x.survey_tarih, true) : "tarih verilmedi"}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 px-4 py-3 max-md:border-t max-md:[&>button]:flex-1">
              {secili === "bekliyor" ? (
                <>
                  <Islem gorunum="birincil" baslik="Survey Planla" aciklama={`${x.no} için keşif günü ve ekibi seç.`} alanlar={planAlan} onay="Planla" islem={surveyPlanla.bind(null, x.siparis_id)}><CalendarClock aria-hidden /> Planla</Islem>
                  <Islem baslik="Survey Atla" aciklama="Survey yapılmayacak. Sebep sipariş geçmişine yazılır." alanlar={atlaAlan} onay="Atla" islem={surveyAtla.bind(null, x.siparis_id)}>Atla</Islem>
                </>
              ) : null}
              {secili === "planlandi" ? (
                <>
                  <Islem gorunum="birincil" baslik="Survey Sonucu" aciklama="Ölçüleri gir. Fotoğrafı sipariş sayfasından yüklediysen ölçüleri boş bırakabilirsin." alanlar={[{ k: "olcu", etiket: "Ölçüler", tip: "olcu" }]} onay="Surveyi Tamamla" islem={surveyTamamla.bind(null, x.siparis_id)}><Check aria-hidden /> Sonucu Gir</Islem>
                  <Islem baslik="Survey Tarihini Değiştir" alanlar={planAlan} islem={surveyPlanla.bind(null, x.siparis_id)}>Tarih</Islem>
                </>
              ) : null}
              <Link href={`/siparis/${x.siparis_id}`} className="inline-flex h-10 items-center rounded-lg bg-navy px-4 text-sm font-medium text-white hover:bg-navy/85">Aç</Link>
            </div>
          </li>
        ))}
        {!L.length ? <li className="rounded-2xl bg-yuz shadow-kabarik px-5 py-12 text-center text-sm text-muted-foreground">Bu durumda survey işi yok.</li> : null}
      </ul>
    </>
  );
}

export default function Survey({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <div className="mb-5">
        <ModulIzi /><h1 className="t-sayfa">Survey</h1>
        <p className="mt-1 text-sm text-muted-foreground">Keşif bekleyen işler. Çoğunlukla montajlı işlerde yapılır, gerekmiyorsa atlanır</p>
      </div>
      <Suspense fallback={<div aria-busy="true" className="h-[60dvh] animate-pulse rounded-2xl bg-yuz" />}>
        <Liste sp={searchParams} />
      </Suspense>
    </>
  );
}

// Olay ve Kalite: uygunsuzluk, şikâyet, kontrol, ramak kala ve kaza tek listede. Herkes kayıt açar; kararı SEÇ-G ve üretim müdürü verir.
import Link from "next/link";
import { ChevronRight, Hammer, MessageCircleQuestion, Plus, RefreshCw, Trash2 } from "lucide-react";
import { MenuDugme, Tikla } from "@/components/ik-dugme";
import { ACIK, Adimlar, BelgeAdi, Bolum, Dizi, Ikili, KOYU, ListeBasi, SatirCizgi, Sekmeler, UST, type Kolon } from "@/components/eys";
import { Bekleme, Durum } from "@/components/ik";
import { Islem } from "@/components/islem";
import { ASAMA_AD, KARAR, KAYIT, adi, asama, kayitNo } from "@/lib/eys";
import { kayitAc, kayitDuzelt, kayitKapat, kayitKarar } from "@/lib/eys-islem";
import { ggaayyyy, gunAz, gunEkle } from "@/lib/ik";
import { kapi, yerler } from "@/lib/ik-kapi";
import { makineAdlari } from "@/lib/makine-veri";
import { adres } from "@/lib/liste";
import { baslik, bugunTr } from "@/lib/satis";
import { cn } from "@/lib/utils";

export const metadata = { title: "Olay ve Kalite · AtOlye 2.0" };
type Sorgu = Promise<{ g?: string; s?: string }>;
type Olay = { id: number; tur: string; zaman: string; yer: string | null; aciklama: string; ekip_id: number | null; siparis_id: number | null; makine_id: number | null; duzeltme: string | null; sorumlu: string | null; son_gun: string | null; kapandi_at: string | null; karar: string | null; foto: string | null; bildiren: { ad: string } | null; siparis: { no: string } | null; makine: { ad: string } | null };
const TUR_SEC: [string, string][] = [["", "Seç"], ["uygunsuzluk", "Uygunsuzluk (hatalı parça ya da iş)"], ["sikayet", "Müşteri şikâyeti"], ["kontrol", "Kontrol (ilk parça, boya, sevk, montaj)"], ["ramak", "Ramak kala (az kalsın kaza)"], ["tehlike", "Tehlikeli durum"], ["kaza", "Kaza"], ["cevre", "Çevre olayı"]];
const IKON = { duzelt: Hammer, yeniden: RefreshCw, musteri: MessageCircleQuestion, hurda: Trash2 };

async function Icerik({ sp }: { sp: Sorgu }) {
  const p = await sp;
  const { sb, ben, secg } = await kapi("/ik/olay");
  const bugun = bugunTr();
  const [O, Y, MK] = await Promise.all([sb.from("ik_olay").select("id,tur,zaman,yer,aciklama,ekip_id,siparis_id,makine_id,duzeltme,sorumlu,son_gun,kapandi_at,karar,foto,bildiren:kisi(ad),siparis(no),makine(ad)").order("zaman", { ascending: false }).limit(500), yerler(sb), sb.from("makine").select("id,ad,marka,model,demirbas_kodu").neq("durum", "kullanim_disi").order("id")]);
  const S = ((O.data ?? []) as unknown as Olay[]).sort((a, b) => +!!a.kapandi_at - +!!b.kapandi_at || b.zaman.localeCompare(a.zaman));
  const SUZ: [string, string, (o: Olay) => boolean][] = [["acik", "Açık", (o) => !o.kapandi_at], ["tumu", "Tümü", () => true], ["uygunsuzluk", "Uygunsuzluk", (o) => o.tur === "uygunsuzluk"], ["sikayet", "Şikâyet", (o) => o.tur === "sikayet"], ["kontrol", "Kontrol", (o) => o.tur === "kontrol"], ["guvenlik", "Kaza, Ramak Kala", (o) => ["ramak", "kaza", "tehlike", "cevre"].includes(o.tur)]];
  const g = SUZ.some(([k]) => k === p.g) ? p.g! : "acik", L = S.filter(SUZ.find(([k]) => k === g)![2]), git = (d: Record<string, string | undefined>) => adres("/ik/olay", { g: p.g, ...d }), sec = S.find((x) => x.id === +(p.s ?? 0)) ?? L[0];
  const karar = !!sec && !sec.kapandi_at && (secg || (ben.rol === "uretim_mudur" && ["uygunsuzluk", "sikayet", "kontrol"].includes(sec.tur)));
  const foto = sec?.foto ? (await sb.storage.from("eys").createSignedUrl(sec.foto, 900)).data?.signedUrl : null;
  const simdi = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 16).replace(" ", "T");
  const kolon: Kolon<Olay>[] = [
    { k: "n", ad: "No", en: "62px", hucre: (x) => <span className="sayi text-xs text-muted-foreground">{kayitNo(x.tur, x.id)}</span> }, { k: "t", ad: "Tür", en: "118px", hucre: (x) => <span className="truncate">{KAYIT[x.tur]?.ad}</span> }, { k: "k", ad: "Konu", en: "minmax(170px,1.8fr)", hucre: (x) => <span className="truncate font-medium" title={x.aciklama}>{x.aciklama}</span> },
    { k: "b", ad: "Bağlı Kart", en: "minmax(100px,.8fr)", hucre: (x) => (x.siparis_id ? <Link href={`/siparis/${x.siparis_id}`} className="sayi relative z-10 truncate text-[13px] text-primary hover:underline">{x.siparis?.no}</Link> : x.makine_id ? <Link href={`/makine/${x.makine_id}`} className="relative z-10 truncate hover:underline">{x.makine?.ad}</Link> : <span className="truncate text-muted-foreground">{x.yer ?? ""}</span>) },
    { k: "s", ad: "Sorumlu", en: "minmax(80px,.7fr)", hucre: (x) => <span className={cn("truncate", !x.sorumlu && "text-muted-foreground")}>{x.sorumlu ?? "Yazılmadı"}</span> }, { k: "a", ad: "Aşama", en: "160px", hucre: (x) => <Adimlar n={asama(x)} /> },
    { k: "d", ad: "Süre", en: "92px", hucre: (x) => { if (x.kapandi_at) return <Durum ton="done">Kapandı</Durum>; const n = x.son_gun ? gunAz(bugun, x.son_gun) : null, y = gunAz(x.zaman, bugun); return n == null ? <Durum ton={y > 3 ? "late" : "warn"}>{y > 0 ? `${y} Gündür` : "Bugün"}</Durum> : <Durum ton={n < 0 ? "late" : n <= 7 ? "warn" : "yan"}>{n < 0 ? `${-n} Gün Geçti` : `${n} Gün`}</Durum>; } },
  ];
  return (
    <><MenuDugme yol="/ik/olay"><Islem gorunum="birincil" className={UST} baslik="Kayıt Aç" aciklama="Kısa yaz, yeter. Kişinin sağlık bilgisini yazma. Yaralanma varsa önce 112’yi ara." onay="Kaydet" islem={kayitAc}
      alanlar={[{ k: "tur", etiket: "Ne Oldu", tip: "select", zorunlu: true, secenek: TUR_SEC }, { k: "aciklama", etiket: "Anlat", tip: "textarea", zorunlu: true, ipucu: "ör. Raf ayağı 4 mm kısa kesilmiş" }, { k: "siparis", etiket: "Sipariş No", ipucu: "ör. SIP-15826" }, { k: "makine", etiket: "Makine", tip: "select", secenek: [["", "Seçilmedi"], ...makineAdlari((MK.data ?? []) as { id: number; ad: string; marka: string | null; model: string | null; demirbas_kodu: string | null }[]).map((m) => [String(m.id), m.ad] as [string, string])] }, { k: "yer", etiket: "Yer", ipucu: "ör. Boya hattı ya da istasyon adı" }, { k: "ekip", etiket: "Montaj Ekibi", tip: "select", secenek: [["", "Seçilmedi"], ...Y.ekip.map((e) => [String(e.id), e.ad] as [string, string])] }, { k: "zaman", etiket: "Zaman", tip: "datetime-local", zorunlu: true, ilk: simdi }, { k: "yol", etiket: "Fotoğraf", tip: "dosya", yer: `olay/${ben.id}` }]}><Plus aria-hidden />Kayıt Aç</Islem></MenuDugme><h1 className="t-sayfa mb-3">Olay ve Kalite</h1>
      <Ikili secildi={!!p.s} sol={<><ListeBasi><Sekmeler ad="Süzgeç" L={SUZ.map(([k, a, f]) => ({ href: git({ g: k === "acik" ? undefined : k, s: undefined }), ad: a, secili: g === k, sayi: S.filter(f).length }))} /></ListeBasi>
        <Dizi ad="Olay ve kalite kayıtları" kolon={kolon} satir={L} anahtar={(x) => x.id} secili={sec?.id} href={(x) => ({ yol: git({ s: String(x.id) }), ad: `${kayitNo(x.tur, x.id)} ${x.aciklama}` })} enAz={820} bos={g === "acik" ? (secg || ben.rol === "uretim_mudur" ? "Açık kayıt yok." : "Açık kaydın yok. Gördüğün hatayı ya da tehlikeyi Kayıt Aç ile yaz.") : "Bu görünümde kayıt yok."} /></>}
        sag={sec ? <>
          <header className="p-4"><p className="flex items-center justify-between gap-2"><span className="sayi text-sm text-muted-foreground">{kayitNo(sec.tur, sec.id)}</span>{sec.siparis_id ? <Link href={`/siparis/${sec.siparis_id}`} className="sayi text-sm font-semibold text-primary hover:underline">{sec.siparis?.no}</Link> : null}</p><h2 className="t-bolum mt-0.5">{KAYIT[sec.tur]?.ad}</h2><p className="mt-1 text-sm whitespace-pre-line">{sec.aciklama}</p><p className="mt-1 t-kucuk">{[ggaayyyy(sec.zaman), sec.yer, Y.ekip.find((e) => e.id === sec.ekip_id)?.ad, sec.bildiren ? baslik(sec.bildiren.ad) : null].filter(Boolean).join(", ")}</p></header>
          {foto ? <div className="px-4 pb-4"><img src={foto} alt="Kayıt fotoğrafı" className="max-h-60 w-full rounded-xl bg-cubuk object-contain" /></div> : null}
          <Bolum baslik="Aşama"><ol className="flex flex-wrap items-center gap-1.5 text-sm">{[1, 2, 3, 4].map((i) => <li key={i} className={cn("flex items-center gap-1.5", i > asama(sec) && "text-muted-foreground")}>{i > 1 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}<span className={i === asama(sec) ? "font-semibold" : ""}>{ASAMA_AD[i]}</span></li>)}</ol></Bolum>
          {karar ? <Bolum baslik="Karar">{sec.tur === "kontrol" && !sec.karar ? <Tikla islem={kayitKapat.bind(null, sec.id, true)} className={cn(KOYU, "mb-2 w-full")}>Uygun, Kontrol Geçti</Tikla> : null}<div className="grid grid-cols-2 gap-2">{(["uygunsuzluk", "sikayet", "kontrol"].includes(sec.tur) ? KARAR : KARAR.slice(0, 1)).map(([k, a]) => { const I = IKON[k as keyof typeof IKON]; return <Tikla key={k} islem={kayitKarar.bind(null, sec.id, k)} className={cn(sec.karar === k ? KOYU : ACIK, "px-2")}><I aria-hidden />{a}</Tikla>; })}</div></Bolum> : sec.karar ? <Bolum baslik="Karar"><p className="text-sm">{sec.karar === "uygun" ? "Uygun" : adi(KARAR, sec.karar)}</p></Bolum> : null}
          {sec.duzeltme || karar ? <Bolum baslik="Düzeltme" sag={karar && sec.duzeltme ? <Islem gorunum="hayalet" className="h-8 px-2" baslik="Düzeltmeyi Değiştir" islem={kayitDuzelt.bind(null, sec.id)} alanlar={[{ k: "duzeltme", etiket: "Ne Yapılacak", tip: "textarea", zorunlu: true, ilk: sec.duzeltme }, { k: "sorumlu", etiket: "Sorumlu", zorunlu: true, ilk: sec.sorumlu ?? "" }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true, ilk: sec.son_gun ?? gunEkle(bugun, 30) }]}>Değiştir</Islem> : undefined}>
            {sec.duzeltme ? <ul><SatirCizgi sol={sec.duzeltme} alt={[sec.sorumlu, sec.son_gun ? ggaayyyy(sec.son_gun) : null].filter(Boolean).join(", ")} /></ul> : <Islem className="w-full" baslik="Düzeltme Yaz" aciklama="Düzeltici faaliyet 30 günde kapanır." islem={kayitDuzelt.bind(null, sec.id)} alanlar={[{ k: "duzeltme", etiket: "Ne Yapılacak", tip: "textarea", zorunlu: true }, { k: "sorumlu", etiket: "Sorumlu", zorunlu: true }, { k: "son", etiket: "Son Gün", tip: "date", zorunlu: true, ilk: gunEkle(bugun, 30) }]}>Düzeltme Yaz</Islem>}
            {karar && sec.duzeltme ? <Tikla islem={kayitKapat.bind(null, sec.id, false)} className={cn(KOYU, "mt-3 w-full")}>Kaydı Kapat</Tikla> : null}</Bolum> : null}
          {sec.siparis_id || sec.makine_id ? <Bolum baslik="Bağlı Kartlar"><ul>{sec.siparis_id ? <><SatirCizgi sol={<BelgeAdi><Link href={`/siparis/${sec.siparis_id}#dosyalar`} className="underline decoration-border underline-offset-4">Çizim ve Dosyalar</Link></BelgeAdi>} /><SatirCizgi sol={<BelgeAdi><Link href={`/saha/${sec.siparis_id}`} className="underline decoration-border underline-offset-4">Saha Dosyası</Link></BelgeAdi>} /></> : null}{sec.makine_id ? <SatirCizgi sol={<BelgeAdi><Link href={`/makine/${sec.makine_id}`} className="underline decoration-border underline-offset-4">{sec.makine?.ad}</Link></BelgeAdi>} /> : null}</ul></Bolum> : null}
        </> : null} />
    </>
  );
}
export default function Sayfa({ searchParams }: { searchParams: Sorgu }) { return <Bekleme><Icerik sp={searchParams} /></Bekleme>; }

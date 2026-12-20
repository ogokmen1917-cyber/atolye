// Raporların verisi. Her rapor kullanıcının kendi oturumuyla (RLS altında) okunur; veritabanına yazmaz.
// Tutarlar kuruş cinsinden tam sayıyla toplanır (para.ts); kayan noktayla para toplanmaz.
import { PARA, sayidan, topla } from "@/lib/para";
import { AYLAR, dilimler, donemOku, gunFark, icinde, kisaPara, pazartesi, trGun, yuzde, type Donem, type Grafik, type Hucre, type Ozet, type Rapor, type Sat, type Sut, type Suzgec, type Tur } from "@/lib/rapor";
import { ASAMALAR, ASAMA_AD, IS_SUTUN, baslik, bugunTr, durum, engel, katHex, kisaAd, tarih, type Is } from "@/lib/satis";
import { hepsi } from "@/lib/supabase/hepsi";
import type { sunucuSb } from "@/lib/supabase/server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
/** Raporların ortak sipariş satırı: iş, yanında tutar, tarihleri ve kimde olduğu. */
export type S = Is & {
  musteri: string | null; sevk_sayisi: number | null; hakedis_tutar: number | string | null; tutar: number | string | null; fiyatsiz_kalem?: number | null; onay_at: string | null;
  tarih: string | null; sorumlu: string; kapanis: string | null; kat: string; para: bigint; hPara: bigint | null;
  ekip: string | null; ekipId: number | null; mKapandi: string | null; sahaBas: string | null;
};
type Sevk = { id: number; siparis_id: number; at: string; arac: string | null; plaka: string | null; kargo_firma: string | null; sevk_parca: { parca_id: number }[] | null };
type Montaj = { siparis_id: number; ekip_id: number | null; randevu: string | null; durum: string; kapandi_at: string | null; sahada_bas: string | null; ekip: { ad: string } | null };
export type Taban = { bugun: string; D: Donem; O: S[]; sevk: Sevk[]; fiyat: boolean; f: Suzgec; kategoriler: string[]; iller: string[]; kisiler: string[] };

const KAPALI = new Set(["hakedis", "tamam"]);
const kurus = (v: number | string | null | undefined) => sayidan(v, PARA) ?? 0n;
const say = <T,>(L: T[], f: (x: T) => boolean) => L.reduce((a, x) => a + (f(x) ? 1 : 0), 0);
const ort = (L: number[]) => (L.length ? Math.round((L.reduce((a, x) => a + x, 0) / L.length) * 10) / 10 : null);
const ondalik = (n: number | null) => (n == null ? "—" : n.toLocaleString("tr-TR", { maximumFractionDigits: 1 }));
const gecikti = (x: S, bugun: string) => !KAPALI.has(x.asama) && !!x.termin && x.termin < bugun;
/** Sipariş listesine inen bağlantı: süzgeçler korunur, verilenler eklenir. */
const liste = (f: Suzgec, kaynak: Tur, d: Record<string, string | undefined>) => {
  const p = { donem: f.donem, bas: f.bas, bit: f.bit, kat: f.kat, il: f.il, sor: f.sor, kaynak, ...d };
  const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v) as [string, string][]).toString();
  return `/rapor/liste${q ? `?${q}` : ""}`;
};

/** Bütün raporların okuduğu ortak veri: siparişler, sevkler ve montaj işleri. Süzgeçler burada uygulanır. */
export async function taban(sb: Sb, f: Suzgec): Promise<Taban> {
  const bugun = bugunTr();
  const [L, SP, M, K, V, Y] = await Promise.all([
    hepsi<Is & { musteri: string | null; sevk_sayisi: number | null; hakedis_tutar: number | null; tutar: number | null; fiyatsiz_kalem: number | null; onay_at: string | null }>((s) => s.from("satis_liste").select(`${IS_SUTUN},musteri,onay_at,sevk_sayisi,hakedis_tutar,tutar,fiyatsiz_kalem`).neq("asama", "iptal").order("siparis_id"), sb),
    hepsi<{ id: number; siparis_tarihi: string | null; olusturma: string | null; sorumlu: { ad: string } | null }>((s) => s.from("siparis").select("id,siparis_tarihi,olusturma,sorumlu:kisi!siparis_sorumlu_id_fkey(ad)").order("id"), sb),
    hepsi<Montaj>((s) => s.from("montaj_isi").select("siparis_id,ekip_id,randevu,durum,kapandi_at,sahada_bas,ekip(ad)").order("id"), sb),
    hepsi<{ siparis_id: number; kapandi_at: string | null }>((s) => s.from("kargo").select("siparis_id,kapandi_at").order("id"), sb),
    hepsi<Sevk>((s) => s.from("sevk").select("id,siparis_id,at,arac,plaka,kargo_firma,sevk_parca(parca_id)").order("id"), sb),
    sb.rpc("yetkili", { p_yetki: "fiyat" }),
  ]);
  const sip = new Map(SP.map((x) => [x.id, x])), mon = new Map(M.map((x) => [x.siparis_id, x])), kar = new Map(K.map((x) => [x.siparis_id, x.kapandi_at]));
  const sonSevk = new Map<number, string>();
  for (const v of V) if (v.at && (sonSevk.get(v.siparis_id) ?? "") < v.at) sonSevk.set(v.siparis_id, v.at);
  const tum: S[] = L.map((x) => {
    const s = sip.get(x.siparis_id), m = mon.get(x.siparis_id);
    // Kapanış günü: montajlı işte montajın kapanışı, kargoda kargonun kapanışı, fabrika teslimde son sevk.
    const kap = m?.kapandi_at ?? kar.get(x.siparis_id) ?? (KAPALI.has(x.asama) ? sonSevk.get(x.siparis_id) ?? null : null);
    return {
      ...x, tarih: s?.siparis_tarihi ?? s?.olusturma?.slice(0, 10) ?? null, sorumlu: s?.sorumlu?.ad ?? "", kapanis: kap ? trGun(kap) : null, kat: x.kategori ?? "Diğer",
      para: kurus(x.tutar), hPara: x.hakedis_tutar == null ? null : kurus(x.hakedis_tutar),
      ekip: m?.ekip?.ad ?? null, ekipId: m?.ekip_id ?? null, mKapandi: m?.kapandi_at ? trGun(m.kapandi_at) : null, sahaBas: m?.sahada_bas ?? null,
    };
  });
  const tr = (a: string, b: string) => a.localeCompare(b, "tr");
  const O = tum.filter((x) => (!f.kat || x.kat === f.kat) && (!f.il || x.il === f.il) && (!f.sor || (f.sor === "-" ? !x.sorumlu : x.sorumlu === f.sor)));
  return {
    bugun, D: donemOku(f, bugun), O, sevk: V, fiyat: Y.data === true, f,
    kategoriler: [...new Set(tum.map((x) => x.kat))].sort(tr), iller: [...new Set(tum.map((x) => x.il).filter((v): v is string => !!v))].sort(tr),
    kisiler: [...new Set(tum.map((x) => x.sorumlu).filter(Boolean))].sort(tr),
  };
}

const donemAlt = (D: Donem) => (D.k === "tum" ? "Bütün kayıtlar" : D.k === "ozel" ? D.ad : `${D.ad} · ${tarih(D.bas)} – ${tarih(D.bit)}`);
const istasyon = (x: S): Hucre => kisaAd(x.bayi);

// ── Satış ────────────────────────────────────────────────────────────────────────────────────────────────────────
const SATIS_GRUP = [["musteri", "Müşteri"], ["urun", "Ürün"], ["il", "İl"], ["ay", "Ay"], ["temsilci", "Temsilci"]] as const;
async function satis(sb: Sb, T: Taban): Promise<Rapor> {
  const { D, O, bugun, fiyat, f } = T;
  const L = O.filter((x) => icinde(x.tarih, D));
  const onceki = D.onceki ? say(O, (x) => icinde(x.tarih, D.onceki!)) : null;
  const fark = onceki ? Math.round(((L.length - onceki) / onceki) * 100) : null;
  const fatura = (x: S) => (x.hakedis_durum === "gonderildi" || x.hakedis_durum === "odendi" ? x.hPara ?? 0n : 0n);
  const bekler = (x: S) => (x.asama === "hakedis" && x.hakedis_durum !== "gonderildi" ? x.hPara ?? x.para : 0n);
  const teslim = (K: S[]) => ort(K.filter((x) => KAPALI.has(x.asama) && x.tarih && x.kapanis).map((x) => gunFark(x.tarih!, x.kapanis!)));
  const acik = L.filter((x) => !KAPALI.has(x.asama)), gec = L.filter((x) => gecikti(x, bugun));
  const [tp, tb] = kisaPara(topla(L.map((x) => x.para)));
  const ot = teslim(L);
  const ozet: Ozet[] = [
    { ikon: "satis", ad: "Açılan Sipariş", deger: String(L.length), alt: onceki == null ? "sipariş tarihine göre" : `önceki eş dönem ${onceki}${fark == null ? "" : ` · ${fark >= 0 ? "+" : "−"}%${Math.abs(fark)}`}` },
    fiyat ? { ikon: "para", ad: "Sipariş Tutarı", deger: tp, birim: tb, alt: `faturalanan ${kisaPara(topla(L.map(fatura))).join(" ")} · bekleyen ${kisaPara(topla(L.map(bekler))).join(" ")}${L.some((x) => x.fiyatsiz_kalem) ? ` · ${L.filter((x) => x.fiyatsiz_kalem).length} işte fiyat eksik` : ""}` }
      : { ikon: "onay", ad: "Kapanan Sipariş", deger: String(L.length - acik.length), alt: `${acik.length} sipariş açık` },
    { ikon: "saat", ad: "Ortalama Teslim Süresi", deger: ondalik(ot), birim: ot == null ? undefined : "gün", alt: "sipariş tarihinden teslim kapanışına" },
    { ikon: "uyari", ad: "Termini Geçen", deger: String(gec.length), ton: gec.length ? "kirmizi" : undefined, alt: acik.length ? `açık ${acik.length} siparişin %${yuzde(gec.length, acik.length)}'i` : "açık sipariş yok" },
  ];
  // Grafik: dilimlere göre açılan sipariş, en kalabalık üç kategoriyle.
  const Dl = dilimler(D, L.map((x) => x.tarih!));
  const katSay = [...Map.groupBy(L, (x) => x.kat)].sort((a, b) => b[1].length - a[1].length).map(([k]) => k);
  const seriAd = katSay.length > 4 ? [...katSay.slice(0, 3), "Diğer"] : katSay;
  const seri = seriAd.map((k, i) => ({ ad: k, renk: k === "Diğer" && katSay.length > 4 ? "#D9D5CA" : ["#D9D5CA", "#8FA9C4", "#B3A6D4", "#CDB57E"].includes(katHex(k)) ? katHex(k) : ["#8FA9C4", "#B3A6D4", "#CDB57E", "#A8D5C2"][i % 4], v: Dl.map((d) => say(L, (x) => icinde(x.tarih, d) && (k === "Diğer" && katSay.length > 4 ? !katSay.slice(0, 3).includes(x.kat) : x.kat === k))) }));
  const ilG = [...Map.groupBy(L, (x) => x.il ?? "İl Yok")].sort((a, b) => b[1].length - a[1].length);
  const ilSatir = ilG.slice(0, 5).map(([il, K]) => ({ ad: baslik(il), v: K.length, yan: fiyat ? kisaPara(topla(K.map((x) => x.para))).join(" ") : undefined, href: il === "İl Yok" ? undefined : liste(f, "satis", { il }) }));
  if (ilG.length > 5) ilSatir.push({ ad: `Diğer ${ilG.length - 5} İl`, v: ilG.slice(5).reduce((a, [, K]) => a + K.length, 0), yan: fiyat ? kisaPara(topla(ilG.slice(5).flatMap(([, K]) => K.map((x) => x.para)))).join(" ") : undefined, href: undefined });
  const grafik: Grafik[] = [
    { tip: "sutun", ad: Dl.length && gunFark(Dl[0].bas, Dl[0].bit) < 10 ? "Haftalara Göre Açılan Sipariş" : "Aylara Göre Açılan Sipariş", etiket: Dl.map((d) => d.ad), seri },
    { tip: "yatay", ad: "İllere Göre", yan: fiyat ? "sipariş · tutar" : "sipariş", satir: ilSatir },
  ];
  const grup = SATIS_GRUP.some(([k]) => k === f.grup) ? f.grup! : "musteri";
  const ortak = { baslik: "Satış Raporu", alt: `${donemAlt(D)} · sipariş tarihine göre${fiyat ? " · tutarlar KDV hariç" : ""}`, ozet, grafik, tabloAd: "Döküm", gruplar: SATIS_GRUP, grup };

  if (grup === "urun") {
    type K = { siparis_id: number; miktar: number; urun: { id: number; kod: string; ad: string } | null; kalem_fiyat: { tutar: number | null } | { tutar: number | null }[] | null };
    const ids = new Set(L.map((x) => x.siparis_id));
    const KL = (await hepsi<K>((s) => s.from("kalem").select("siparis_id,miktar,urun(id,kod,ad),kalem_fiyat(tutar)").order("id"), sb)).filter((k) => ids.has(k.siparis_id) && k.urun);
    const satirlar: Sat[] = [...Map.groupBy(KL, (k) => k.urun!.id)].map(([id, G]) => {
      const tutar = topla(G.map((k) => kurus((Array.isArray(k.kalem_fiyat) ? k.kalem_fiyat[0] : k.kalem_fiyat)?.tutar)));
      return { id: String(id), href: `/urun/${id}`, hrefAd: `${G[0].urun!.kod} ürün kartı`, h: { kod: G[0].urun!.kod, ad: baslik(G[0].urun!.ad), siparis: new Set(G.map((k) => k.siparis_id)).size, miktar: Math.round(G.reduce((a, k) => a + Number(k.miktar ?? 0), 0) * 1000) / 1000, tutar: Number(tutar) } };
    });
    const sutunlar: Sut[] = [
      { k: "kod", ad: "Kod", tip: "sip", en: "110px" }, { k: "ad", ad: "Ürün", en: "minmax(240px,1fr)" }, { k: "siparis", ad: "Sipariş", tip: "sayi", en: "100px" }, { k: "miktar", ad: "Miktar", tip: "sayi", en: "110px" },
      ...(fiyat ? [{ k: "tutar", ad: "Tutar ₺", tip: "para", en: "170px" } as Sut] : []),
    ];
    return { ...ortak, tabloAlt: "satıra tıklayınca ürün kartı açılır", sutunlar, satirlar, sira: ["miktar", "azalan"], bos: "Bu dönemde ürün kalemi yok." };
  }

  const anahtar = (x: S) => (grup === "il" ? x.il ?? "" : grup === "ay" ? x.tarih!.slice(0, 7) : grup === "temsilci" ? x.sorumlu : x.kat);
  const satirHucre = (K: S[]): Record<string, Hucre> => ({
    siparis: K.length, acik: say(K, (x) => !KAPALI.has(x.asama)), kapali: say(K, (x) => KAPALI.has(x.asama)), geciken: say(K, (x) => gecikti(x, bugun)),
    tutar: Number(topla(K.map((x) => x.para))), fatura: Number(topla(K.map(fatura))), bekleyen: Number(topla(K.map(bekler))), gun: teslim(K),
  });
  const satirlar: Sat[] = [...Map.groupBy(L, anahtar)].map(([k, K]) => {
    const ad = grup === "il" ? baslik(k) || "İl Yok" : grup === "ay" ? `${AYLAR[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}` : grup === "temsilci" ? baslik(k) || "Atanmamış" : k;
    const ist = new Set(K.map((x) => x.bayi)).size;
    const href = grup === "il" ? (k ? liste(f, "satis", { il: k }) : undefined) : grup === "ay" ? liste(f, "satis", { donem: undefined, bas: `${k}-01`, bit: `${k}-31` }) : grup === "temsilci" ? liste(f, "satis", { sor: k || "-" }) : liste(f, "satis", { kat: k });
    return { id: k || "-", href, hrefAd: `${ad} siparişleri`, kat: grup === "musteri" ? k : undefined, alt: `${ist} istasyon`, h: { ad, sk: grup === "ay" ? k : ad, ...satirHucre(K) } };
  });
  const sutunlar: Sut[] = [
    { k: "ad", ad: SATIS_GRUP.find(([k]) => k === grup)![1], en: "minmax(220px,1.4fr)" }, { k: "siparis", ad: "Sipariş", tip: "sayi", en: "76px" }, { k: "acik", ad: "Açık", tip: "sayi", en: "64px" },
    { k: "kapali", ad: "Kapalı", tip: "sayi", en: "70px" }, { k: "geciken", ad: "Geciken", tip: "sayi", en: "78px" },
    ...(fiyat ? [{ k: "tutar", ad: "Sipariş Tutarı ₺", tip: "para", en: "150px" }, { k: "fatura", ad: "Faturalanan ₺", tip: "para", en: "150px" }, { k: "bekleyen", ad: "Hakediş Bekleyen ₺", tip: "para", en: "160px" }] as Sut[] : []),
    { k: "gun", ad: "Ort. Teslim Gün", tip: "sayi", en: "126px" },
  ];
  return { ...ortak, tabloAlt: "satıra tıklayınca o grubun siparişleri açılır", sutunlar, satirlar, toplam: { ad: "Toplam", ...satirHucre(L) }, sira: grup === "ay" ? ["ad", "artan"] : ["siparis", "azalan"], bos: "Bu dönemde açılan sipariş yok." };
}

// ── Üretim Durumu ────────────────────────────────────────────────────────────────────────────────────────────────
async function uretim(sb: Sb, T: Taban): Promise<Rapor> {
  const { O, bugun } = T;
  const [ic, acik, sorun] = await Promise.all([
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; bolum_id: number; ad: string; adim: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id,ad,adim").order("siparis_id").order("bolum_id"), sb),
    sb.from("sorun").select("id,sebep,adim(parca(kalem(siparis_id)))").is("kapandi_at", null),
  ]);
  const icT = new Map(ic.map((t) => [t.siparis_id, t.ic_termin]));
  const sorunlu = new Set(((sorun.data ?? []) as unknown as { adim: { parca: { kalem: { siparis_id: number } | null } | null } | null }[]).map((s) => s.adim?.parca?.kalem?.siparis_id).filter((v): v is number => !!v));
  const U = O.filter((x) => x.asama === "uretim"), pzr = new Date(Date.parse(pazartesi(bugun)) + 6 * 86400000).toISOString().slice(0, 10);
  const gec = U.filter((x) => (icT.get(x.siparis_id) ?? "9999") < bugun), hafta = U.filter((x) => { const t = icT.get(x.siparis_id); return !!t && t >= bugun && t <= pzr; });
  const satirlar: Sat[] = U.map((x) => {
    const t = icT.get(x.siparis_id) ?? null, g = t ? gunFark(bugun, t) : null;
    const C = acik.filter((a) => a.siparis_id === x.siparis_id).sort((a, b) => b.adim - a.adim);
    const d: Hucre = sorunlu.has(x.siparis_id) ? { ton: "turuncu", ad: "Sorunla Bekliyor" } : g == null ? { ton: "gri", ad: "İç Termin Yok" } : g < 0 ? { ton: "kirmizi", ad: `${-g} Gün Gecikti` } : g <= 3 ? { ton: "turuncu", ad: g === 0 ? "Bugün" : `${g} Gün Kaldı` } : { ton: "yesil", ad: "Zamanında" };
    return { id: String(x.siparis_id), href: `/uretim/is/${x.siparis_id}`, hrefAd: `${x.no} iş kartı`, kat: x.kat, alt: x.il ? baslik(x.il) : undefined,
      h: { no: x.no, ad: istasyon(x), yer: C.length ? baslik(C[0].ad) + (C.length > 1 ? ` +${C.length - 1}` : "") : "Yapılabilir Adım Yok", ilerleme: { a: x.parca_hazir ?? 0, b: x.parca_toplam ?? 0 }, ic: t, durum: d } };
  });
  const bolumG = [...Map.groupBy(acik.filter((a) => U.some((x) => x.siparis_id === a.siparis_id)), (a) => a.ad)].map(([ad, K]) => ({ ad: baslik(ad), v: new Set(K.map((k) => k.siparis_id)).size, yan: `${K.reduce((a, k) => a + k.adim, 0)} adım` })).sort((a, b) => b.v - a.v);
  return {
    baslik: "Üretim Güncel Durumu", alt: `${tarih(bugun, true)} itibarıyla üretimdeki siparişler: nerede, ne kadarı bitti, iç termine yetişiyor mu`,
    ozet: [
      { ikon: "uretim", ad: "Sipariş Üretimde", deger: String(U.length), alt: `${U.reduce((a, x) => a + (x.parca_toplam ?? 0) - (x.parca_hazir ?? 0), 0)} parça bekliyor` },
      { ikon: "uyari", ad: "İç Termini Geçti", deger: String(gec.length), ton: gec.length ? "kirmizi" : undefined, alt: gec.length ? `en eskisi ${Math.max(...gec.map((x) => gunFark(icT.get(x.siparis_id)!, bugun)))} gün` : "geciken yok" },
      { ikon: "takvim", ad: "Bu Hafta İç Termini Olan", deger: String(hafta.length), alt: `${tarih(bugun)} – ${tarih(pzr)}` },
      { ikon: "saat", ad: "Sorunla Bekliyor", deger: String(sorunlu.size), ton: sorunlu.size ? "turuncu" : undefined, alt: "açık sorun kaydı olan sipariş" },
    ],
    grafik: [{ tip: "yatay", ad: "Bölümlerde Bekleyen Sipariş", yan: "sipariş · yapılabilir adım", satir: bolumG.slice(0, 8) }],
    tabloAd: "Üretimdeki Siparişler", tabloAlt: "satıra tıklayınca iş kartı açılır", satirlar, sira: ["ic", "artan"], bos: "Üretimde sipariş yok.",
    sutunlar: [
      { k: "no", ad: "Sipariş", tip: "sip", en: "104px" }, { k: "ad", ad: "İstasyon", en: "minmax(200px,1.2fr)" }, { k: "yer", ad: "Şu An", en: "minmax(170px,1fr)" },
      { k: "ilerleme", ad: "Hazır Parça", tip: "oran", en: "170px" }, { k: "ic", ad: "İç Termin", tip: "tarih", en: "96px" }, { k: "durum", ad: "Durum", tip: "durum", en: "150px" },
    ],
  };
}

// ── Kapasite ve Yük ──────────────────────────────────────────────────────────────────────────────────────────────
async function kapasite(sb: Sb, T: Taban): Promise<Rapor> {
  const { O, bugun } = T;
  const [B, Y, A, ic, acik] = await Promise.all([
    sb.from("bolum").select("id,kod,ad").order("id"),
    sb.from("bolum_yuk").select("bolum_id,acik_adim,suresiz_adim,acik_plan_dk,kapasite_saat_hafta"),
    hepsi<{ bolum_id: number; plan_dk: number | null; parca: { kalem: { siparis_id: number } | null } | null }>((s) => s.from("adim").select("bolum_id,plan_dk,parca!inner(kalem!inner(siparis_id))").neq("durum", "bitti").order("id"), sb),
    hepsi<{ siparis_id: number; ic_termin: string }>((s) => s.from("siparis_ic_termin").select("siparis_id,ic_termin").order("siparis_id"), sb),
    hepsi<{ siparis_id: number; bolum_id: number }>((s) => s.from("siparis_acik_bolum").select("siparis_id,bolum_id").order("siparis_id").order("bolum_id"), sb),
  ]);
  const icT = new Map(ic.map((t) => [t.siparis_id, t.ic_termin])), sec = new Set(O.map((x) => x.siparis_id));
  const yuk = new Map(((Y.data ?? []) as { bolum_id: number; acik_adim: number; suresiz_adim: number; acik_plan_dk: number; kapasite_saat_hafta: number }[]).map((y) => [y.bolum_id, y]));
  const pzt = pazartesi(bugun);
  // Açık adım, siparişinin iç termininin haftasına yazılır; termini geçmiş olan bu haftaya, termini olmayan "Sonrası"na.
  const hafta = (sid: number | undefined) => { const t = sid ? icT.get(sid) : undefined; if (!t) return 4; const n = Math.floor(gunFark(pzt, t) / 7); return n < 0 ? 0 : n > 3 ? 4 : n; };
  const hAd = [0, 1, 2, 3].map((i) => { const d = new Date(Date.parse(pzt) + i * 7 * 86400000).toISOString().slice(0, 10); return i === 0 ? "Bu Hafta" : `${d.slice(8, 10)} ${AYLAR[+d.slice(5, 7) - 1]}`; });
  const BL = (B.data ?? []) as { id: number; kod: string; ad: string }[];
  const satirlar: Sat[] = BL.map((b) => {
    const y = yuk.get(b.id), kap = Number(y?.kapasite_saat_hafta ?? 0);
    const K = A.filter((a) => a.bolum_id === b.id && (!T.f.kat && !T.f.il && !T.f.sor ? true : sec.has(a.parca?.kalem?.siparis_id ?? -1)));
    const dk = K.reduce((a, k) => a + Number(k.plan_dk ?? 0), 0), saat = Math.round((dk / 60) * 10) / 10, suresiz = say(K, (k) => k.plan_dk == null);
    const hucre = (i: number): Hucre => { const H = K.filter((k) => hafta(k.parca?.kalem?.siparis_id) === i); const s = H.reduce((a, k) => a + Number(k.plan_dk ?? 0), 0) / 60; return { yuzde: kap > 0 && s > 0 ? Math.round((s / kap) * 100) : null, n: H.length }; };
    return { id: String(b.id), href: `/uretim/bolum/${b.id}`, hrefAd: `${baslik(b.ad)} usta ekranı`, alt: b.kod,
      h: { ad: baslik(b.ad), siparis: new Set(acik.filter((a) => a.bolum_id === b.id && sec.has(a.siparis_id)).map((a) => a.siparis_id)).size, adim: K.length, suresiz, saat: dk ? saat : null, kap: kap || null, h0: hucre(0), h1: hucre(1), h2: hucre(2), h3: hucre(3), h4: hucre(4) } };
  });
  const top = (k: string) => satirlar.reduce((a, s) => a + Number(s.h[k] ?? 0), 0);
  const kapYok = say(satirlar, (s) => !s.h.kap), ustte = say(satirlar, (s) => [s.h.h0, s.h.h1, s.h.h2, s.h.h3].some((h) => typeof h === "object" && h !== null && "yuzde" in h && (h.yuzde ?? 0) > 100));
  const hazir = top("suresiz") === 0 && kapYok === 0;
  return {
    baslik: "Kapasite ve Yük", alt: "Bölüm bölüm açık iş, yük ve önümüzdeki dört hafta. Adımlar siparişin iç termininin haftasına yazılır",
    ozet: [
      { ikon: "uretim", ad: "Açık Adım", deger: String(top("adim")), alt: `${say(satirlar, (s) => Number(s.h.adim) > 0)} bölümde iş var` },
      { ikon: "saat", ad: "Süresi Girilmemiş Adım", deger: String(top("suresiz")), ton: top("suresiz") ? "turuncu" : "yesil", alt: "ürün kartı rotasında süre yok" },
      { ikon: "kutu", ad: "Kapasitesi Girilmemiş Bölüm", deger: `${kapYok} / ${satirlar.length}`, ton: kapYok ? "turuncu" : "yesil", alt: "tezgah haftalık saati boş" },
      { ikon: "uyari", ad: "Kapasite Üstünde Bölüm", deger: hazir || ustte ? String(ustte) : "—", ton: ustte ? "kirmizi" : undefined, alt: hazir || ustte ? "önümüzdeki dört haftada" : "süre ve kapasite girilince hesaplanır" },
    ],
    grafik: [{ tip: "yatay", ad: "Bölümlere Göre Açık Adım", yan: "adım · bekleyen sipariş", satir: satirlar.map((s) => ({ ad: String(s.h.ad), v: Number(s.h.adim), yan: `${s.h.siparis} sipariş`, href: s.href })).filter((s) => s.v > 0).sort((a, b) => b.v - a.v).slice(0, 8) }],
    tabloAd: "Bölümler", tabloAlt: "hafta sütunu: süre ve kapasite varsa doluluk yüzdesi, yoksa adım sayısı", satirlar, sira: ["adim", "azalan"], bos: "Tanımlı bölüm yok.",
    uyari: hazir ? undefined : "Saat ve doluluk yüzdesi için ürün kartlarındaki işlem süreleri ile tezgahların haftalık saatleri gerekli. Girilene kadar bu rapor adım sayısını gösterir.",
    toplam: { ad: "Toplam", adim: top("adim"), suresiz: top("suresiz"), saat: top("saat") || null, kap: top("kap") || null },
    sutunlar: [
      { k: "ad", ad: "Bölüm", en: "minmax(190px,1.3fr)" }, { k: "siparis", ad: "Sipariş", tip: "sayi", en: "64px" }, { k: "adim", ad: "Açık Adım", tip: "sayi", en: "78px" }, { k: "suresiz", ad: "Süresiz", tip: "sayi", en: "64px" },
      { k: "saat", ad: "Yük Saat", tip: "sayi", en: "76px" }, { k: "kap", ad: "Haftalık Saat", tip: "sayi", en: "96px" },
      ...hAd.map((ad, i) => ({ k: `h${i}`, ad, tip: "isi", en: "72px" }) as Sut), { k: "h4", ad: "Sonrası", tip: "isi", en: "72px" },
    ],
  };
}

// ── Sevk ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function sevk(T: Taban): Rapor {
  const { D, O, f } = T;
  const sip = new Map(O.map((x) => [x.siparis_id, x]));
  const hepsiSevk = T.sevk.filter((v) => sip.has(v.siparis_id) && v.at).sort((a, b) => a.at.localeCompare(b.at));
  const sira = new Map<number, number>(), kacinci = new Map<number, number>();
  for (const v of hepsiSevk) { sira.set(v.siparis_id, (sira.get(v.siparis_id) ?? 0) + 1); kacinci.set(v.id, sira.get(v.siparis_id)!); }
  const V = hepsiSevk.filter((v) => icinde(trGun(v.at), D));
  const parca = (v: typeof V[number]) => v.sevk_parca?.length ?? 0;
  const Dl = dilimler(D, V.map((v) => trGun(v.at)));
  const bekleyen = O.reduce((a, x) => a + Math.max(0, (x.parca_hazir ?? 0) - (x.parca_sevk ?? 0)), 0);
  const satirlar: Sat[] = V.map((v) => {
    const x = sip.get(v.siparis_id)!, kalan = Math.max(0, (x.parca_toplam ?? 0) - (x.parca_sevk ?? 0));
    return { id: String(v.id), href: `/siparis/${x.siparis_id}`, hrefAd: `${x.no} sipariş sayfası`, kat: x.kat, alt: x.il ? baslik(x.il) : undefined,
      h: { tarih: trGun(v.at), no: x.no, ad: istasyon(x), parca: parca(v), kacinci: `${kacinci.get(v.id)} / ${sira.get(v.siparis_id)}`, arac: [v.arac, v.plaka, v.kargo_firma].filter(Boolean).join(" · ") || "—", kalan,
        durum: kalan ? { ton: "turuncu", ad: "Kalan Var" } : { ton: "yesil", ad: "Tamamı Gitti" } } };
  });
  return {
    baslik: "Sevk Raporu", alt: `${donemAlt(D)} · sevk tarihine göre`,
    ozet: [
      { ikon: "sevk", ad: "Sevk", deger: String(V.length), alt: `${new Set(V.map((v) => v.siparis_id)).size} sipariş için` },
      { ikon: "kutu", ad: "Sevk Edilen Parça", deger: String(V.reduce((a, v) => a + parca(v), 0)), alt: V.length ? `sevk başına ortalama ${ondalik(ort(V.map(parca)))}` : "bu dönemde sevk yok" },
      { ikon: "uyari", ad: "Parçalı Giden Sipariş", deger: String(new Set(V.filter((v) => (sira.get(v.siparis_id) ?? 0) > 1).map((v) => v.siparis_id)).size), alt: "birden çok seferde giden" },
      { ikon: "onay", ad: "Hazır, Sevk Bekleyen Parça", deger: String(bekleyen), ton: bekleyen ? "turuncu" : undefined, alt: "şu an depoda" },
    ],
    grafik: [
      { tip: "sutun", ad: Dl.length && gunFark(Dl[0].bas, Dl[0].bit) < 10 ? "Haftalara Göre Sevk Edilen Parça" : "Aylara Göre Sevk Edilen Parça", etiket: Dl.map((d) => d.ad), seri: [{ ad: "Parça", renk: "#8FA9C4", v: Dl.map((d) => V.filter((v) => icinde(trGun(v.at), d)).reduce((a, v) => a + parca(v), 0)) }] },
      { tip: "yatay", ad: "İllere Göre Sevk", yan: "sevk · parça", satir: [...Map.groupBy(V, (v) => sip.get(v.siparis_id)!.il ?? "İl Yok")].map(([il, K]) => ({ ad: baslik(il), v: K.length, yan: `${K.reduce((a, v) => a + parca(v), 0)} parça`, href: il === "İl Yok" ? undefined : `/rapor/sevk?${new URLSearchParams({ ...(f.donem ? { donem: f.donem } : {}), il })}` })).sort((a, b) => b.v - a.v).slice(0, 6) },
    ],
    tabloAd: "Sevkler", tabloAlt: "satıra tıklayınca sipariş sayfası açılır", satirlar, sira: ["tarih", "azalan"], bos: "Bu dönemde sevk yok.",
    sutunlar: [
      { k: "tarih", ad: "Tarih", tip: "tarih", en: "92px" }, { k: "no", ad: "Sipariş", tip: "sip", en: "104px" }, { k: "ad", ad: "İstasyon", en: "minmax(200px,1.3fr)" }, { k: "parca", ad: "Parça", tip: "sayi", en: "70px" },
      { k: "kacinci", ad: "Kaçıncı Sevk", tip: "sayi", en: "104px" }, { k: "arac", ad: "Araç", en: "minmax(150px,1fr)" }, { k: "kalan", ad: "Kalan Parça", tip: "sayi", en: "100px" }, { k: "durum", ad: "Durum", tip: "durum", en: "130px" },
    ],
  };
}

// ── Parçalı Sevk ─────────────────────────────────────────────────────────────────────────────────────────────────
function parcali(T: Taban): Rapor {
  const { O, bugun } = T;
  const son = new Map<number, string>();
  for (const v of T.sevk) if (v.at && (son.get(v.siparis_id) ?? "") < v.at) son.set(v.siparis_id, v.at);
  const P = O.filter((x) => (x.parca_sevk ?? 0) > 0 && (x.parca_sevk ?? 0) < (x.parca_toplam ?? 0));
  const satirlar: Sat[] = P.map((x) => {
    const top = x.parca_toplam ?? 0, hz = x.parca_hazir ?? 0, sv = x.parca_sevk ?? 0, s = son.get(x.siparis_id), g = s ? gunFark(trGun(s), bugun) : null;
    return { id: String(x.siparis_id), href: `/siparis/${x.siparis_id}`, hrefAd: `${x.no} sipariş sayfası`, kat: x.kat, alt: x.il ? baslik(x.il) : undefined,
      h: { no: x.no, ad: istasyon(x), toplam: top, hazir: hz, sevk: sv, kalan: top - sv, depoda: hz - sv, sefer: x.sevk_sayisi ?? 0, son: s ? trGun(s) : null, gun: g,
        durum: hz - sv > 0 ? { ton: "turuncu", ad: hz === top ? "Kalanı Hazır" : "Bir Kısmı Hazır" } : { ton: "mavi", ad: "Kalanı Üretimde" } } };
  });
  const top = (k: string) => satirlar.reduce((a, s) => a + Number(s.h[k] ?? 0), 0);
  const enUzun = Math.max(0, ...satirlar.map((s) => Number(s.h.gun ?? 0)));
  return {
    baslik: "Parçalı Sevk", alt: `${tarih(bugun, true)} itibarıyla bir kısmı gitmiş, kalanı bekleyen siparişler`,
    ozet: [
      { ikon: "kutu", ad: "Parçalı Sipariş", deger: String(P.length), alt: "bir kısmı sevk edildi, kalanı duruyor" },
      { ikon: "uyari", ad: "Kalan Parça", deger: String(top("kalan")), alt: `${top("sevk")} parça gitti` },
      { ikon: "onay", ad: "Kalanı Hazır Parça", deger: String(top("depoda")), ton: top("depoda") ? "turuncu" : undefined, alt: "depoda, yüklenebilir" },
      { ikon: "saat", ad: "En Uzun Bekleyen", deger: P.length ? String(enUzun) : "—", birim: P.length ? "gün" : undefined, alt: "son sevkten bu yana" },
    ],
    grafik: [], tabloAd: "Kalanı Bekleyen Siparişler", tabloAlt: "satıra tıklayınca sipariş sayfası açılır", satirlar, sira: ["gun", "azalan"], bos: "Parçalı giden, kalanı bekleyen sipariş yok.",
    toplam: { ad: "Toplam", toplam: top("toplam"), hazir: top("hazir"), sevk: top("sevk"), kalan: top("kalan"), depoda: top("depoda") },
    sutunlar: [
      { k: "no", ad: "Sipariş", tip: "sip", en: "104px" }, { k: "ad", ad: "İstasyon", en: "minmax(200px,1.3fr)" }, { k: "toplam", ad: "İstenen", tip: "sayi", en: "76px" }, { k: "hazir", ad: "Hazır", tip: "sayi", en: "64px" },
      { k: "sevk", ad: "Sevk Edilen", tip: "sayi", en: "96px" }, { k: "kalan", ad: "Kalan", tip: "sayi", en: "64px" }, { k: "depoda", ad: "Depoda", tip: "sayi", en: "76px" }, { k: "sefer", ad: "Sevk", tip: "sayi", en: "56px" },
      { k: "son", ad: "Son Sevk", tip: "tarih", en: "92px" }, { k: "gun", ad: "Bekleme Gün", tip: "sayi", en: "104px" }, { k: "durum", ad: "Durum", tip: "durum", en: "140px" },
    ],
  };
}

// ── Montaj ───────────────────────────────────────────────────────────────────────────────────────────────────────
const MONTAJ_GRUP = [["ekip", "Ekip"], ["il", "İl"]] as const;
async function montaj(sb: Sb, T: Taban): Promise<Rapor> {
  const { D, O, bugun, f } = T;
  const masrafR = await sb.from("montaj_masraf").select("tutar,tarih,montaj_isi(siparis_id)");
  const masraf = new Map<number, bigint>();
  for (const m of (masrafR.data ?? []) as unknown as { tutar: number; tarih: string; montaj_isi: { siparis_id: number } | null }[]) {
    if (m.montaj_isi && icinde(m.tarih, D)) masraf.set(m.montaj_isi.siparis_id, (masraf.get(m.montaj_isi.siparis_id) ?? 0n) + kurus(m.tutar));
  }
  const M = O.filter((x) => x.teslim === "montajli");
  const acik = M.filter((x) => x.asama === "montaj"), kapanan = M.filter((x) => icinde(x.mKapandi, D));
  const grup = MONTAJ_GRUP.some(([k]) => k === f.grup) ? f.grup! : "ekip";
  const anahtar = (x: S) => (grup === "il" ? x.il ?? "" : x.ekip ?? "");
  const ilgili = M.filter((x) => x.asama === "montaj" || icinde(x.mKapandi, D));
  const hucre = (K: S[]): Record<string, Hucre> => ({
    bekleyen: say(K, (x) => x.asama === "montaj" && !x.sahaBas), sahada: say(K, (x) => x.asama === "montaj" && !!x.sahaBas), kapanan: say(K, (x) => icinde(x.mKapandi, D)),
    gun: ort(K.filter((x) => icinde(x.mKapandi, D) && x.sahaBas).map((x) => gunFark(x.sahaBas!, x.mKapandi!) + 1)), geciken: say(K, (x) => x.asama === "montaj" && !!x.termin && x.termin < bugun),
    masraf: Number(topla(K.map((x) => masraf.get(x.siparis_id) ?? 0n))),
  });
  const satirlar: Sat[] = [...Map.groupBy(ilgili, anahtar)].map(([k, K]) => {
    const ad = grup === "il" ? baslik(k) || "İl Yok" : baslik(k) || "Ekip Atanmamış";
    return { id: k || "-", href: grup === "il" && k ? liste(f, "montaj", { il: k, asama: "montaj" }) : "/montaj", hrefAd: grup === "il" ? `${ad} montaj siparişleri` : "Montaj ekranı", alt: grup === "ekip" ? `${new Set(K.map((x) => x.il).filter(Boolean)).size} il` : undefined, h: { ad, ...hucre(K) } };
  });
  const og = ort(kapanan.filter((x) => x.sahaBas).map((x) => gunFark(x.sahaBas!, x.mKapandi!) + 1));
  const topMasraf = topla([...masraf].filter(([sid]) => M.some((x) => x.siparis_id === sid)).map(([, v]) => v));
  return {
    baslik: "Montaj Raporu", alt: `Bekleyen ve sahadaki işler şu an · kapanan ve masraf: ${donemAlt(D)}`,
    ozet: [
      { ikon: "montaj", ad: "Sipariş Montaj Aşamasında", deger: String(acik.length), alt: `${say(acik, (x) => !!x.sahaBas)} ekip sahada` },
      { ikon: "kisi", ad: "Ekip Atanmamış", deger: String(say(acik, (x) => !x.ekip)), ton: say(acik, (x) => !x.ekip) ? "turuncu" : undefined, alt: `${say(acik, (x) => !x.montaj_randevu)} işin randevusu yok` },
      { ikon: "onay", ad: "Kapanan Montaj", deger: String(kapanan.length), alt: og == null ? "saha süresi kaydı yok" : `ortalama ${ondalik(og)} gün sahada` },
      { ikon: "para", ad: "Montaj Masrafı", deger: kisaPara(topMasraf)[0], birim: kisaPara(topMasraf)[1], alt: "dönemde girilen masraflar" },
    ],
    grafik: [{ tip: "yatay", ad: "İllere Göre Bekleyen Montaj", yan: "sipariş", satir: [...Map.groupBy(acik, (x) => x.il ?? "İl Yok")].map(([il, K]) => ({ ad: baslik(il), v: K.length, href: il === "İl Yok" ? undefined : liste(f, "montaj", { il, asama: "montaj" }) })).sort((a, b) => b.v - a.v).slice(0, 8) }],
    tabloAd: "Döküm", gruplar: MONTAJ_GRUP, grup, satirlar, sira: ["bekleyen", "azalan"], bos: "Montaj işi yok.", toplam: { ad: "Toplam", ...hucre(ilgili) },
    sutunlar: [
      { k: "ad", ad: grup === "il" ? "İl" : "Ekip", en: "minmax(200px,1.4fr)" }, { k: "bekleyen", ad: "Bekleyen", tip: "sayi", en: "92px" }, { k: "sahada", ad: "Sahada", tip: "sayi", en: "84px" }, { k: "kapanan", ad: "Kapanan", tip: "sayi", en: "92px" },
      { k: "gun", ad: "Ort. Saha Gün", tip: "sayi", en: "118px" }, { k: "geciken", ad: "Termini Geçen", tip: "sayi", en: "118px" }, { k: "masraf", ad: "Masraf ₺", tip: "para", en: "150px" },
    ],
  };
}

// ── Hakediş ──────────────────────────────────────────────────────────────────────────────────────────────────────
const HAKEDIS_GRUP = [["musteri", "Müşteri"], ["il", "İl"]] as const;
async function hakedis(sb: Sb, T: Taban): Promise<Rapor> {
  const { D, O, bugun, f, fiyat } = T;
  const H = await hepsi<{ siparis_id: number; durum: string; tutar: number | null; gonderildi_at: string | null; odendi_at: string | null }>((s) => s.from("hakedis").select("siparis_id,durum,tutar,gonderildi_at,odendi_at").order("id"), sb);
  const hk = new Map(H.map((h) => [h.siparis_id, h]));
  const K = O.filter((x) => KAPALI.has(x.asama));
  const yas = (x: S) => { const g = hk.get(x.siparis_id)?.gonderildi_at; return g ? gunFark(trGun(g), bugun) : 0; };
  const hazir = (x: S) => x.asama === "hakedis" && x.hakedis_durum !== "gonderildi", gitti = (x: S) => x.asama === "hakedis" && x.hakedis_durum === "gonderildi";
  const odendi = (x: S) => { const o = hk.get(x.siparis_id)?.odendi_at; return x.asama === "tamam" && !!o && icinde(trGun(o), D); };
  const tut = (L: S[]) => (fiyat ? Number(topla(L.map((x) => x.hPara ?? x.para))) : 0);
  const hucre = (L: S[]): Record<string, Hucre> => {
    const G = L.filter(gitti);
    return { hazirN: say(L, hazir), hazir: tut(L.filter(hazir)), gittiN: G.length, bekleyen: tut(G), y30: tut(G.filter((x) => yas(x) <= 30)), y60: tut(G.filter((x) => yas(x) > 30 && yas(x) <= 60)), y61: tut(G.filter((x) => yas(x) > 60)), odenen: tut(L.filter(odendi)) };
  };
  const grup = HAKEDIS_GRUP.some(([k]) => k === f.grup) ? f.grup! : "musteri";
  const ilgili = K.filter((x) => hazir(x) || gitti(x) || odendi(x));
  const satirlar: Sat[] = [...Map.groupBy(ilgili, (x) => (grup === "il" ? x.il ?? "" : x.kat))].map(([k, L]) => ({
    id: k || "-", kat: grup === "musteri" ? k : undefined, href: liste(f, "hakedis", grup === "il" ? { il: k || undefined, asama: "hakedis" } : { kat: k, asama: "hakedis" }), hrefAd: `${k} hakediş siparişleri`,
    h: { ad: grup === "il" ? baslik(k) || "İl Yok" : k, ...hucre(L) },
  }));
  const t = hucre(ilgili), gec = ilgili.filter((x) => gitti(x) && yas(x) > 60);
  const p = (v: Hucre): [string, string] => (fiyat ? kisaPara(BigInt(Number(v ?? 0))) : ["—", ""]);
  return {
    baslik: "Hakediş Raporu", alt: `Bekleyenler şu an · ödenen: ${donemAlt(D)} · tutarlar KDV hariç`,
    ozet: [
      { ikon: "para", ad: "Hazırlanacak Hakediş", deger: String(t.hazirN), ton: t.hazirN ? "turuncu" : undefined, alt: `${p(t.hazir).join(" ")} · henüz gönderilmedi` },
      { ikon: "saat", ad: "Ödeme Bekleyen", deger: p(t.bekleyen)[0], birim: p(t.bekleyen)[1], alt: `${t.gittiN} hakediş gönderildi` },
      { ikon: "uyari", ad: "60 Günü Geçen", deger: p(t.y61)[0], birim: p(t.y61)[1], ton: gec.length ? "kirmizi" : undefined, alt: `${gec.length} hakediş` },
      { ikon: "onay", ad: "Dönemde Ödenen", deger: p(t.odenen)[0], birim: p(t.odenen)[1], alt: `${say(ilgili, odendi)} hakediş kapandı` },
    ],
    grafik: [{ tip: "yatay", ad: "Ödeme Bekleyenin Yaşı", yan: "gönderildiği günden bu yana", satir: [{ ad: "0–30 Gün", v: Number(t.y30) / 100, yan: p(t.y30).join(" ") }, { ad: "31–60 Gün", v: Number(t.y60) / 100, yan: p(t.y60).join(" ") }, { ad: "60 Gün Üstü", v: Number(t.y61) / 100, yan: p(t.y61).join(" ") }] }],
    tabloAd: "Döküm", gruplar: HAKEDIS_GRUP, grup, satirlar, sira: ["bekleyen", "azalan"], toplam: { ad: "Toplam", ...t },
    bos: fiyat ? "Bekleyen ya da bu dönemde ödenen hakediş yok." : "Hakediş tutarlarını yalnızca fiyat yetkisi olanlar görür.",
    uyari: fiyat ? undefined : "Hakediş tutarlarını görme yetkin yok; yalnızca sayılar görünür.",
    sutunlar: ([
      { k: "ad", ad: grup === "il" ? "İl" : "Müşteri", en: "minmax(190px,1.3fr)" }, { k: "hazirN", ad: "Hazırlanacak", tip: "sayi", en: "104px" }, { k: "hazir", ad: "Hazırlanacak ₺", tip: "para", en: "140px" }, { k: "gittiN", ad: "Gönderildi", tip: "sayi", en: "92px" },
      { k: "bekleyen", ad: "Ödeme Bekleyen ₺", tip: "para", en: "150px" }, { k: "y30", ad: "0–30 Gün ₺", tip: "para", en: "130px" }, { k: "y60", ad: "31–60 Gün ₺", tip: "para", en: "130px" }, { k: "y61", ad: "60+ Gün ₺", tip: "para", en: "130px" }, { k: "odenen", ad: "Ödenen ₺", tip: "para", en: "130px" },
    ] as Sut[]).filter((s) => fiyat || s.tip !== "para"),
  };
}

// ── Termin ───────────────────────────────────────────────────────────────────────────────────────────────────────
function termin(T: Taban): Rapor {
  const { D, O, bugun, f } = T;
  const acik = O.filter((x) => !KAPALI.has(x.asama)), gec = acik.filter((x) => gecikti(x, bugun));
  const kapanan = O.filter((x) => KAPALI.has(x.asama) && x.termin && icinde(x.kapanis, D)), zamaninda = kapanan.filter((x) => x.kapanis! <= x.termin!);
  const pzr = new Date(Date.parse(pazartesi(bugun)) + 6 * 86400000).toISOString().slice(0, 10), hafta = acik.filter((x) => !!x.termin && x.termin >= bugun && x.termin <= pzr);
  const og = ort(gec.map((x) => gunFark(x.termin!, bugun)));
  const satirlar: Sat[] = gec.map((x) => ({
    id: String(x.siparis_id), href: `/siparis/${x.siparis_id}`, hrefAd: `${x.no} sipariş sayfası`, kat: x.kat, alt: x.il ? baslik(x.il) : undefined,
    h: { no: x.no, ad: istasyon(x), asama: ASAMA_AD[x.asama] ?? x.asama, termin: x.termin, gun: gunFark(x.termin!, bugun), engel: engel(x, bugun)?.replace(/^\d+ gün gecikme( · )?/, "") || "—", temsilci: baslik(x.sorumlu) || "Atanmamış" },
  }));
  return {
    baslik: "Termin Raporu", alt: `Gecikenler şu an · zamanında teslim: ${donemAlt(D)}`,
    ozet: [
      { ikon: "onay", ad: "Zamanında Teslim", deger: kapanan.length ? `%${yuzde(zamaninda.length, kapanan.length)}` : "—", ton: kapanan.length && yuzde(zamaninda.length, kapanan.length) >= 80 ? "yesil" : undefined, alt: kapanan.length ? `dönemde kapanan ${kapanan.length} siparişin ${zamaninda.length}'i` : "dönemde kapanış tarihi olan sipariş yok" },
      { ikon: "uyari", ad: "Termini Geçen Açık Sipariş", deger: String(gec.length), ton: gec.length ? "kirmizi" : undefined, alt: acik.length ? `açık ${acik.length} siparişin %${yuzde(gec.length, acik.length)}'i` : "açık sipariş yok" },
      { ikon: "saat", ad: "Ortalama Gecikme", deger: ondalik(og), birim: og == null ? undefined : "gün", alt: gec.length ? `en eskisi ${Math.max(...gec.map((x) => gunFark(x.termin!, bugun)))} gün` : "geciken yok" },
      { ikon: "takvim", ad: "Bu Hafta Termini Olan", deger: String(hafta.length), alt: `${tarih(bugun)} – ${tarih(pzr)}` },
    ],
    grafik: [
      { tip: "yatay", ad: "Gecikme Hangi Aşamada", yan: "sipariş · ortalama gün", satir: ASAMALAR.map(([k, ad]) => { const K = gec.filter((x) => x.asama === k); return { ad, v: K.length, yan: K.length ? `${ondalik(ort(K.map((x) => gunFark(x.termin!, bugun))))} gün` : undefined, href: K.length ? liste(f, "termin", { asama: k, gec: "1", donem: "tum" }) : undefined }; }).filter((s) => s.v > 0) },
      { tip: "yatay", ad: "Müşteriye Göre Geciken", yan: "sipariş", satir: [...Map.groupBy(gec, (x) => x.kat)].map(([k, K]) => ({ ad: k, v: K.length, href: liste(f, "termin", { kat: k, gec: "1", donem: "tum" }) })).sort((a, b) => b.v - a.v).slice(0, 6) },
    ],
    tabloAd: "Termini Geçen Açık Siparişler", tabloAlt: "satıra tıklayınca sipariş sayfası açılır", satirlar, sira: ["gun", "azalan"], bos: "Termini geçen açık sipariş yok.",
    sutunlar: [
      { k: "no", ad: "Sipariş", tip: "sip", en: "104px" }, { k: "ad", ad: "İstasyon", en: "minmax(200px,1.2fr)" }, { k: "asama", ad: "Aşama", en: "120px" }, { k: "termin", ad: "Termin", tip: "tarih", en: "92px" },
      { k: "gun", ad: "Gecikme Gün", tip: "sayi", en: "108px" }, { k: "engel", ad: "Ne Bekliyor", en: "minmax(180px,1fr)" }, { k: "temsilci", ad: "Temsilci", en: "130px" },
    ],
  };
}

// ── Sipariş Listesi: raporlardaki satırlara tıklayınca inilen döküm ───────────────────────────────────────────────
function siparisListesi(T: Taban): Rapor {
  const { D, O, bugun, f, fiyat } = T;
  const L = O.filter((x) => (f.gec === "1" || icinde(x.tarih, D) || D.k === "tum") && (!f.asama || x.asama === f.asama) && (f.gec !== "1" || gecikti(x, bugun)) && (!f.kapali || KAPALI.has(x.asama) === (f.kapali === "1")));
  const satirlar: Sat[] = L.map((x) => {
    const d = durum(x), g = x.termin ? gunFark(bugun, x.termin) : null;
    return { id: String(x.siparis_id), href: `/siparis/${x.siparis_id}`, hrefAd: `${x.no} sipariş sayfası`, kat: x.kat, alt: x.il ? baslik(x.il) : undefined,
      h: { no: x.no, ad: istasyon(x), asama: ASAMA_AD[x.asama] ?? x.asama, tarih: x.tarih, termin: x.termin, tutar: x.fiyatsiz_kalem && x.para === 0n ? "Fiyat girilmedi" : Number(x.para), temsilci: baslik(x.sorumlu) || "Atanmamış",
        durum: gecikti(x, bugun) && g != null ? { ton: "kirmizi", ad: `${-g} Gün Gecikti` } : d } };
  });
  const etiket = [f.kat, f.il ? baslik(f.il) : null, f.sor ? (f.sor === "-" ? "Atanmamış" : baslik(f.sor)) : null, f.asama ? ASAMA_AD[f.asama] : null, f.gec === "1" ? "Termini Geçen" : null].filter(Boolean).join(" · ");
  return {
    baslik: "Sipariş Listesi", alt: [etiket, f.gec === "1" ? null : donemAlt(D)].filter(Boolean).join(" · "),
    ozet: [], grafik: [], tabloAd: "Siparişler", tabloAlt: "satıra tıklayınca sipariş sayfası açılır", satirlar, sira: [f.gec === "1" ? "termin" : "tarih", f.gec === "1" ? "artan" : "azalan"], bos: "Bu süzgeçlere uyan sipariş yok.",
    toplam: fiyat ? { ad: `${L.length} sipariş`, tutar: Number(topla(L.map((x) => x.para))) } : undefined,
    sutunlar: [
      { k: "no", ad: "Sipariş", tip: "sip", en: "104px" }, { k: "ad", ad: "İstasyon", en: "minmax(200px,1.3fr)" }, { k: "asama", ad: "Aşama", en: "120px" }, { k: "tarih", ad: "Sipariş Tarihi", tip: "tarih", en: "108px" },
      { k: "termin", ad: "Termin", tip: "tarih", en: "92px" }, ...(fiyat ? [{ k: "tutar", ad: "Tutar ₺", tip: "para", en: "140px" } as Sut] : []), { k: "temsilci", ad: "Temsilci", en: "120px" }, { k: "durum", ad: "Durum", tip: "durum", en: "170px" },
    ],
  };
}

export async function raporKur(sb: Sb, tur: Tur, T: Taban): Promise<Rapor> {
  switch (tur) {
    case "satis": return satis(sb, T);
    case "uretim": return uretim(sb, T);
    case "kapasite": return kapasite(sb, T);
    case "sevk": return sevk(T);
    case "parcali": return parcali(T);
    case "montaj": return montaj(sb, T);
    case "hakedis": return hakedis(sb, T);
    case "termin": return termin(T);
    default: return siparisListesi(T);
  }
}

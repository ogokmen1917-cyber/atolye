"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, Eye, MailCheck, MailWarning, Search } from "lucide-react";
import { toast } from "sonner";
import { KART } from "@/components/ik";
import { ROLLER, ROL_AD, YETKILER, ne_zaman, type Bekleyen, type Kullanici } from "@/lib/hesap";
import { hesapOnayla, hesapReddet, kullaniciGuncelle, rolleBak, type Sonuc } from "@/lib/hesap-islem";
import { cn } from "@/lib/utils";

const SECIM = "h-9 rounded-md bg-yuz px-2.5 text-sm shadow-gomuk outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:opacity-60";
const DUGME = "inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-navy disabled:pointer-events-none disabled:opacity-45";
const CERCEVE = "bg-card text-foreground ring-1 ring-border ring-inset hover:bg-tile";
const CIP = "rozet";

function useIslem() {
  const [bekliyor, basla] = useTransition();
  const router = useRouter();
  const calistir = (f: () => Promise<Sonuc>) => basla(async () => {
    const r = await f();
    if (r.hata) toast.error(r.hata); else { toast.success(r.mesaj ?? "Kaydedildi"); router.refresh(); }
  });
  return { bekliyor, calistir };
}

function YetkiKutulari({ deger, degis, kapali, ad }: { deger: string[]; degis: (y: string[]) => void; kapali?: boolean; ad: string }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {YETKILER.map(([k, a]) => (
        <label key={k} className="inline-flex items-center gap-1.5 text-sm whitespace-nowrap">
          <input type="checkbox" className="size-4 accent-[var(--navy)]" checked={deger.includes(k)} disabled={kapali} aria-label={`${ad}: ${a}`}
            onChange={(e) => degis(e.target.checked ? [...deger, k] : deger.filter((x) => x !== k))} />{a}
        </label>
      ))}
    </span>
  );
}

export function LinkKopyala() {
  return (
    <button type="button" className={cn(DUGME, CERCEVE)} onClick={async () => {
      const link = `${location.origin}/giris?sekme=iste`;
      try { await navigator.clipboard.writeText(link); toast.success("Hesap İste linki kopyalandı"); } catch { toast.message(link); }
    }}><Copy className="size-4" aria-hidden />Hesap İste linkini kopyala</button>
  );
}

type Satir = Bekleyen & { oneri: number | null };
type Hesapsiz = { id: number; ad: string; rol: string };

function BekleyenSatir({ b, hesapsiz }: { b: Satir; hesapsiz: Hesapsiz[] }) {
  const { bekliyor, calistir } = useIslem();
  const [kisi, setKisi] = useState<string>(b.oneri ? String(b.oneri) : "");
  const secili = hesapsiz.find((h) => String(h.id) === kisi);
  const [rol, setRol] = useState<string>(secili?.rol ?? "");
  const [yetki, setYetki] = useState<string[]>([]);
  const [ad, setAd] = useState(b.ad ?? "");
  const [islem] = useState(() => crypto.randomUUID());
  const adGerek = b.kaynak === "1.0" && !kisi;
  const hazir = !!rol && b.dogrulandi && (!!kisi || ad.trim().length >= 3);
  const kimlik = b.ad ?? b.eposta;
  return (
    <tr className="border-b border-border align-middle last:border-b-0">
      <td className="px-3 py-2.5">
        <span className="grid gap-1.5">
          {b.kaynak === "istek" ? <span className="font-medium">{b.ad ?? "Adsız"}</span> : null}
          <select aria-label={`${b.eposta}: hangi kişi`} className={cn(SECIM, "w-56")} value={kisi} disabled={bekliyor}
            onChange={(e) => { setKisi(e.target.value); const h = hesapsiz.find((x) => String(x.id) === e.target.value); if (h) setRol(h.rol); }}>
            <option value="">{b.kaynak === "istek" ? "Yeni kişi olarak ekle" : "Yeni kişi aç…"}</option>
            {hesapsiz.map((h) => <option key={h.id} value={h.id}>{h.ad} · {ROL_AD[h.rol] ?? h.rol}</option>)}
          </select>
          {adGerek ? <input aria-label={`${b.eposta}: ad soyad`} placeholder="Ad Soyad" value={ad} onChange={(e) => setAd(e.target.value)} className={cn(SECIM, "w-56")} /> : null}
          {b.oneri && kisi === String(b.oneri) ? <span className="t-kucuk">Listedeki kişiyle eşleştirildi, kontrol et</span> : null}
        </span>
      </td>
      <td className="px-3 py-2.5 text-muted-foreground">
        <span className="block">{b.eposta}</span>
        {b.dogrulandi ? <span className={cn(CIP, "mt-1 bg-done-soft text-done")}><MailCheck className="size-3" aria-hidden />Doğrulandı</span>
          : <span className={cn(CIP, "mt-1 bg-warn-soft text-warn")}><MailWarning className="size-3" aria-hidden />E-posta doğrulanmadı</span>}
      </td>
      <td className="px-3 py-2.5">{b.kaynak === "istek" ? (b.neden ?? <span className="text-muted-foreground">—</span>) : <span className="text-muted-foreground">1.0 son giriş: {ne_zaman(b.son_giris)}</span>}</td>
      <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{ne_zaman(b.olustu).replace("Hiç girmedi", "—")}</td>
      <td className="px-3 py-2.5">
        <select aria-label={`${kimlik}: rol`} className={cn(SECIM, "w-40", !rol && "text-muted-foreground")} value={rol} disabled={bekliyor} onChange={(e) => setRol(e.target.value)}>
          <option value="">Rol seç</option>{ROLLER.map(([k, a]) => <option key={k} value={k}>{a}</option>)}
        </select>
      </td>
      <td className="px-3 py-2.5"><YetkiKutulari deger={yetki} degis={setYetki} kapali={bekliyor} ad={kimlik} /></td>
      <td className="px-3 py-2.5 text-right whitespace-nowrap">
        <button type="button" className={cn(DUGME, CERCEVE, "mr-1.5")} disabled={bekliyor}
          onClick={() => { if (confirm(`${kimlik} reddedilsin mi? 2.0'a giremez; 1.0 hesabı etkilenmez.`)) calistir(() => hesapReddet(b.auth_id)); }}>Reddet</button>
        <button type="button" className={cn(DUGME, "bg-primary text-primary-foreground hover:bg-primary/85")} disabled={bekliyor || !hazir}
          title={!b.dogrulandi ? "Kişi e-postasındaki bağlantıya basmadan onaylanamaz" : !rol ? "Önce rol seç" : undefined}
          onClick={() => calistir(() => hesapOnayla({ auth: b.auth_id, kisi: kisi ? +kisi : null, ad: ad.trim(), rol, yetki, islem }))}>Onayla</button>
      </td>
    </tr>
  );
}

export function BekleyenListe({ L, baslik, bos, aciklama, hesapsiz, vurgu }: { L: Satir[]; baslik: string; bos: string; aciklama?: string; hesapsiz: Hesapsiz[]; vurgu?: boolean }) {
  if (!L.length && !vurgu) return null;
  return (
    <section aria-label={baslik} className={cn(KART, "mb-4 overflow-hidden", vurgu && L.length && "border-l-4 border-warn")}>
      <header className="flex flex-wrap items-center gap-2 px-4 pt-3.5 pb-2">
        <h2 className="text-lg font-semibold">{baslik}</h2>
        {L.length ? <span className={cn(CIP, "bg-warn-soft text-warn")}>{L.length}</span> : null}
        {aciklama ? <p className="basis-full t-yan">{aciklama}</p> : null}
      </header>
      {L.length ? (
        <div className="overflow-x-auto"><table className="liste w-full min-w-[1080px] text-sm">
          <thead><tr className="border-b border-border t-kucuk"><th className="px-3 pb-2 text-left font-normal">{L[0].kaynak === "istek" ? "Ad Soyad" : "Kişi"}</th><th className="px-3 pb-2 text-left font-normal">E-posta</th><th className="px-3 pb-2 text-left font-normal">{L[0].kaynak === "istek" ? "Ne için istiyor" : "1.0"}</th><th className="px-3 pb-2 text-left font-normal">{L[0].kaynak === "istek" ? "İstedi" : "Açıldı"}</th><th className="px-3 pb-2 text-left font-normal">Rol</th><th className="px-3 pb-2 text-left font-normal">Ek yetki</th><th><span className="sr-only">İşlem</span></th></tr></thead>
          <tbody>{L.map((b) => <BekleyenSatir key={b.auth_id} b={b} hesapsiz={hesapsiz} />)}</tbody>
        </table></div>
      ) : <p className="px-4 pb-4 t-yan">{bos}</p>}
    </section>
  );
}

function KullaniciSatir({ k, ben }: { k: Kullanici; ben: boolean }) {
  const { bekliyor, calistir } = useIslem();
  const kaydet = (d: Partial<{ rol: string; yetki: string[]; aktif: boolean }>) =>
    calistir(() => kullaniciGuncelle({ kisi: k.id, rol: d.rol ?? k.rol, yetki: d.yetki ?? k.yetki, aktif: d.aktif ?? k.aktif }));
  return (
    <tr className={cn("border-b border-border align-middle last:border-b-0", !k.aktif && "text-muted-foreground")}>
      <td className="px-3 py-2.5 font-medium">{k.ad}{ben ? <span className="ml-1.5 t-kucuk">(sen)</span> : null}</td>
      <td className="px-3 py-2.5 text-muted-foreground">{k.eposta ?? <span className="t-kucuk">Hesabı yok · giriş yapmaz</span>}</td>
      <td className="px-3 py-2.5">{ben ? <span className={cn(CIP, "bg-navy-soft text-navy")}>{ROL_AD[k.rol] ?? k.rol}</span> : (
        <select aria-label={`${k.ad}: rol`} className={cn(SECIM, "w-40")} value={k.rol} disabled={bekliyor} onChange={(e) => kaydet({ rol: e.target.value })}>
          {ROLLER.map(([v, a]) => <option key={v} value={v}>{a}</option>)}
        </select>)}</td>
      <td className="px-3 py-2.5">{ben ? <span className="text-muted-foreground">—</span> : <YetkiKutulari deger={k.yetki} degis={(y) => kaydet({ yetki: y })} kapali={bekliyor} ad={k.ad} />}</td>
      <td className={cn("px-3 py-2.5 whitespace-nowrap", k.auth_id && !k.son_giris ? "text-warn" : "text-muted-foreground")}>{k.auth_id ? (ben ? "Şimdi" : ne_zaman(k.son_giris)) : "—"}</td>
      <td className="px-3 py-2.5">{k.aktif ? <span className={cn(CIP, "bg-done-soft text-done")}>Aktif</span> : <span className={cn(CIP, "bg-tile text-muted-foreground")}>Pasif</span>}</td>
      <td className="px-3 py-2.5 text-right whitespace-nowrap">
        {ben ? <span className="t-kucuk">Kendi rolünü değiştiremezsin</span> : <span className="inline-flex items-center justify-end gap-1.5 align-middle">
          {k.aktif ? <form action={rolleBak.bind(null, k.rol)} className="flex"><button type="submit" className={cn(DUGME, CERCEVE)}><Eye className="size-4" aria-hidden />Bu rolle bak</button></form> : null}
          <button type="button" className={cn(DUGME, k.aktif ? "bg-card text-late ring-1 ring-late/30 ring-inset hover:bg-late-soft" : CERCEVE)} disabled={bekliyor}
            onClick={() => { if (!k.aktif || confirm(`${k.ad} pasife alınsın mı? 2.0'a giremez, geçmiş kayıtları kalır.`)) kaydet({ aktif: !k.aktif }); }}>{k.aktif ? "Pasife al" : "Aktif et"}</button>
        </span>}
      </td>
    </tr>
  );
}

export function KullaniciListe({ L, benId, durum, q }: { L: Kullanici[]; benId: number; durum: "aktif" | "pasif" | "hepsi" | "hesapsiz"; q: string }) {
  const [ara, setAra] = useState(q);
  const say = { aktif: L.filter((k) => k.aktif && k.auth_id).length, hesapsiz: L.filter((k) => k.aktif && !k.auth_id).length, pasif: L.filter((k) => !k.aktif).length, hepsi: L.length };
  const goster = useMemo(() => {
    const n = ara.toLocaleLowerCase("tr").trim();
    return L.filter((k) => (durum === "hepsi" ? true : durum === "pasif" ? !k.aktif : durum === "hesapsiz" ? k.aktif && !k.auth_id : k.aktif && !!k.auth_id))
      .filter((k) => !n || [k.ad, k.eposta ?? "", ROL_AD[k.rol] ?? ""].some((x) => x.toLocaleLowerCase("tr").includes(n)));
  }, [L, durum, ara]);
  const SEKME: [typeof durum, string][] = [["aktif", "Giriş yapabilen"], ["hesapsiz", "Hesabı olmayan"], ["pasif", "Pasif"], ["hepsi", "Hepsi"]];
  return (
    <section aria-label="Kullanıcılar" className={cn(KART, "overflow-hidden")}>
      <header className="flex flex-wrap items-center justify-between gap-2 p-3">
        <nav aria-label="Durum" className="anahtar">{SEKME.map(([v, a]) => <Link key={v} href={v === "aktif" ? "/ayarlar" : `/ayarlar?d=${v}`} aria-current={durum === v ? "true" : undefined} className="anahtar-oge">{a}<span className="sayi text-xs">{say[v]}</span></Link>)}</nav>
        <label className="relative max-md:w-full"><span className="sr-only">Ad, e-posta ya da rol ara</span>
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ad, e-posta ya da rol ara" className={cn(SECIM, "w-full pl-8 md:w-72")} /></label>
      </header>
      <div className="overflow-x-auto"><table className="liste w-full min-w-[1000px] text-sm">
        <thead><tr className="border-b border-border t-kucuk"><th className="px-3 pb-2 text-left font-normal">Ad Soyad</th><th className="px-3 pb-2 text-left font-normal">E-posta</th><th className="px-3 pb-2 text-left font-normal">Rol</th><th className="px-3 pb-2 text-left font-normal">Ek yetki</th><th className="px-3 pb-2 text-left font-normal">Son giriş</th><th className="px-3 pb-2 text-left font-normal">Durum</th><th><span className="sr-only">İşlem</span></th></tr></thead>
        <tbody>{goster.map((k) => <KullaniciSatir key={k.id} k={k} ben={k.id === benId} />)}</tbody>
      </table></div>
      {!goster.length ? <p className="px-5 py-10 text-center t-yan">Bu süzgeçte kimse yok.</p> : null}
      {durum === "hesapsiz" && goster.length ? <p className="px-4 pb-3 t-kucuk">Bu kişiler işlerde, ekiplerde ve listelerde görünür ama giriş yapmaz. Giriş yapması gerekene Hesap İste linkini gönder; isteği gelince bu kişiye bağlarsın.</p> : null}
    </section>
  );
}

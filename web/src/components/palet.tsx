"use client";
// Komut paleti (Ctrl K): tek kutudan sipariş, istasyon, ekran ve rapor. Yazılan cümle bir rapora uyuyorsa
// ("bu ay ankara geciken") rapor süzülmüş açılır. Sipariş dizini palet ilk açıldığında bir kez okunur.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChartLine, CornerDownLeft, FileText, LayoutGrid, Package, Plus, QrCode, Search, type LucideIcon } from "lucide-react";
import { paletVeri, type PaletVeri } from "@/lib/palet";
import { sade, sozOku } from "@/lib/rapor-soz";
import { cn } from "@/lib/utils";

export type PaletEkran = { ad: string; href: string };
type Satir = { k: string; grup: string; ad: string; alt?: string; href: string; ikon: LucideIcon; sip?: boolean };
export const paletAc = () => window.dispatchEvent(new Event("palet-ac"));

export function Palet({ ekranlar }: { ekranlar: PaletEkran[] }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [q, setQ] = useState("");
  const [veri, setVeri] = useState<PaletVeri | null>(null);
  const [sec, setSec] = useState(0);
  const kutu = useRef<HTMLInputElement>(null), once = useRef<Element | null>(null);

  useEffect(() => {
    const ac = () => { once.current = document.activeElement; setQ(""); setSec(0); setAcik(true); };
    const tus = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLocaleLowerCase("tr") === "k") { e.preventDefault(); ac(); } };
    window.addEventListener("keydown", tus); window.addEventListener("palet-ac", ac);
    return () => { window.removeEventListener("keydown", tus); window.removeEventListener("palet-ac", ac); };
  }, []);
  useEffect(() => {
    if (!acik) return;
    kutu.current?.focus();
    // Her açılışta dizin tazelenir; eskisi o sırada ekranda kalır.
    let iptal = false;
    paletVeri().then((v) => { if (!iptal && v) setVeri(v); }).catch(() => {});
    return () => { iptal = true; };
  }, [acik]);

  const L = useMemo<Satir[]>(() => {
    const a = sade(q), out: Satir[] = [];
    const sabit: Satir[] = [
      { k: "yeni", grup: "İşlemler", ad: "Yeni Kayıt", alt: "Yeni sipariş aç", href: "/yeni", ikon: Plus },
      { k: "oku", grup: "İşlemler", ad: "QR Oku", alt: "Parça etiketini kamerayla okut", href: "/oku", ikon: QrCode },
      ...ekranlar.map((e): Satir => ({ k: "e" + e.href, grup: "Ekranlar", ad: e.ad, href: e.href, ikon: LayoutGrid })),
    ];
    if (!a) return sabit.slice(0, 9);
    const soz = veri ? sozOku(q, veri.iller, veri.kategoriler, veri.bugun) : null;
    const rapor: Satir | null = soz ? { k: "rapor", grup: "Rapor", ad: soz.etiket, alt: "Raporu bu süzgeçlerle aç", href: soz.yol, ikon: ChartLine } : null;
    if (rapor && soz!.guclu) out.push(rapor);
    if (veri && a.length >= 2) {
      const b = a.replace(/ /g, "");
      const no = veri.siparis.filter((s) => sade(s.no).replace(/ /g, "").includes(b));
      const diger = veri.siparis.filter((s) => !no.includes(s) && sade(`${s.ad} ${s.il}`).includes(a));
      for (const s of [...no, ...diger].slice(0, 6)) out.push({ k: "s" + s.id, grup: "Siparişler", ad: s.ad, alt: `${s.no} · ${[s.il && s.il.toLocaleLowerCase("tr").replace(/(^|[\s/,-])\S/g, (c) => c.toLocaleUpperCase("tr")), s.asama].filter(Boolean).join(" · ")}`, href: veri.uretimci ? `/uretim/is/${s.id}` : `/siparis/${s.id}`, ikon: FileText, sip: true });
    }
    if (rapor && !soz!.guclu) out.push(rapor);
    out.push(...sabit.filter((s) => sade(`${s.ad} ${s.alt ?? ""}`).includes(a)).slice(0, 5));
    // Ürün kartları ekranlardan sonra gelir: önce kodu yazılanla başlayanlar, sonra adında geçenler (en az 3 harf).
    if (veri && a.length >= 3) {
      const b = a.replace(/ /g, "");
      const kod = veri.urun.filter((u) => sade(u.kod).replace(/ /g, "").startsWith(b));
      const ad = veri.urun.filter((u) => !kod.includes(u) && sade(u.ad).includes(a));
      for (const u of [...kod, ...ad].slice(0, 4)) out.push({ k: "u" + u.id, grup: "Ürün Kartları", ad: u.ad.toLocaleLowerCase("tr").replace(/(^|[\s/,(-])\S/g, (c) => c.toLocaleUpperCase("tr")), alt: [u.kod, u.katalog].filter(Boolean).join(" · "), href: `/urun/${u.id}`, ikon: Package });
    }
    out.push({ k: "ara", grup: "Arama", ad: `"${q.trim()}" için bütün kayıtlarda ara`, href: `/ara?q=${encodeURIComponent(q.trim())}`, ikon: Search });
    return out;
  }, [q, veri, ekranlar]);

  const kapat = () => { setAcik(false); if (once.current instanceof HTMLElement) once.current.focus(); };
  // Esc, odak kutudan çıkmış olsa da kapatır.
  useEffect(() => {
    if (!acik) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); setAcik(false); if (once.current instanceof HTMLElement) once.current.focus(); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [acik]);
  const git = (s: Satir | undefined) => { if (!s) return; setAcik(false); router.push(s.href); };
  if (!acik) return null;
  const secili = Math.min(sec, L.length - 1);
  // Gövdeye taşınır: üst bardaki backdrop-blur, içindeki "fixed" katmanı başlık kutusuna hapsediyordu
  // (boş alana tıklayınca kapanmıyor, odak dışarı kaçınca Esc çalışmıyordu).
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-[rgb(31_42_68/0.28)] px-3 pt-[12dvh] backdrop-blur-[2px] print:hidden" onMouseDown={(e) => { if (e.target === e.currentTarget) kapat(); }}>
      <div role="dialog" aria-modal="true" aria-label="Komut paleti" className="w-full max-w-[600px] overflow-hidden rounded-2xl bg-card shadow-kabarik"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setSec((secili + 1) % L.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setSec((secili - 1 + L.length) % L.length); }
          else if (e.key === "Enter") { e.preventDefault(); git(L[secili]); }
          else if (e.key === "Tab") e.preventDefault(); // odak kutuda kalır; liste ok tuşlarıyla gezilir
        }}>
        <div className="flex items-center gap-3 border-b border-(--satir-cizgi) px-4">
          <Search className="size-[18px] shrink-0 text-navy" aria-hidden />
          <input ref={kutu} value={q} onChange={(e) => { setQ(e.target.value); setSec(0); }} role="combobox" aria-expanded="true" aria-controls="palet-liste" aria-activedescendant={L[secili] ? `palet-${secili}` : undefined} aria-label="Sipariş, istasyon, ekran ya da rapor ara"
            placeholder="Sipariş, istasyon, ürün kodu, ekran ya da “bu ay ankara geciken”" autoComplete="off" spellCheck={false} className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground" />
          <kbd className="sayi rounded-md bg-yuz px-1.5 py-0.5 text-xs text-muted-foreground shadow-gomuk max-sm:hidden">Esc</kbd>
        </div>
        <ul id="palet-liste" role="listbox" aria-label="Sonuçlar" className="max-h-[52dvh] overflow-y-auto p-1.5">
          {L.map((s, i) => (
            <li key={s.k} id={`palet-${i}`} role="option" aria-selected={i === secili} onMouseMove={() => setSec(i)} onClick={() => git(s)}
              className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5", i === secili && "bg-navy-soft")}>
              <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-md bg-yuz text-navy", i === secili && "bg-navy text-white")}><s.ikon className="size-4" /></span>
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block truncate text-sm font-medium">{s.ad}</b>
                {s.alt ? <span className="block truncate t-kucuk">{s.sip ? <><span className="sayi font-semibold text-primary">{s.alt.split(" · ")[0]}</span>{s.alt.slice(s.alt.indexOf(" · "))}</> : s.alt}</span> : null}
              </span>
              <span className="t-kucuk max-sm:hidden">{s.grup}</span>
              {i === secili ? <CornerDownLeft className="size-3.5 shrink-0 text-navy" aria-hidden /> : <span className="w-3.5" />}
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-4 border-t border-(--satir-cizgi) px-4 py-2 t-kucuk max-sm:hidden"><span><kbd className="sayi">↑ ↓</kbd> gez</span><span><kbd className="sayi">Enter</kbd> aç</span><span><kbd className="sayi">Ctrl K</kbd> her ekrandan açar</span>{!veri ? <span className="ml-auto">Siparişler okunuyor…</span> : <span className="sayi ml-auto">{veri.siparis.length} sipariş</span>}</p>
      </div>
    </div>,
    document.body,
  );
}

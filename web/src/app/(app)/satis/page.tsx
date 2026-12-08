import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { sunucuSb } from "@/lib/supabase/server";

export const metadata = { title: "Satış · AtOlye 2.0" };

const ASAMA: Record<string, string> = {
  survey: "Survey", onay: "Müşteri Onayı", uretim: "Üretimde", sevk: "Sevkte",
  montaj: "Montajda", kargo: "Kargoda", hakedis: "Hakedişte", tamam: "Tamamlandı", iptal: "İptal",
};
const baslik = (s: string | null) =>
  (s ?? "").toLocaleLowerCase("tr").replace(/(^|\s)\S/g, (c) => c.toLocaleUpperCase("tr"));
const tarih = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) : null;

type Satir = {
  siparis_id: number; no: string; bayi: string | null; il: string | null;
  kategori: string | null; asama: string; termin: string | null;
};
type Arama = Promise<{ kayit?: string; uyari?: string }>;

// Sunucuda hazırlanır: veri, kullanıcının kendi oturumuyla (RLS altında) okunur.
async function Liste({ sp }: { sp: Arama }) {
  const { kayit, uyari } = await sp;
  const sb = await sunucuSb();
  const { data, error } = await sb
    .from("satis_liste")
    .select("siparis_id,no,bayi,il,kategori,asama,termin")
    .not("asama", "in", "(tamam,iptal)")
    .order("termin", { ascending: true, nullsFirst: false })
    .limit(50);
  const L = (data ?? []) as Satir[];
  return (
    <>
      {kayit ? (
        <p role="status" className="mt-4 rounded-xl border border-done/30 bg-done-soft px-4 py-3 text-sm text-done">
          <b className="font-semibold">{kayit}</b> taslak olarak kaydedildi.{uyari ? ` Not: ${uyari}.` : ""}
        </p>
      ) : null}
      <p className="mt-1 mb-6 text-sm text-muted-foreground">
        {error ? "Liste okunamadı." : `${L.length} aktif sipariş · termine göre sıralı`}
      </p>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-tile text-left text-xs text-muted-foreground">
            <tr>
              {["Sipariş", "İstasyon", "Fiyat Listesi", "Aşama", "Termin"].map((h) => (
                <th key={h} scope="col" className="px-5 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {L.map((x) => (
              <tr key={x.siparis_id} className="border-t">
                <td className="px-5 py-3 font-medium text-primary">{x.no}</td>
                <td className="px-5 py-3">
                  {baslik(x.bayi)}
                  {x.il ? <span className="text-muted-foreground"> · {baslik(x.il)}</span> : null}
                </td>
                <td className="px-5 py-3 text-muted-foreground">{x.kategori}</td>
                <td className="px-5 py-3"><Badge variant="secondary">{ASAMA[x.asama] ?? x.asama}</Badge></td>
                <td className="px-5 py-3">
                  {tarih(x.termin) ?? <span className="text-muted-foreground">girilmedi</span>}
                </td>
              </tr>
            ))}
            {!L.length && !error ? (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-muted-foreground">Aktif sipariş yok</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Satis({ searchParams }: { searchParams: Arama }) {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Satış</h1>
        <Link href="/yeni" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85">
          <Plus className="size-4" aria-hidden /> Yeni Kayıt
        </Link>
      </div>
      <Suspense fallback={<div aria-busy="true" className="mt-12 h-64 animate-pulse rounded-2xl border bg-card" />}>
        <Liste sp={searchParams} />
      </Suspense>
    </>
  );
}

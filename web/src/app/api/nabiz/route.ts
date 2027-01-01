// Canlı güncelleme için nabız: veritabanındaki son işlemin numarası. Ekran bunu aralıkla sorar, değiştiyse kendini yeniler.
// Oturum çerezi tarayıcı betiğine kapalı kaldığı için tarayıcı Supabase'e doğrudan bağlanmaz; soru sunucudan geçer.
import { oturumKimligi } from "@/lib/supabase/config";
import { sunucuSb } from "@/lib/supabase/server";

export async function GET() {
  const sb = await sunucuSb();
  if (!(await oturumKimligi(sb))) return Response.json({ n: null }, { status: 401, headers: { "cache-control": "no-store" } });
  const { data } = await sb.from("olay").select("id").order("id", { ascending: false }).limit(1);
  return Response.json({ n: (data?.[0] as { id: number } | undefined)?.id ?? 0 }, { headers: { "cache-control": "no-store" } });
}

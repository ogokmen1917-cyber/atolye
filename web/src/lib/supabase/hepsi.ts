import type { sunucuSb } from "./server";

type Sb = Awaited<ReturnType<typeof sunucuSb>>;
/** Supabase tek istekte en çok 1000 satır döndürür; hepsini sayfa sayfa okur. */
export async function hepsi<T>(
  sorgu: (sb: Sb) => { range: (a: number, b: number) => PromiseLike<{ data: unknown[] | null }> },
  sb: Sb,
): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < 20; i++) {
    const { data } = await sorgu(sb).range(i * 1000, i * 1000 + 999);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

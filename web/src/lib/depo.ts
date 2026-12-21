// Depo kritik stok durumu: kullanılabilir (depoda − ayrılan), açık stok işinden gelecek adet ve en az adede göre.
export type Durum = { ad: string; renk: string; zemin: string; sira: number };
export const D = {
  kritik: { ad: "Kritik", renk: "var(--late)", zemin: "var(--late-soft)", sira: 0 },
  yetisiyor: { ad: "Üretimle yetişiyor", renk: "var(--warn)", zemin: "var(--warn-soft)", sira: 1 },
  azaliyor: { ad: "Azalıyor", renk: "var(--warn)", zemin: "var(--warn-soft)", sira: 2 },
  yeterli: { ad: "Yeterli", renk: "var(--done)", zemin: "var(--done-soft)", sira: 3 },
  yok: { ad: "Takipte değil", renk: "var(--muted-foreground)", zemin: "var(--cubuk)", sira: 4 },
} satisfies Record<string, Durum>;
export function durumu(kul: number, uretimde: number, enAz: number | null): Durum {
  if (enAz == null) return D.yok;
  if (kul < enAz) return kul + uretimde >= enAz ? D.yetisiyor : D.kritik;
  return kul < enAz * 1.3 ? D.azaliyor : D.yeterli;
}

// Net ↔ brüt ücret hesabı. Türkiye bordro kuralları, yıla göre parametreli.
// Kümülatif gelir vergisi matrahı yüzünden aynı netin brütü aydan aya değişir;
// bu yüzden hesap hep Ocak'tan başlayıp ay ay yürür.

export type BordroYil = {
  asgariBrut: number;
  sgkTavan: number;
  sgkIsci: number;
  issizlikIsci: number;
  isverenPay: number; // SGK + işsizlik işveren payı, teşviksiz
  damga: number;
  // ücret gelirleri tarifesi: [dilimin üst sınırı, oran]
  dilim: [number, number][];
};

// Kaynak 2026: 332 seri no.lu Gelir Vergisi Genel Tebliği ve 2026 asgari ücret kararı.
// Kaynak 2027: 337 seri no.lu Gelir Vergisi Genel Tebliği (RG 31.12.2026/33477) ve asgari ücret kararı (RG 25.12.2026/33471).
export const BORDRO: Record<number, BordroYil> = {
  2026: {
    asgariBrut: 33030,
    sgkTavan: 297270,
    sgkIsci: 0.14,
    issizlikIsci: 0.01,
    isverenPay: 0.2375,
    damga: 0.00759,
    dilim: [
      [190000, 0.15],
      [400000, 0.2],
      [1500000, 0.27],
      [5300000, 0.35],
      [Infinity, 0.4],
    ],
  },
  2027: {
    asgariBrut: 42966,
    sgkTavan: 386694,
    sgkIsci: 0.14,
    issizlikIsci: 0.01,
    isverenPay: 0.2375,
    damga: 0.00759,
    dilim: [
      [240000, 0.15],
      [500000, 0.2],
      [1900000, 0.27],
      [6700000, 0.35],
      [Infinity, 0.4],
    ],
  },
};

export type BordroAy = {
  ay: number; // 1..12
  brut: number;
  sgk: number;
  issizlik: number;
  gelirVergisi: number;
  damgaVergisi: number;
  net: number;
  isverenMaliyet: number;
  oran: number; // o ay girilen en yüksek gelir vergisi dilimi
};

const yuv = (x: number) => Math.round(x * 100) / 100;

export function bordroYili(yil: number): BordroYil | null {
  return BORDRO[yil] ?? null;
}

function vergi(p: BordroYil, matrah: number): number {
  let v = 0;
  let alt = 0;
  for (const [ust, oran] of p.dilim) {
    if (matrah <= alt) break;
    v += (Math.min(matrah, ust) - alt) * oran;
    alt = ust;
  }
  return v;
}

function oranBul(p: BordroYil, matrah: number): number {
  for (const [ust, oran] of p.dilim) if (matrah <= ust) return oran;
  return p.dilim[p.dilim.length - 1][1];
}

// Bir ayın kesintileri. kumMatrah: o aydan önceki aylarda birikmiş gelir vergisi matrahı.
function ayHesap(p: BordroYil, brut: number, ay: number, kumMatrah: number) {
  const pek = Math.min(brut, p.sgkTavan);
  const sgk = pek * p.sgkIsci;
  const issizlik = pek * p.issizlikIsci;
  const matrah = brut - sgk - issizlik;
  const asgariMatrah = p.asgariBrut * (1 - p.sgkIsci - p.issizlikIsci);
  const istisna = vergi(p, asgariMatrah * ay) - vergi(p, asgariMatrah * (ay - 1));
  const gelirVergisi = Math.max(0, vergi(p, kumMatrah + matrah) - vergi(p, kumMatrah) - istisna);
  const damgaVergisi = Math.max(0, (brut - p.asgariBrut) * p.damga);
  const net = brut - sgk - issizlik - gelirVergisi - damgaVergisi;
  return { sgk, issizlik, matrah, gelirVergisi, damgaVergisi, net };
}

function satir(p: BordroYil, brut: number, ay: number, kumMatrah: number): BordroAy & { matrah: number } {
  const h = ayHesap(p, brut, ay, kumMatrah);
  return {
    ay,
    brut: yuv(brut),
    sgk: yuv(h.sgk),
    issizlik: yuv(h.issizlik),
    gelirVergisi: yuv(h.gelirVergisi),
    damgaVergisi: yuv(h.damgaVergisi),
    net: yuv(h.net),
    isverenMaliyet: yuv(brut + Math.min(brut, p.sgkTavan) * p.isverenPay),
    oran: oranBul(p, kumMatrah + h.matrah),
    matrah: h.matrah,
  };
}

/** Brüt sabitken 12 ayın neti. */
export function bruttenNete(yil: number, brut: number): BordroAy[] | null {
  const p = bordroYili(yil);
  if (!p || !(brut > 0)) return null;
  const sonuc: BordroAy[] = [];
  let kum = 0;
  for (let ay = 1; ay <= 12; ay++) {
    const { matrah, ...s } = satir(p, brut, ay, kum);
    kum += matrah;
    sonuc.push(s);
  }
  return sonuc;
}

/** Net sabitken (net anlaşmalı ücret) 12 ayın brütü. Brüt, vergi dilimi yükseldikçe artar. */
export function nettenBrute(yil: number, net: number): BordroAy[] | null {
  const p = bordroYili(yil);
  if (!p || !(net > 0)) return null;
  const sonuc: BordroAy[] = [];
  let kum = 0;
  for (let ay = 1; ay <= 12; ay++) {
    // net, brüte göre kesin artan olduğu için ikiye bölerek aranır
    let alt = net;
    let ust = net * 3 + 1000;
    for (let i = 0; i < 60; i++) {
      const orta = (alt + ust) / 2;
      if (ayHesap(p, orta, ay, kum).net < net) alt = orta;
      else ust = orta;
    }
    const { matrah, ...s } = satir(p, ust, ay, kum);
    kum += matrah;
    sonuc.push({ ...s, net: yuv(net) });
  }
  return sonuc;
}

export type BordroOzet = { brut: number; net: number; kesinti: number; isverenMaliyet: number };

export function bordroToplam(aylar: BordroAy[]): BordroOzet {
  const t = (f: (a: BordroAy) => number) => yuv(aylar.reduce((s, a) => s + f(a), 0));
  return {
    brut: t((a) => a.brut),
    net: t((a) => a.net),
    kesinti: t((a) => a.brut - a.net),
    isverenMaliyet: t((a) => a.isverenMaliyet),
  };
}

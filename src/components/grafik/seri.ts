/** Shared chart layer: palette, grouping and share calculation. */

export const GRAFIK_YUKSEKLIK = 240;
export const Y_EKSEN_GENISLIK = 52;

export const KOSE_YARICAP = 4;

export const SERI_RENKLERI = [
  "var(--seri-blue)",
  "var(--seri-orange)",
  "var(--seri-green)",
  "var(--seri-purple)",
  "var(--seri-cyan)",
  "var(--seri-yellow)",
] as const;

export const seriRengi = (i: number): string =>
  // biome-ignore lint/style/noNonNullAssertion: the modulo index is always in range
  SERI_RENKLERI[i % SERI_RENKLERI.length]!;

export interface Dilim {
  ad: string;
  deger: number;
}

export interface HesaplananDilim extends Dilim {
  renk: string;
  oran: number;
}

export const VARSAYILAN_EN_FAZLA = 5;

export function dilimleriHesapla(
  dilimler: readonly Dilim[],
  enFazla: number = VARSAYILAN_EN_FAZLA,
): { dilimler: HesaplananDilim[]; toplam: number } {
  const gecerli = dilimler.filter((d) => d.deger > 0);
  const toplam = gecerli.reduce((t, d) => t + d.deger, 0);
  if (toplam === 0) return { dilimler: [], toplam: 0 };

  const sirali = [...gecerli].sort((a, b) => b.deger - a.deger);
  const bas = sirali.slice(0, enFazla);
  const kuyruk = sirali.slice(enFazla);

  const gorunen: Dilim[] =
    kuyruk.length > 0
      ? [...bas, { ad: "Diğer", deger: kuyruk.reduce((t, d) => t + d.deger, 0) }]
      : bas;

  return {
    toplam,
    dilimler: gorunen.map((d, i) => ({
      ...d,
      renk: seriRengi(i),
      oran: d.deger / toplam,
    })),
  };
}

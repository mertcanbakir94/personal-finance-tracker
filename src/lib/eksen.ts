/** Round tick values for chart axes. */

export const TICK_SAYISI = 5;

/** Rounds a raw step up to 1, 2, 2.5, 5 or 10 times a power of ten. */
export function guzelAdim(ham: number): number {
  if (!Number.isFinite(ham) || ham <= 0) return 1;
  const us = Math.floor(Math.log10(ham));
  const taban = 10 ** us;
  const oran = ham / taban;
  const carpan = oran <= 1 ? 1 : oran <= 2 ? 2 : oran <= 2.5 ? 2.5 : oran <= 5 ? 5 : 10;
  return carpan * taban;
}

export interface EksenAlani {
  alt: number;
  ust: number;
  adim: number;
  tickler: number[];
}

const AILE = [1, 2, 2.5, 5, 10] as const;

function ticklariUret(alt: number, ust: number, adim: number): number[] {
  const ilk = Math.ceil(alt / adim - Number.EPSILON);
  const son = Math.floor(ust / adim + Number.EPSILON);
  const tickler: number[] = [];
  for (let i = ilk; i <= son; i++) tickler.push(i * adim);
  return tickler;
}

/** Fits a data range to an axis with round ticks. */
export function eksenAlani(
  enAz: number,
  enCok: number,
  payOrani: number,
  istenenTick: number = TICK_SAYISI,
): EksenAlani {
  const hamAralik = enCok - enAz;
  const aralik = hamAralik > 0 ? hamAralik : Math.abs(enCok) || 1;
  const pay = aralik * payOrani;

  const alt = enAz - pay;
  const ust = enCok + pay;

  const bolen = Math.max(1, istenenTick - 1);
  const kaba = guzelAdim((ust - alt) / bolen);
  const taban = 10 ** Math.floor(Math.log10(kaba));

  let adim = kaba;
  let enIyiFark = Number.POSITIVE_INFINITY;
  for (const kuvvet of [taban / 10, taban, taban * 10]) {
    for (const carpan of AILE) {
      const aday = carpan * kuvvet;
      if (!Number.isFinite(aday) || aday <= 0) continue;
      const sayi = ticklariUret(alt, ust, aday).length;
      if (sayi < 2) continue;
      const fark = Math.abs(sayi - istenenTick);
      if (fark < enIyiFark || (fark === enIyiFark && aday > adim)) {
        enIyiFark = fark;
        adim = aday;
      }
    }
  }

  return { alt, ust, adim, tickler: ticklariUret(alt, ust, adim) };
}

/**
 * Spring motion and momentum projection. Unlike a fixed-duration curve, a spring can be
 * interrupted and keeps the finger's velocity.
 */

export const YAY_SHEET = { sonum: 0.8, tepki: 0.3 } as const;

/** For surfaces that appear on their own: no overshoot. */
export const YAY_SAKIN = { sonum: 1, tepki: 0.4 } as const;

/** Projects where a scroll would stop, based on its velocity. */
export function izdusum(hiz: number, yavaslama = 0.998): number {
  return ((hiz / 1000) * yavaslama) / (1 - yavaslama);
}

interface YayAyari {
  sonum: number;
  tepki: number;
  hiz?: number;
}

const KONUM_ESIGI = 0.5;
const HIZ_ESIGI = 10;

/** Longest step between two frames in seconds, for tabs returning from the background. */
const EN_UZUN_ADIM = 1 / 30;

/** Starts a spring on one axis and returns a cancel function. */
export function yayla(
  baslangic: number,
  hedef: number,
  uygula: (deger: number) => void,
  ayar: YayAyari,
  bitti?: () => void,
): () => void {
  const omega = (2 * Math.PI) / ayar.tepki;

  let x = baslangic - hedef;
  let v = ayar.hiz ?? 0;
  let onceki = 0;
  let kare = 0;
  let iptal = false;

  const adim = (zaman: number) => {
    if (iptal) return;
    if (onceki === 0) {
      onceki = zaman;
      kare = requestAnimationFrame(adim);
      return;
    }
    const dt = Math.min((zaman - onceki) / 1000, EN_UZUN_ADIM);
    onceki = zaman;

    const ivme = -omega * omega * x - 2 * ayar.sonum * omega * v;
    v += ivme * dt;
    x += v * dt;

    if (Math.abs(x) < KONUM_ESIGI && Math.abs(v) < HIZ_ESIGI) {
      uygula(hedef);
      bitti?.();
      return;
    }

    uygula(hedef + x);
    kare = requestAnimationFrame(adim);
  };

  kare = requestAnimationFrame(adim);

  return () => {
    iptal = true;
    if (kare !== 0) cancelAnimationFrame(kare);
  };
}

/** Rubber-band resistance beyond the limit. */
export function lastik(tasma: number, olcu: number, sabit = 0.55): number {
  return (tasma * olcu * sabit) / (olcu + sabit * Math.abs(tasma));
}

export function hareketKisitli(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

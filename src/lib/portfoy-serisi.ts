/** Portfolio series: period definitions and the synthetic curve for the sample data. */

import { toplamYatirimDegeri, toplamYatirimFarki } from "./portfoy-veri";
import {
  ayFmt,
  type Capa,
  capaliDeger,
  gunAyFmt,
  gunPenceresi,
  type PeriyotVerisi,
  periyot,
  sapma,
} from "./zaman-serisi";

/** The segments select a time window, not a granularity. */
export type PortfoyPeriyot = "gunluk" | "haftalik" | "aylik" | "yillik";

/** Window lengths in days. */
export const PENCERE: Record<PortfoyPeriyot, number> = {
  gunluk: 2,
  haftalik: 7,
  aylik: 30,
  yillik: 365,
};

export const PORTFOY_PERIYOTLARI = [
  { deger: "gunluk" as const, etiket: "Günlük" },
  { deger: "haftalik" as const, etiket: "Haftalık" },
  { deger: "aylik" as const, etiket: "Aylık" },
  { deger: "yillik" as const, etiket: "Yıllık" },
];

/** X axis label: day and month below 120 days, month name above. */
/** The format depends on the number of days drawn, not on the name of the period. */
export const AY_ADI_ESIGI = 120;

export const etiketBicimi = (gunSayisi: number) =>
  gunSayisi > AY_ADI_ESIGI ? (d: Date) => ayFmt.format(d) : (d: Date) => gunAyFmt.format(d);

export const etiketle = (p: PortfoyPeriyot) => etiketBicimi(PENCERE[p]);

export const ACIKLAMA: Record<PortfoyPeriyot, string> = {
  gunluk: "Son 24 saat",
  haftalik: "Son 7 gün",
  aylik: "Son 30 gün",
  yillik: "Son 12 ay",
};

/** Volatility of the synthetic curve. */
const PORTFOY_DALGA = 0.004;

/** Anchor values of the total investment value. */
function portfoyCapalari(): Capa[] {
  const bugun = Number(toplamYatirimDegeri);
  const otuzGunOnce = Number(toplamYatirimDegeri - toplamYatirimFarki);
  const liste: Capa[] = [
    { gun: 0, deger: bugun },
    { gun: 30, deger: otuzGunOnce },
  ];

  const aylikOran = 1.38 ** (1 / 12);
  let deger = otuzGunOnce;

  for (let ay = 2; ay <= 14; ay++) {
    deger = (deger / aylikOran) * (1 + sapma(ay * 6151) * 0.014);
    liste.push({ gun: ay * 30, deger });
  }

  return liste;
}

const PORTFOY_CAPALARI = portfoyCapalari();

const portfoyDegeri = (gun: number): number => capaliDeger(PORTFOY_CAPALARI, gun, PORTFOY_DALGA);

const portfoyPeriyodu = (p: PortfoyPeriyot): PeriyotVerisi =>
  periyot(gunPenceresi(PENCERE[p], portfoyDegeri, etiketle(p)), ACIKLAMA[p]);

export const portfoyPeriyotlari: Record<PortfoyPeriyot, PeriyotVerisi> = {
  gunluk: portfoyPeriyodu("gunluk"),
  haftalik: portfoyPeriyodu("haftalik"),
  aylik: portfoyPeriyodu("aylik"),
  yillik: portfoyPeriyodu("yillik"),
};

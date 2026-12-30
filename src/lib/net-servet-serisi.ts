import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import { netServet, netServetFarki } from "./ornek-veri";
import {
  ayFmt,
  type Capa,
  capaliDeger,
  gunAyFmt,
  gunPenceresi,
  haftaGunuFmt,
  type PeriyotVerisi,
  periyot,
  saatFmt,
  sapma,
  tarihSaat,
} from "./zaman-serisi";

/** Net worth series for the sample data, with four windows. */

export type { PeriyotVerisi };

const GUNLUK_SAAT = 24;
const HAFTALIK_GUN = 7;
const AYLIK_GUN = 30;
const YILLIK_GUN = 365;

const GUNLUK_DALGA = 0.0035;
const SAATLIK_DALGA = 0.0012;

export type Periyot = "gunluk" | "haftalik" | "aylik" | "yillik";

export const PERIYOTLAR = [
  { deger: "gunluk" as const, etiket: "Günlük" },
  { deger: "haftalik" as const, etiket: "Haftalık" },
  { deger: "aylik" as const, etiket: "Aylık" },
  { deger: "yillik" as const, etiket: "Yıllık" },
];

/** Monthly anchor values. */
function capalar(): Capa[] {
  const liste: Capa[] = [
    { gun: 0, deger: Number(netServet) },
    { gun: AYLIK_GUN, deger: Number(netServet - netServetFarki) },
  ];

  const aylikOran = 1.43 ** (1 / 12);
  let deger = Number(netServet - netServetFarki);

  for (let ay = 2; ay <= 14; ay++) {
    deger = (deger / aylikOran) * (1 + sapma(ay * 7919) * 0.012);
    liste.push({ gun: ay * AYLIK_GUN, deger });
  }

  return liste;
}

const CAPALAR = capalar();

const gunlukDeger = (gun: number): number => capaliDeger(CAPALAR, gun, GUNLUK_DALGA);

/** Value of one hour in the last 24 hours. */
function saatlikDeger(saat: number): number {
  const t = saat / GUNLUK_SAAT;
  const taban = gunlukDeger(1) + (gunlukDeger(0) - gunlukDeger(1)) * (1 - t);
  return taban * (1 + sapma(saat * 104_729) * SAATLIK_DALGA * Math.sin(Math.PI * t));
}

function gunlukNoktalar(): AlanNoktasi[] {
  return Array.from({ length: GUNLUK_SAAT + 1 }, (_, i) => {
    const saat = GUNLUK_SAAT - i;
    return { etiket: saatFmt.format(tarihSaat(saat)), deger: Math.round(saatlikDeger(saat)) };
  });
}

export const netServetPeriyotlari: Record<Periyot, PeriyotVerisi> = {
  gunluk: periyot(gunlukNoktalar(), `Son ${GUNLUK_SAAT} saat`),
  haftalik: periyot(
    gunPenceresi(HAFTALIK_GUN, gunlukDeger, (d) => haftaGunuFmt.format(d)),
    `Son ${HAFTALIK_GUN} gün`,
  ),
  aylik: periyot(
    gunPenceresi(AYLIK_GUN, gunlukDeger, (d) => gunAyFmt.format(d)),
    `Son ${AYLIK_GUN} gün`,
  ),
  yillik: periyot(
    gunPenceresi(YILLIK_GUN, gunlukDeger, (d) => ayFmt.format(d)),
    `Son ${YILLIK_GUN} gün`,
  ),
};

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { BirimFiyat, Kurus } from "@/lib/para";
import { ACIKLAMA, etiketBicimi, PENCERE, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
import { type PeriyotVerisi, periyot } from "@/lib/zaman-serisi";

/** Portfolio value series derived from `yatirim_islemleri` and `fiyatlar`. */

export interface DegerNoktasi {
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  kurus: Kurus;
  /** Net contribution so far in kuruş: paid for buys minus received from sales and dividends. */
  katki?: Kurus;
}

export interface FiyatNoktasi {
  tarih: string;
  fiyat: BirimFiyat;
}

/** ISO date to local midnight; `new Date("2026-08-12")` would be midnight in UTC. */
const yerelGun = (iso: string) => new Date(`${iso}T00:00:00`);

const GUN_MS = 86_400_000;

/** How far back in days a previous point may be when a window has only one point. */
const ONCEKI_NOKTA_GUN = 5;

const gunArasi = (a: string, b: string) =>
  Math.round((yerelGun(b).getTime() - yerelGun(a).getTime()) / GUN_MS);

interface Pencere<T> {
  noktalar: readonly T[];
  bicimle: (d: Date) => string;
  aciklama: string;
}

/**
 * Window, label format and description of a period. Counted back from the last point, not from
 * today.
 */
function pencereAl<T extends { tarih: string }>(
  noktalar: readonly T[],
  p: PortfoyPeriyot,
): Pencere<T> {
  const son = noktalar.at(-1);
  if (son === undefined) return { noktalar: [], bicimle: etiketBicimi(0), aciklama: ACIKLAMA[p] };

  const esik = new Date(yerelGun(son.tarih).getTime() - (PENCERE[p] - 1) * GUN_MS);
  const ilkIcerde = Math.max(
    0,
    noktalar.findIndex((n) => yerelGun(n.tarih) >= esik),
  );
  const onceki = noktalar[ilkIcerde - 1];
  const oncekiEklenir =
    noktalar.length - ilkIcerde < 2 &&
    onceki !== undefined &&
    gunArasi(onceki.tarih, son.tarih) <= ONCEKI_NOKTA_GUN;
  const pencere = noktalar.slice(oncekiEklenir ? ilkIcerde - 1 : ilkIcerde);

  const ilk = pencere[0] ?? son;
  const gunSayisi = gunArasi(ilk.tarih, son.tarih) + 1;

  const dolu = p === "gunluk" || yerelGun(noktalar[0]?.tarih ?? son.tarih) <= esik;

  return {
    noktalar: pencere,
    bicimle: etiketBicimi(gunSayisi),
    aciklama: dolu ? ACIKLAMA[p] : `${gunSayisi} günlük geçmiş`,
  };
}

/**
 * Converts daily values to chart data for the four windows. Contributions are excluded from the
 * change.
 */
export function degerPeriyotlari(
  noktalar: readonly DegerNoktasi[],
): Record<PortfoyPeriyot, PeriyotVerisi> {
  const olustur = (p: PortfoyPeriyot): PeriyotVerisi => {
    const pencere = pencereAl(noktalar, p);
    const seri: AlanNoktasi[] = pencere.noktalar.map((n) => ({
      etiket: pencere.bicimle(yerelGun(n.tarih)),
      deger: Number(n.kurus),
    }));
    const temel = periyot(seri, pencere.aciklama);

    const ilk = pencere.noktalar[0];
    const son = pencere.noktalar.at(-1);
    if (ilk?.katki === undefined || son?.katki === undefined) return temel;

    const katkiFarki = son.katki - ilk.katki;
    const fark = son.kurus - ilk.kurus - katkiFarki;
    const taban = ilk.kurus + (katkiFarki > 0n ? katkiFarki : 0n);
    return { ...temel, fark, farkOrani: taban > 0n ? Number(fark) / Number(taban) : undefined };
  };

  return {
    gunluk: olustur("gunluk"),
    haftalik: olustur("haftalik"),
    aylik: olustur("aylik"),
    yillik: olustur("yillik"),
  };
}

const fiyatKurusu = (f: BirimFiyat): number => Number(f) / 10_000;

/** Converts closing prices to chart data for the four windows. */
export function fiyatPeriyotlari(
  noktalar: readonly FiyatNoktasi[],
): Record<PortfoyPeriyot, PeriyotVerisi> | null {
  if (noktalar.length < 2) return null;

  const olustur = (p: PortfoyPeriyot): PeriyotVerisi => {
    const pencere = pencereAl(noktalar, p);
    return periyot(
      pencere.noktalar.map((n) => ({
        etiket: pencere.bicimle(yerelGun(n.tarih)),
        deger: fiyatKurusu(n.fiyat),
      })),
      pencere.aciklama,
    );
  };

  return {
    gunluk: olustur("gunluk"),
    haftalik: olustur("haftalik"),
    aylik: olustur("aylik"),
    yillik: olustur("yillik"),
  };
}

const SPARK_NOKTA = 13;

/** Sparkline of the last year, calculated on the server. */
export function fiyatSparkline(noktalar: readonly FiyatNoktasi[]): number[] {
  const seri = pencereAl(noktalar, "yillik").noktalar;
  if (seri.length < 2) return [];

  const tl = (n: FiyatNoktasi | undefined) => (n === undefined ? 0 : Number(n.fiyat) / 1_000_000);
  const adim = Math.max(1, Math.floor((seri.length - 1) / (SPARK_NOKTA - 1)));
  const sonuc: number[] = [];
  for (let i = 0; i < seri.length - 1; i += adim) sonuc.push(tl(seri[i]));

  sonuc.push(tl(seri.at(-1)));
  return sonuc;
}

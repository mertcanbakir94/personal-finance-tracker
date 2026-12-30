/** Calendar rules as pure functions. */

export const IZGARA_HAFTA = 6;

export const HAFTA_GUNU_SAYISI = 7;

export interface TarihParcasi {
  yil: number;
  /** 1-12 */
  ay: number;
  gun: number;
}

export interface AyYil {
  yil: number;
  /** 1-12 */
  ay: number;
}

const ISO_DESEN = /^(\d{4})-(\d{2})-(\d{2})$/;

const ikiHane = (n: number): string => `${n}`.padStart(2, "0");

/** `"2026-04-01"` → `{ yil: 2026, ay: 4, gun: 1 }`, or `null` for invalid dates. */
export function isoAyristir(iso: string): TarihParcasi | null {
  const eslesme = ISO_DESEN.exec(iso);
  if (!eslesme) return null;

  const [, yilStr = "", ayStr = "", gunStr = ""] = eslesme;
  const yil = Number(yilStr);
  const ay = Number(ayStr);
  const gun = Number(gunStr);

  if (ay < 1 || ay > 12) return null;
  if (gun < 1 || gun > ayGunSayisi(yil, ay)) return null;
  return { yil, ay, gun };
}

/** `(2026, 4, 1)` → `"2026-04-01"` */
export function isoYap(yil: number, ay: number, gun: number): string {
  return `${yil}-${ikiHane(ay)}-${ikiHane(gun)}`;
}

/** Number of days in a month. */
export function ayGunSayisi(yil: number, ay: number): number {
  return new Date(yil, ay, 0).getDate();
}

/** Weekday of the first day of the month, with Monday = 0. */
function ilkGunOfseti(yil: number, ay: number): number {
  return (new Date(yil, ay - 1, 1).getDay() + 6) % 7;
}

/** Month grid with 7 cells per week; cells outside the month are `null`. */
export function ayIzgarasi(yil: number, ay: number): readonly (readonly (number | null)[])[] {
  const ofset = ilkGunOfseti(yil, ay);
  const gunSayisi = ayGunSayisi(yil, ay);
  const haftaSayisi = Math.ceil((ofset + gunSayisi) / HAFTA_GUNU_SAYISI);

  return Array.from({ length: haftaSayisi }, (_, hafta) =>
    Array.from({ length: HAFTA_GUNU_SAYISI }, (__, sutun) => {
      const gun = hafta * HAFTA_GUNU_SAYISI + sutun - ofset + 1;
      return gun >= 1 && gun <= gunSayisi ? gun : null;
    }),
  );
}

/** Adds months and handles the change of year. */
export function ayEkle({ yil, ay }: AyYil, fark: number): AyYil {
  const d = new Date(yil, ay - 1 + fark, 1);
  return { yil: d.getFullYear(), ay: d.getMonth() + 1 };
}

/** Adds days to an ISO date, for keyboard navigation. */
export function gunEkle(iso: string, fark: number): string {
  const p = isoAyristir(iso);
  if (!p) return iso;
  const d = new Date(p.yil, p.ay - 1, p.gun + fark);
  return isoYap(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

const ayYilFmt = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" });
const gunKisaFmt = new Intl.DateTimeFormat("tr-TR", { weekday: "short" });
const gunTamFmt = new Intl.DateTimeFormat("tr-TR", { weekday: "long" });
const gunEtiketFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "full" });

export function ayYilEtiketi(yil: number, ay: number): string {
  return ayYilFmt.format(new Date(yil, ay - 1, 1));
}

/** Weekday labels, starting on Monday. */
export const HAFTA_GUNLERI: readonly { kisa: string; tam: string }[] = Array.from(
  { length: HAFTA_GUNU_SAYISI },
  (_, i) => {
    const d = new Date(2024, 0, 1 + i);
    return {
      kisa: gunKisaFmt.format(d).toLocaleUpperCase("tr-TR"),
      tam: gunTamFmt.format(d),
    };
  },
);

/** `"2026-04-01"` → `"1 Nisan 2026 Çarşamba"`, the accessible name of a day button. */
export function gunTamEtiketi(iso: string): string {
  const p = isoAyristir(iso);
  if (!p) return iso;
  return gunEtiketFmt.format(new Date(p.yil, p.ay - 1, p.gun));
}

/** BIST closing prices from the İş Yatırım `HisseTekil` endpoint, one request per symbol. */

import { geciciMi, hataMetni, istekAt, uyu } from "./ag";
import { gizli } from "./rapor";

/** Delay between requests in ms. */
const ISTEKLER_ARASI_MS = 300;

/** Delay between retry rounds for symbols that failed with a transient error. */
const TUR_BEKLEMELERI_MS = [30_000, 90_000] as const;

const TEMEL_URL =
  "https://www.isyatirim.com.tr/_layouts/15/Isyatirim.Website/Common/Data.aspx/HisseTekil";

/** Smallest ratio change treated as a corporate action. */
const ORAN_ESIGI = 0.001;

/**
 * Prefix for error messages. The symbol is hidden on GitHub Actions because it reveals a
 * holding.
 */
const kaynakEtiketi = (sembol: string): string => gizli(`İş Yatırım ${sembol}`, "İş Yatırım");

export type HisseGunu = {
  sembol: string;
  /** ISO `YYYY-MM-DD`: the date given by the source, not the system date. */
  price_date: string;
  /** Raw closing price (`HG_KAPANIS`). */
  kapanis: number;
  /**
   * `HG_KAPANIS / HGDG_KAPANIS`. Not stored; a day-to-day break in this ratio reveals a
   * corporate action.
   */
  oran: number | null;
};

export type KurumsalAksiyonBayragi = {
  sembol: string;
  price_date: string;
  /** 0.5 means the quantity doubled (1:1 bonus issue); around 0.96 means a dividend. */
  imaEdilenCarpan: number;
};

type HamGun = {
  HGDG_HS_KODU?: unknown;
  HGDG_TARIH?: unknown;
  HG_KAPANIS?: unknown;
  HGDG_KAPANIS?: unknown;
};

/** `03-08-2026` → `2026-08-03` */
function tarihiIsoyaCevir(gunAyYil: string): string {
  const parcalar = gunAyYil.split("-");
  if (parcalar.length !== 3) throw new Error(`İş Yatırım tarihi çözümlenemedi: ${gunAyYil}`);
  const [gg, aa, yyyy] = parcalar;
  return `${yyyy}-${aa}-${gg}`;
}

/** `2026-08-03` → `03-08-2026` */
export function isoyuIsyatirimBicimine(iso: string): string {
  const [yyyy, aa, gg] = iso.split("-");
  return `${gg}-${aa}-${yyyy}`;
}

function pozitifSayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger <= 0) return null;
  return deger;
}

/** Daily raw closing prices of one symbol in the given ISO date range. */
export async function isyatirimGunluk(
  sembol: string,
  baslangic: string,
  bitis: string,
): Promise<HisseGunu[]> {
  const url =
    `${TEMEL_URL}?hisse=${encodeURIComponent(sembol)}` +
    `&startdate=${isoyuIsyatirimBicimine(baslangic)}` +
    `&enddate=${isoyuIsyatirimBicimine(bitis)}`;

  // Single attempt; retries happen in the rounds of `isyatirimCoklu`.
  const govde = await istekAt(
    kaynakEtiketi(sembol),
    url,
    { headers: { "User-Agent": "finance.mertcanbakir.com" } },
    async (res) => (await res.json()) as { value?: unknown },
    { deneme: 1, zamanAsimiMs: 20_000 },
  );
  const satirlar = Array.isArray(govde.value) ? (govde.value as HamGun[]) : [];

  /* An empty list is an error: the source returns HTTP 200 for unknown symbols. */
  if (satirlar.length === 0) {
    throw new Error(
      `${kaynakEtiketi(sembol)}: veri yok (HTTP 200, boş dizi). Sembol yanlış ya da işlem görmüyor olabilir.`,
    );
  }

  const gunler: HisseGunu[] = [];
  for (const satir of satirlar) {
    const ham = pozitifSayiVeyaNull(satir.HG_KAPANIS);
    if (typeof satir.HGDG_TARIH !== "string" || ham === null) continue;

    const duzeltilmis = pozitifSayiVeyaNull(satir.HGDG_KAPANIS);
    gunler.push({
      sembol,
      price_date: tarihiIsoyaCevir(satir.HGDG_TARIH),
      kapanis: ham,
      oran: duzeltilmis === null ? null : ham / duzeltilmis,
    });
  }

  if (gunler.length === 0) throw new Error(`${kaynakEtiketi(sembol)}: hiçbir satır çözümlenemedi`);
  return gunler.sort((a, b) => a.price_date.localeCompare(b.price_date));
}

/**
 * Days on which the raw/adjusted ratio breaks, meaning a corporate action. The type of the event
 * is left to the user.
 */
export function kurumsalAksiyonBayraklari(gunler: readonly HisseGunu[]): KurumsalAksiyonBayragi[] {
  const bayraklar: KurumsalAksiyonBayragi[] = [];
  for (let i = 1; i < gunler.length; i++) {
    const onceki = gunler[i - 1];
    const simdiki = gunler[i];
    if (onceki?.oran == null || simdiki?.oran == null || onceki.oran === 0) continue;

    const carpan = simdiki.oran / onceki.oran;
    if (Math.abs(carpan - 1) > ORAN_ESIGI) {
      bayraklar.push({
        sembol: simdiki.sembol,
        price_date: simdiki.price_date,
        imaEdilenCarpan: carpan,
      });
    }
  }
  return bayraklar;
}

/**
 * Fetches symbols one by one. A failure does not stop the others; transient failures are retried
 * at the end of the round.
 */
export async function isyatirimCoklu(
  semboller: readonly string[],
  baslangic: string,
  bitis: string,
): Promise<{ gunler: HisseGunu[]; hatalar: string[] }> {
  const gunler: HisseGunu[] = [];
  const hatalar: string[] = [];
  let bekleyenler: readonly string[] = semboller;

  for (let tur = 0; bekleyenler.length > 0; tur++) {
    const sonTur = tur >= TUR_BEKLEMELERI_MS.length;
    const tekrar: string[] = [];
    for (const sembol of bekleyenler) {
      try {
        gunler.push(...(await isyatirimGunluk(sembol, baslangic, bitis)));
      } catch (e) {
        if (!sonTur && geciciMi(e)) {
          tekrar.push(sembol);
          console.log(`↻ ${hataMetni(e, kaynakEtiketi(sembol))}`);
        } else {
          hatalar.push(hataMetni(e, kaynakEtiketi(sembol)));
        }
      }
      await uyu(ISTEKLER_ARASI_MS);
    }

    bekleyenler = tekrar;
    if (bekleyenler.length > 0) {
      const bekleme = TUR_BEKLEMELERI_MS[tur] ?? 0;
      console.log(`↻ İş Yatırım: ${bekleyenler.length} sembol ${bekleme / 1000} sn sonra tekrar`);
      await uyu(bekleme);
    }
  }

  return { gunler, hatalar };
}

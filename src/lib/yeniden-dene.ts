/** Limited retries for transient read errors. */

const EN_COK_DENEME = 3;

/** Delays between attempts in ms. */
const BEKLEME_MS = [120, 400] as const;

const SON_BEKLEME = 400;

/**
 * Postgres codes treated as transient: connection errors, serialisation conflicts and connection
 * limits.
 */
const GECICI_KODLAR = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "40001",
  "40P01",
  "53300",
  "57P01",
  "57P03",
]);

/** Messages treated as transient, for errors without a code. */
const GECICI_METINLER = [
  "issued at future",
  "issued in the future",
  "fetch failed",
  "socket",
  "econnreset",
  "etimedout",
  "econnrefused",
  "network",
  "timeout",
] as const;

export interface SorguHatasi {
  message: string;
  code?: string;
}

export function geciciMi(hata: SorguHatasi | null | undefined): boolean {
  if (!hata) return false;
  if (hata.code && GECICI_KODLAR.has(hata.code)) return true;
  const mesaj = hata.message.toLowerCase();
  return GECICI_METINLER.some((parca) => mesaj.includes(parca));
}

const bekle = (ms: number) => new Promise((coz) => setTimeout(coz, ms));

/**
 * Runs a read query and retries on transient errors. Takes a function, because a promise runs
 * only once.
 */
export async function okumayiYenidenDene<T extends { error: SorguHatasi | null }>(
  calistir: () => PromiseLike<T>,
  ad: string,
): Promise<T> {
  let sonuc = await calistir();

  for (let deneme = 1; deneme < EN_COK_DENEME; deneme++) {
    if (!geciciMi(sonuc.error)) return sonuc;

    console.error(
      `[yeniden-dene] ${ad}: geçici hata, ${deneme}. tekrar — ${sonuc.error?.message ?? ""}`,
    );
    await bekle(BEKLEME_MS[deneme - 1] ?? SON_BEKLEME);
    sonuc = await calistir();
  }

  return sonuc;
}

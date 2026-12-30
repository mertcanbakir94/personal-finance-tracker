/**
 * In-memory sliding-window rate limit for sign-in attempts. Needed because sign-in requests
 * reach Supabase from the server's IP address.
 */

/** Window of 60 s, matching the message shown to the user. */
const PENCERE_MS = 60_000;
const EN_FAZLA_DENEME = 5;
const SUPURME_ESIGI = 10_000;

const denemeler = new Map<string, number[]>();

/** Records an attempt. When it returns `true`, the caller must not continue with authentication. */
export function hizSiniriAsildi(anahtar: string): boolean {
  const simdi = Date.now();
  const taze = (denemeler.get(anahtar) ?? []).filter((t) => simdi - t < PENCERE_MS);

  if (taze.length >= EN_FAZLA_DENEME) {
    denemeler.set(anahtar, taze);
    return true;
  }

  denemeler.set(anahtar, [...taze, simdi]);

  if (denemeler.size > SUPURME_ESIGI) {
    for (const [k, zamanlar] of denemeler) {
      if (zamanlar.every((t) => simdi - t >= PENCERE_MS)) denemeler.delete(k);
    }
  }

  return false;
}

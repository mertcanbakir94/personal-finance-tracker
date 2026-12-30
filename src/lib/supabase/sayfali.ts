import { okumayiYenidenDene, type SorguHatasi } from "@/lib/yeniden-dene";

/**
 * Row limit of PostgREST. Results beyond it are cut without an error, so long reads must be
 * paged.
 */
export const SAYFA_BOYU = 1000;

/** Reads all pages of a query. Takes a function, because a Supabase builder can run only once. */
export async function tumSatirlariOku<S>(
  sayfa: (bas: number, son: number) => PromiseLike<{ data: S[] | null; error: SorguHatasi | null }>,
  ad: string,
): Promise<{ data: S[]; error: SorguHatasi | null }> {
  const satirlar: S[] = [];

  for (let bas = 0; ; bas += SAYFA_BOYU) {
    const { data, error } = await okumayiYenidenDene(() => sayfa(bas, bas + SAYFA_BOYU - 1), ad);
    if (error) return { data: satirlar, error };

    const gelen = data ?? [];
    satirlar.push(...gelen);
    if (gelen.length < SAYFA_BOYU) return { data: satirlar, error: null };
  }
}

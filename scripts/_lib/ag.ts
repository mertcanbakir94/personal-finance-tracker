/** HTTP requests to external sources, with a timeout and retries on transient errors. */

/** Statuses that mean "try again later". */
const GECICI_HTTP = new Set([408, 425, 429, 500, 502, 503, 504]);

/** Node network error codes: the connection failed or was dropped. */
const GECICI_KODLAR = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
  "ECONNRESET",
  "ECONNREFUSED",
  "ETIMEDOUT",
  "EPIPE",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
]);

export type YenidenDeneme = {
  /** Total attempts, including the first request. */
  deneme: number;
  /** First delay in ms, tripled on every retry. */
  beklemeMs: number;
  /** Upper limit for a single attempt in ms, including reading the body. */
  zamanAsimiMs: number;
};

const VARSAYILAN: YenidenDeneme = { deneme: 3, beklemeMs: 5_000, zamanAsimiMs: 30_000 };

/** Non-2xx response. `durum` lets callers treat a 404 as "no data". */
export class HttpHatasi extends Error {
  readonly durum: number;

  constructor(durum: number, mesaj: string) {
    super(mesaj);
    this.durum = durum;
  }
}

export function uyu(ms: number): Promise<void> {
  return new Promise((c) => setTimeout(c, ms));
}

/** First `code` in the error chain; `fetch failed` keeps the real reason in `cause`. */
function hataKodu(e: unknown): string | null {
  let simdiki: unknown = e;
  for (
    let derinlik = 0;
    derinlik < 4 && typeof simdiki === "object" && simdiki !== null;
    derinlik++
  ) {
    const kod = (simdiki as { code?: unknown }).code;
    if (typeof kod === "string") return kod;
    simdiki = (simdiki as { cause?: unknown }).cause;
  }
  return null;
}

/** Whether retrying can help. */
export function geciciMi(e: unknown): boolean {
  if (e instanceof HttpHatasi) return GECICI_HTTP.has(e.durum);
  /* A truncated body makes `res.json()` throw a SyntaxError on a 200 response. */
  if (e instanceof SyntaxError) return true;
  // `AbortSignal.timeout` throws a DOMException named "TimeoutError".
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return true;
  const kod = hataKodu(e);
  return kod !== null && GECICI_KODLAR.has(kod);
}

/** Readable error text for the logs, including the underlying error code. */
export function hataMetni(e: unknown, etiket?: string): string {
  // Supabase errors are plain objects with a `message`, not `Error` instances.
  const ham =
    typeof e === "object" && e !== null && typeof (e as { message?: unknown }).message === "string"
      ? (e as { message: string }).message
      : String(e);
  const kod = hataKodu(e);
  const mesaj = kod === null || ham.includes(kod) ? ham : `${ham} (${kod})`;
  return etiket === undefined || mesaj.startsWith(`${etiket}:`) ? mesaj : `${etiket}: ${mesaj}`;
}

/**
 * Runs one request with retries. `oku` parses the body inside the attempt, so a connection lost
 * mid-body is retried too.
 */
export async function istekAt<T>(
  etiket: string,
  url: string,
  init: RequestInit,
  oku: (res: Response) => Promise<T>,
  ayar: Partial<YenidenDeneme> = {},
): Promise<T> {
  const { deneme, beklemeMs, zamanAsimiMs } = { ...VARSAYILAN, ...ayar };

  for (let sira = 1; ; sira++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(zamanAsimiMs) });
      if (!res.ok) throw new HttpHatasi(res.status, `${etiket}: HTTP ${res.status}`);
      return await oku(res);
    } catch (e) {
      if (sira >= deneme || !geciciMi(e)) throw e;
      const bekleme = beklemeMs * 3 ** (sira - 1);
      console.log(
        `↻ ${hataMetni(e, etiket)} — ${bekleme / 1000} sn sonra tekrar (${sira + 1}/${deneme})`,
      );
      await uyu(bekleme);
    }
  }
}

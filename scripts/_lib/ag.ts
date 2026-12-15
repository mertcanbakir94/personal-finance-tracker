/**
 * Dış kaynaklara HTTP isteği — zaman aşımı + geçici hatada yeniden deneme.
 *
 * 🔴 NEDEN VAR: sağlayıcılar tek `fetch` atıyordu, ilk ağ hıçkırığında pes
 *    ediyordu. GitHub Actions loglarında ölçülen iki desen:
 *      · TEFAS: ilk istek geçiyor, sonrakiler `UND_ERR_CONNECT_TIMEOUT`
 *        (katalog her Pazar 16 Ağu – 27 Eyl 2026 arası bu yüzden düştü).
 *      · İş Yatırım: 4 Eyl 2026'da iki sembol art arda `fetch failed`, job
 *        "hiçbir sembol çekilemedi" diye kırmızı bitti. Yarım dakika sonra
 *        denense geçecekti.
 *
 * Yalnızca GEÇİCİ olan tekrarlanır: bağlantı kurulamadı/koptu, zaman aşımı,
 * 429, 5xx ve yarım gelen JSON. 404 tekrar sormakla düzelmez — hemen fırlatır.
 */

/** Sunucunun "şimdi olmaz, sonra sor" dediği durumlar. */
const GECICI_HTTP = new Set([408, 425, 429, 500, 502, 503, 504]);

/** undici / Node ağ katmanı kodları — bağlantı kurulamadı ya da yolda koptu. */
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
  /** Toplam deneme — ilk istek dahil */
  deneme: number;
  /** İlk bekleme, ms. Her denemede üçe katlanır */
  beklemeMs: number;
  /** Tek denemenin üst sınırı (bağlantı + gövde okuma), ms */
  zamanAsimiMs: number;
};

const VARSAYILAN: YenidenDeneme = { deneme: 3, beklemeMs: 5_000, zamanAsimiMs: 30_000 };

/** HTTP 2xx dışı yanıt. `durum` 404'ü "veri yok"tan ayırmak için dışarı açık. */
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

/** Hata zincirindeki ilk `code` — `fetch failed` asıl sebebi `cause`'ta taşır. */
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

/** Tekrar sormanın işe yarayacağı hata mı? */
export function geciciMi(e: unknown): boolean {
  if (e instanceof HttpHatasi) return GECICI_HTTP.has(e.durum);
  /*
   * Yarım gövde: `res.json()` 200 yanıtta kesik JSON'a çarpınca SyntaxError.
   * Truncgil'de ölçüldü (16 Ara 2026, ~%7 istek) — kaynak dosyayı yeniden
   * yazarken okunuyor. Saniyeler sonra tam gövde geliyor; tekrar sormaya değer.
   */
  if (e instanceof SyntaxError) return true;
  // `AbortSignal.timeout` → DOMException "TimeoutError"
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return true;
  const kod = hataKodu(e);
  return kod !== null && GECICI_KODLAR.has(kod);
}

/**
 * Logda okunur hata metni. Çıplak `fetch failed` hiçbir şey söylemiyordu;
 * altındaki kod (`UND_ERR_CONNECT_TIMEOUT` vb.) sebebi ele veriyor.
 *
 * @param etiket Başa eklenir — mesaj zaten onunla başlıyorsa tekrarlanmaz
 *   (`HttpHatasi` etiketi kendisi taşıyor).
 */
export function hataMetni(e: unknown, etiket?: string): string {
  // Supabase hataları `Error` değil, `message` taşıyan düz nesne
  const ham =
    typeof e === "object" && e !== null && typeof (e as { message?: unknown }).message === "string"
      ? (e as { message: string }).message
      : String(e);
  const kod = hataKodu(e);
  const mesaj = kod === null || ham.includes(kod) ? ham : `${ham} (${kod})`;
  return etiket === undefined || mesaj.startsWith(`${etiket}:`) ? mesaj : `${etiket}: ${mesaj}`;
}

/**
 * Tek istek, gerekirse birkaç deneme.
 *
 * `oku` gövdeyi çözümler ve denemenin İÇİNDE çalışır: bağlantı gövdenin
 * ortasında koparsa (`terminated` / `UND_ERR_SOCKET`) o da tekrarlanır.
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

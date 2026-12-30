/** BIST symbol list and opening prices from the TradingView scanner. */

import { istekAt } from "./ag";

const URL_TARAYICI = "https://scanner.tradingview.com/turkey/scan";

/** Upper limit for the number of listed stocks. */
const UST_SINIR = 2000;

export type BistKalemi = {
  sembol: string;
  /** Full company name, also used by the search box. */
  ad: string;
  /** Opening price; `null` when the source has none. */
  acilis: number | null;
  /** Last or closing price; `null` when the source has none. */
  kapanis: number | null;
};

type HamSatir = { d?: unknown };

function govde(): string {
  return JSON.stringify({
    filter: [{ left: "type", operation: "equal", right: "stock" }],
    columns: ["name", "description", "open", "close", "currency"],
    range: [0, UST_SINIR],
    markets: ["turkey"],
  });
}

/** Zero and non-numeric values become null: a zero price means "no data". */
function pozitifSayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger <= 0) return null;
  return deger;
}

/** All stocks traded on BIST. Only quotes in TRY are accepted, because prices are stored as TRY. */
export async function tradingviewBist(): Promise<BistKalemi[]> {
  const yanit = await istekAt(
    "TradingView",
    URL_TARAYICI,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      },
      body: govde(),
    },
    async (res) => (await res.json()) as { data?: unknown },
  );
  const satirlar = Array.isArray(yanit.data) ? (yanit.data as HamSatir[]) : [];

  /* An empty list is an error; otherwise the whole catalogue would be deactivated. */
  if (satirlar.length === 0) throw new Error("TradingView: boş sonuç (beklenen ~619 hisse)");

  const kalemler: BistKalemi[] = [];
  for (const satir of satirlar) {
    if (!Array.isArray(satir.d)) continue;
    const [sembol, ad, acilis, kapanis, paraBirimi] = satir.d as unknown[];
    if (typeof sembol !== "string" || sembol === "") continue;
    if (paraBirimi !== "TRY") continue;

    kalemler.push({
      sembol,
      ad: typeof ad === "string" && ad !== "" ? ad : sembol,
      acilis: pozitifSayiVeyaNull(acilis),
      kapanis: pozitifSayiVeyaNull(kapanis),
    });
  }

  if (kalemler.length === 0) throw new Error("TradingView: hiçbir satır çözümlenemedi");
  return kalemler;
}

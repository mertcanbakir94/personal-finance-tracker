import "server-only";

import type { PiyasaKalemi, PiyasaSonucu } from "./tipler";

/** Adapter for the live market data, so the provider can be replaced in one place. */

const DENEME_ZAMAN_ASIMI_MS = 3000;

/** Total time budget for all attempts, since the page waits for this data. */
const TOPLAM_BUTCE_MS = 2500;

const BEKLEMELER_MS = [300, 900] as const;

/** Lifetime of the in-memory cache. */
const ONBELLEK_MS = 60_000;

const TRUNCGIL_URL = "https://finans.truncgil.com/v4/today.json";

/** Older endpoint of the same provider, used as a fallback. */
const TRUNCGIL_YEDEK_URL = "https://finans.truncgil.com/v3/today.json";

const YEDEK_ANAHTAR: Readonly<Record<string, string>> = {
  USD: "USD",
  EUR: "EUR",
  GBP: "GBP",
  GRA: "gram-altin",
};

const ONS_GRAM = 31.1035;

const KAYNAK = "Serbest piyasa · Truncgil";

/** Zero and non-numeric values become `null`; the source returns 0 for missing prices. */
function sayiVeyaNull(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger) || deger === 0) return null;
  return deger;
}

function oran(deger: unknown): number | null {
  if (typeof deger !== "number" || !Number.isFinite(deger)) return null;
  return deger / 100;
}

function gecerliZaman(metin: string | null): string | null {
  if (metin === null) return null;
  return Number.isNaN(new Date(metin).getTime()) ? null : metin;
}

interface TruncgilKalem {
  Buying?: unknown;
  Selling?: unknown;
  Change?: unknown;
}

function fiyat(kalem: TruncgilKalem | null): number | null {
  return sayiVeyaNull(kalem?.Selling) ?? sayiVeyaNull(kalem?.Buying);
}

/** Truncgil market board. `Update_Date` has no time zone and is read as UTC+3. */
interface Pano {
  kalem: (kod: string) => TruncgilKalem | null;
  zaman: string | null;
  yedek: boolean;
}

type KalemOkuyucu = (kayit: Record<string, unknown>) => (kod: string) => TruncgilKalem | null;

const v4Okuyucu: KalemOkuyucu = (kayit) => (kod) => {
  const k = kayit[kod];
  return k !== null && typeof k === "object" ? (k as TruncgilKalem) : null;
};

/** Turkish number text → number: "6.104,17" → 6104.17. */
function trSayi(deger: unknown): number | undefined {
  if (typeof deger === "number") return deger;
  if (typeof deger !== "string") return undefined;
  const temiz = deger.replace("%", "").replaceAll(".", "").replace(",", ".").trim();
  if (temiz === "") return undefined;
  const sayi = Number(temiz);
  return Number.isFinite(sayi) ? sayi : undefined;
}

const v3Okuyucu: KalemOkuyucu = (kayit) => (kod) => {
  const anahtar = YEDEK_ANAHTAR[kod];
  const k = anahtar === undefined ? null : kayit[anahtar];
  if (k === null || typeof k !== "object") return null;
  const ham = k as Record<string, unknown>;
  return { Buying: trSayi(ham.Buying), Selling: trSayi(ham.Selling), Change: trSayi(ham.Change) };
};

/** HTTP 4xx, including 429. Retrying does not help. */
class KaynakReddi extends Error {}

class BozukYanit extends Error {}

const bekle = (ms: number) => new Promise<void>((coz) => setTimeout(coz, ms));

/**
 * Single attempt. The body is read as text so that a corrupt response can be classified and
 * retried.
 */
async function truncgilIstek(url: string, okuyucu: KalemOkuyucu): Promise<Pano> {
  const yanit = await fetch(url, {
    signal: AbortSignal.timeout(DENEME_ZAMAN_ASIMI_MS),
    headers: { accept: "application/json" },
    cache: "no-store",
  });
  if (yanit.status >= 400 && yanit.status < 500) {
    throw new KaynakReddi(`HTTP ${yanit.status}`);
  }
  if (!yanit.ok) throw new Error(`HTTP ${yanit.status}`);

  const metin = await yanit.text();
  let ham: unknown;
  try {
    ham = JSON.parse(metin);
  } catch {
    throw new BozukYanit(`yarım JSON (${metin.length} bayt)`);
  }
  if (ham === null || typeof ham !== "object") throw new BozukYanit("gövde nesne değil");

  const kayit = ham as Record<string, unknown>;
  const kalem = okuyucu(kayit);
  if (fiyat(kalem("USD")) === null) throw new BozukYanit("USD kalemi yok");

  const hamZaman = typeof kayit.Update_Date === "string" ? kayit.Update_Date : null;
  return {
    kalem,
    zaman: gecerliZaman(hamZaman === null ? null : `${hamZaman.replace(" ", "T")}+03:00`),
    yedek: okuyucu === v3Okuyucu,
  };
}

function hataOzeti(hata: unknown): string {
  const parcalar: string[] = [];
  let simdiki: unknown = hata;
  for (let d = 0; d < 3 && simdiki instanceof Error; d++) {
    const kod = (simdiki as Error & { code?: unknown }).code;
    parcalar.push(typeof kod === "string" ? `${simdiki.message} [${kod}]` : simdiki.message);
    simdiki = simdiki.cause;
  }
  return parcalar.join(" ← ") || String(hata);
}

/**
 * The source is sometimes temporarily corrupt, so failed attempts are repeated within the
 * budget.
 */
async function truncgil(): Promise<Pano> {
  const bitis = Date.now() + TOPLAM_BUTCE_MS;
  let sonHata: unknown;

  for (let deneme = 0; deneme <= BEKLEMELER_MS.length; deneme++) {
    if (deneme > 0) {
      const ara = BEKLEMELER_MS[deneme - 1] ?? 0;
      if (Date.now() + ara + DENEME_ZAMAN_ASIMI_MS / 2 > bitis) break;
      await bekle(ara);
    }
    try {
      return await truncgilIstek(TRUNCGIL_URL, v4Okuyucu);
    } catch (hata) {
      sonHata = hata;
      console.error(`[piyasa] truncgil ${deneme + 1}. deneme düştü — ${hataOzeti(hata)}`);
      if (hata instanceof KaynakReddi) break;
    }
  }

  try {
    const yedek = await truncgilIstek(TRUNCGIL_YEDEK_URL, v3Okuyucu);
    console.error("[piyasa] v4 düştü, v3 yedeğinden sunuluyor");
    return yedek;
  } catch (hata) {
    console.error(`[piyasa] v3 yedeği de düştü — ${hataOzeti(hata)}`);
    throw sonHata;
  }
}

/** Last valid board, used as a cache and as a fallback. */
let sonIyi: { pano: Pano; alinmaMs: number } | null = null;

function zamanMs(pano: Pano): number {
  const ms = pano.zaman === null ? Number.NaN : new Date(pano.zaman).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

const DOGRUDAN = [
  { anahtar: "usdtry", kod: "USD", sembol: "USD/TRY", ad: "Amerikan doları", bicim: "try" },
  { anahtar: "eurtry", kod: "EUR", sembol: "EUR/TRY", ad: "Euro", bicim: "try" },
  { anahtar: "gbptry", kod: "GBP", sembol: "GBP/TRY", ad: "İngiliz sterlini", bicim: "try" },
  { anahtar: "gramaltin", kod: "GRA", sembol: "Gram altın", ad: "Gram altın", bicim: "try" },
  {
    anahtar: "bist100",
    kod: "XU100",
    sembol: "BIST 100",
    ad: "Borsa İstanbul 100 endeksi",
    bicim: "endeks",
  },
] as const;

const XAU_TASLAK = {
  anahtar: "xauusd",
  sembol: "XAU/USD",
  ad: "Spot altın (ons)",
  bicim: "usd" as const,
  kaynak: `${KAYNAK} · türetilmiş`,
};

const XAU_NOTU =
  "Gram altından türetildi: gram × 31,1035 ÷ USD. Türk serbest piyasasının makasını taşır, uluslararası spot fiyattan ~%0,1 sapabilir.";

/** Spot gold is derived: ounce = gram × 31.1035 ÷ USD. */
function spotAltin(
  gram: TruncgilKalem | null,
  usd: TruncgilKalem | null,
  zaman: string | null,
): PiyasaKalemi {
  const gramFiyat = fiyat(gram);
  const usdFiyat = fiyat(usd);

  if (gramFiyat === null || usdFiyat === null) {
    return {
      ...XAU_TASLAK,
      deger: null,
      degisimOrani: null,
      fiyatZamani: null,
      not: "Gram altın ya da dolar kuru alınamadığı için ons fiyatı türetilemedi.",
      notTonu: "hata",
    };
  }

  const gramDegisim = oran(gram?.Change);
  const usdDegisim = oran(usd?.Change);

  return {
    ...XAU_TASLAK,
    deger: (gramFiyat * ONS_GRAM) / usdFiyat,
    degisimOrani:
      gramDegisim === null || usdDegisim === null ? null : (1 + gramDegisim) / (1 + usdDegisim) - 1,
    fiyatZamani: zaman,
    not: XAU_NOTU,
    notTonu: "bilgi",
  };
}

export async function piyasaVerisi(taze = false): Promise<PiyasaSonucu> {
  const alindi = new Date().toISOString();

  let pano: Pano | null = null;
  if (!taze && sonIyi && Date.now() - sonIyi.alinmaMs < ONBELLEK_MS) {
    pano = sonIyi.pano;
  } else {
    try {
      const gelen = await truncgil();
      const eldeki = sonIyi?.pano;
      if (gelen.yedek && eldeki && !eldeki.yedek && zamanMs(eldeki) >= zamanMs(gelen)) {
        pano = eldeki;
      } else {
        pano = gelen;
        sonIyi = { pano, alinmaMs: Date.now() };
      }
    } catch {
      // Falls back to the last valid board.
      pano = sonIyi?.pano ?? null;
    }
  }

  if (pano === null) {
    const sebep = "Piyasa kaynağına ulaşılamadı. Yenilemeyi dene.";
    return {
      alindi,
      kalemler: [
        ...DOGRUDAN.map((t) => ({
          anahtar: t.anahtar,
          sembol: t.sembol,
          ad: t.ad,
          bicim: t.bicim,
          kaynak: KAYNAK,
          deger: null,
          degisimOrani: null,
          fiyatZamani: null,
          not: sebep,
          notTonu: "hata" as const,
        })),
        {
          ...XAU_TASLAK,
          deger: null,
          degisimOrani: null,
          fiyatZamani: null,
          not: sebep,
          notTonu: "hata" as const,
        },
      ],
    };
  }

  const kalemler: PiyasaKalemi[] = DOGRUDAN.map((t) => {
    const ham = pano.kalem(t.kod);
    const deger = fiyat(ham);

    return {
      anahtar: t.anahtar,
      sembol: t.sembol,
      ad: t.ad,
      bicim: t.bicim,
      kaynak: KAYNAK,
      deger,
      degisimOrani: deger === null ? null : oran(ham?.Change),
      fiyatZamani: deger === null ? null : pano.zaman,
      ...(deger === null
        ? {
            not: pano.yedek
              ? "Ana kaynağa şu an ulaşılamıyor; yedek kaynakta bu sembol yok."
              : "Kaynak bu sembol için değer döndürmedi.",
            notTonu: "hata" as const,
          }
        : {}),
    };
  });

  kalemler.push(spotAltin(pano.kalem("GRA"), pano.kalem("USD"), pano.zaman));

  return { kalemler, alindi };
}

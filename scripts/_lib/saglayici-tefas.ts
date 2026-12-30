/** TEFAS fund prices (net asset value per share). */

import { istekAt, type YenidenDeneme } from "./ag";

const URL_FON = "https://www.tefas.gov.tr/api/funds/fonGnlBlgSiraliGetir";

/** The observed rate-limit window is about 45 s, so shorter waits would fail again. */
const DENEME: Partial<YenidenDeneme> = { deneme: 3, beklemeMs: 45_000, zamanAsimiMs: 120_000 };

/** The TEFAS firewall expects a browser user agent. */
const BASLIKLAR: Record<string, string> = {
  Accept: "*/*",
  "Content-Type": "application/json",
  Origin: "https://www.tefas.gov.tr",
  Referer: "https://www.tefas.gov.tr/tr/fon-verileri",
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/146.0.0.0 Safari/537.36",
};

/**
 * YAT: mutual fund, EMK: pension fund, BYF: exchange-traded fund, GYF: real estate and venture
 * capital fund.
 */
export const FON_TIPLERI = ["YAT", "EMK", "BYF", "GYF"] as const;
export type FonTipi = (typeof FON_TIPLERI)[number];

/** Delay between calls, below the limit of 6 requests per minute. */
export const TEFAS_ISTEKLER_ARASI_MS = 11_000;

export type FonKaydi = {
  sembol: string;
  ad: string;
  tur: FonTipi;
  /** ISO `YYYY-MM-DD`: the date in the response, not the system date. */
  price_date: string;
  kapanis: number;
};

type HamFon = {
  fonKodu?: unknown;
  fonUnvan?: unknown;
  tarih?: unknown;
  fiyat?: unknown;
};

type Yanit = {
  errorMessage?: unknown;
  resultList?: unknown;
};

/** `2026-08-11` → `20260811` */
function isoyuTefasBicimine(iso: string): string {
  return iso.replaceAll("-", "");
}

/** Messages that mean "no data" on weekends and holidays, not real errors. */
function bosSonucMu(mesaj: string): boolean {
  const kucuk = mesaj.toLowerCase();
  return kucuk.includes("out of bounds") || kucuk.includes("veri bulunamadı");
}

function govdeOlustur(tip: FonTipi, baslangic: string, bitis: string): string {
  return JSON.stringify({
    fonTipi: tip,
    fonKodu: null,
    aramaMetni: null,
    fonTurKod: null,
    fonGrubu: null,
    sfonTurKod: null,
    fonTurAciklama: null,
    kurucuKod: null,
    basTarih: isoyuTefasBicimine(baslangic),
    bitTarih: isoyuTefasBicimine(bitis),
    basSira: 1,
    bitSira: 100_000,
    dil: "TR",
    sFonTurKod: "",
    fonKod: "",
    fonGrup: "",
    fonUnvanTip: "",
  });
}

/**
 * All prices of one fund type in the given ISO date range (about 28 days at most), in a single
 * request.
 */
export async function tefasFiyatlari(
  tip: FonTipi,
  baslangic: string,
  bitis: string,
): Promise<FonKaydi[]> {
  const govde = await istekAt(
    `TEFAS ${tip}`,
    URL_FON,
    { method: "POST", headers: BASLIKLAR, body: govdeOlustur(tip, baslangic, bitis) },
    async (res) => (await res.json()) as Yanit,
    DENEME,
  );

  const mesaj = typeof govde.errorMessage === "string" ? govde.errorMessage : "";
  if (mesaj !== "" && !bosSonucMu(mesaj)) throw new Error(`TEFAS ${tip}: ${mesaj}`);

  const satirlar = Array.isArray(govde.resultList) ? (govde.resultList as HamFon[]) : [];

  const kayitlar: FonKaydi[] = [];
  for (const satir of satirlar) {
    const { fonKodu, fonUnvan, tarih, fiyat } = satir;
    if (typeof fonKodu !== "string" || typeof tarih !== "string") continue;
    if (typeof fiyat !== "number" || !Number.isFinite(fiyat) || fiyat <= 0) continue;

    kayitlar.push({
      sembol: fonKodu,
      ad: typeof fonUnvan === "string" ? fonUnvan : fonKodu,
      tur: tip,
      price_date: tarih,
      kapanis: fiyat,
    });
  }

  return kayitlar;
}

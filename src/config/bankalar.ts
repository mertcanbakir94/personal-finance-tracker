/** Retail banks in Turkey, shared by the add flows. */

export const DIGER_BANKA = "diger";

export interface Banka {
  anahtar: string;
  ad: string;
}

export const BANKALAR: readonly Banka[] = [
  { anahtar: "garanti", ad: "Garanti BBVA" },
  { anahtar: "isbank", ad: "İş Bankası" },
  { anahtar: "yapikredi", ad: "Yapı Kredi" },
  { anahtar: "akbank", ad: "Akbank" },
  { anahtar: "ziraat", ad: "Ziraat Bankası" },
  { anahtar: "vakifbank", ad: "VakıfBank" },
  { anahtar: "halkbank", ad: "Halkbank" },
  { anahtar: "qnb", ad: "QNB" },
  { anahtar: "denizbank", ad: "DenizBank" },
  { anahtar: "teb", ad: "TEB" },
  { anahtar: "ing", ad: "ING" },
  { anahtar: "sekerbank", ad: "Şekerbank" },
  { anahtar: "fibabanka", ad: "Fibabanka" },
  { anahtar: "odeabank", ad: "Odeabank" },
  { anahtar: "enpara", ad: "Enpara" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

export const NAKIT_YERLERI: readonly Banka[] = [
  { anahtar: "yastik_alti", ad: "Yastık altı" },
  { anahtar: "kasa", ad: "Kasa" },
  { anahtar: "cuzdan", ad: "Cüzdan" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

export const ALTIN_YERLERI: readonly Banka[] = [
  { anahtar: "kasa", ad: "Kasa" },
  { anahtar: "yastik_alti", ad: "Yastık altı" },
  { anahtar: "banka_kasasi", ad: "Banka kasası" },
  { anahtar: DIGER_BANKA, ad: "Diğer" },
];

const AD_ILE = new Map(
  [...BANKALAR, ...NAKIT_YERLERI, ...ALTIN_YERLERI].map((b) => [b.anahtar, b.ad]),
);

export function bankaAdi(anahtar: string): string {
  return AD_ILE.get(anahtar) ?? anahtar;
}

export const bankaAnahtariGecerli = (anahtar: string): boolean => AD_ILE.has(anahtar);

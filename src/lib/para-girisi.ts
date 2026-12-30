import type { BirimFiyat, Kurus } from "./para";

/** Formatting for amount inputs. The text stays as typed and decimals are optional. */

const BINLIK = ".";

const ONDALIK = ",";

export const MAKS_TAMSAYI_BASAMAK = 9;

export const VARSAYILAN_ONDALIK = 2;

/** Decimals of an exchange rate; rounding to 2 would distort valuations. */
export const KUR_ONDALIK = 4;

/** Decimals of a fund price; TEFAS publishes 6. */
export const FON_ONDALIK = 6;

/** "1234567" → "1.234.567" */
function grupla(tamsayi: string): string {
  return tamsayi.replace(/\B(?=(\d{3})+(?!\d))/g, BINLIK);
}

/** Formatting while typing: adds thousands separators and leaves the decimals as they are. */
export function paraBicimle(ham: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  const temiz = ham.replace(/\./g, "").replace(/[^\d,]/g, "");
  const virgulVar = temiz.includes(ONDALIK);
  const [tamsayiHam = "", ...kalan] = temiz.split(ONDALIK);

  const tamsayi = tamsayiHam.replace(/^0+(?=\d)/, "").slice(0, MAKS_TAMSAYI_BASAMAK);

  if (!virgulVar) return grupla(tamsayi);
  return `${grupla(tamsayi)}${ONDALIK}${kalan.join("").slice(0, ondalik)}`;
}

/** Rule for the kuruş field: digits only, up to `ondalik` places. */
export function kesirBicimle(ham: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  return ham.replace(/\D/g, "").slice(0, ondalik);
}

function anlamliSay(parca: string): number {
  return (parca.match(/[\d,]/g) ?? []).length;
}

export interface ParaGirisi {
  metin: string;
  imlec: number;
}

/** Formats the text and keeps the caret in place. */
export function paraGirisiniIsle(
  ham: string,
  imlec: number,
  ondalik: number = VARSAYILAN_ONDALIK,
): ParaGirisi {
  const metin = paraBicimle(ham, ondalik);
  const hedef = anlamliSay(ham.slice(0, imlec));

  let yeniImlec = 0;
  let sayac = 0;
  while (yeniImlec < metin.length && sayac < hedef) {
    if (/[\d,]/.test(metin.charAt(yeniImlec))) sayac++;
    yeniImlec++;
  }
  return { metin, imlec: yeniImlec };
}

/** Completes the decimals on blur: `"25.000"` → `"25.000,00"`. */
export function paraTamamla(metin: string, ondalik: number = VARSAYILAN_ONDALIK): string {
  const temiz = metin.trim();
  if (temiz === "" || temiz === ONDALIK) return "";

  const [tamsayi = "", kesirHam = ""] = temiz.split(ONDALIK);
  const tam = tamsayi === "" ? "0" : tamsayi;
  return `${tam}${ONDALIK}${kesirHam.padEnd(ondalik, "0").slice(0, ondalik)}`;
}

export interface CozulmusTutar {
  negatif: boolean;
  tam: string;
  kesir: string | null;
}

const NOKTALI_BINLIK = /^[1-9]\d{0,2}(?:\.\d{3})+$/;

const VIRGULLU_BINLIK = /^[1-9]\d{0,2}(?:,\d{3})+$/;

const PARA_ISARETI = /[₺$€£]|TRY|TL|USD|EUR|GBP/gi;

function ondaliktanBol(govde: string, konum: number, negatif: boolean): CozulmusTutar | null {
  const tamHam = govde.slice(0, konum);
  const ayirici = govde.charAt(konum);
  const binlik = ayirici === ONDALIK ? BINLIK : ONDALIK;
  if (tamHam.includes(ayirici)) return null;
  return { negatif, tam: tamHam.split(binlik).join(""), kesir: govde.slice(konum + 1) };
}

/** Parses free-form amounts, for pasted text and `paraKurusa`. */
export function tutarMetniniCoz(ham: string): CozulmusTutar | null {
  const temiz = ham.replace(/\s/g, "").replace(PARA_ISARETI, "");
  const eslesme = /^([-−]?)([\d.,]+)$/.exec(temiz);
  if (!eslesme) return null;

  const negatif = eslesme[1] !== "";
  const govde = eslesme[2] ?? "";
  if (!/\d/.test(govde)) return null;

  const sonVirgul = govde.lastIndexOf(ONDALIK);
  const sonNokta = govde.lastIndexOf(BINLIK);

  if (sonVirgul !== -1 && sonNokta !== -1) {
    return ondaliktanBol(govde, Math.max(sonVirgul, sonNokta), negatif);
  }
  if (sonVirgul !== -1) {
    if (govde.indexOf(ONDALIK) === sonVirgul) return ondaliktanBol(govde, sonVirgul, negatif);
    return VIRGULLU_BINLIK.test(govde)
      ? { negatif, tam: govde.split(ONDALIK).join(""), kesir: null }
      : null;
  }
  if (sonNokta !== -1) {
    if (NOKTALI_BINLIK.test(govde)) {
      return { negatif, tam: govde.split(BINLIK).join(""), kesir: null };
    }
    if (govde.indexOf(BINLIK) === sonNokta) return ondaliktanBol(govde, sonNokta, negatif);
    return { negatif, tam: govde.split(BINLIK).join(""), kesir: null };
  }
  return { negatif, tam: govde, kesir: null };
}

const KURUS_HANE = 2;

/** Converts formatted text to kuruş. Empty or invalid input returns `null`, not 0. */
export function paraKurusa(metin: string): Kurus | null {
  const cozum = tutarMetniniCoz(metin);
  if (cozum === null) return null;

  const kesirHam = cozum.kesir ?? "";
  const kesir = kesirHam.padEnd(KURUS_HANE, "0").slice(0, KURUS_HANE);
  const yuvarla = Number(kesirHam.charAt(KURUS_HANE) || "0") >= 5 ? 1n : 0n;
  const mutlak = BigInt(cozum.tam === "" ? "0" : cozum.tam) * 100n + BigInt(kesir) + yuvarla;
  return cozum.negatif ? -mutlak : mutlak;
}

export interface YapistirmaSonucu {
  metin: string;
  imlec: number;
  ondalikli: boolean;
}

/** Applies pasted text to the field. `bas` and `son` are the selection range. */
export function yapistirmayiIsle(
  yapistirilan: string,
  mevcut: string,
  bas: number,
  son: number,
  ondalik: number = VARSAYILAN_ONDALIK,
): YapistirmaSonucu | null {
  const cozum = tutarMetniniCoz(yapistirilan);
  if (cozum === null) return null;

  if (cozum.kesir === null) {
    const ham = `${mevcut.slice(0, bas)}${cozum.tam}${mevcut.slice(son)}`;
    const sonuc = paraGirisiniIsle(ham, bas + cozum.tam.length, ondalik);
    return { metin: sonuc.metin, imlec: sonuc.imlec, ondalikli: false };
  }

  const tam = paraBicimle(cozum.tam === "" ? "0" : cozum.tam, ondalik);
  const kesir = kesirBicimle(cozum.kesir, ondalik);
  const metin = kesir === "" ? tam : `${tam}${ONDALIK}${kesir}`;
  return { metin, imlec: metin.length, ondalikli: true };
}

/** Converts formatted text to micro-lira without going through `Number`. */
export function paraMikroya(metin: string): BirimFiyat | null {
  const t = metin.trim().replace(/\s/g, "").replace(/\./g, "");
  if (t === "" || t === ONDALIK) return null;

  const [tamHam = "", kesirHam = ""] = t.split(ONDALIK);
  const tam = tamHam === "" ? "0" : tamHam;
  if (!/^\d+$/.test(tam)) return null;
  if (kesirHam !== "" && !/^\d+$/.test(kesirHam)) return null;

  const kesir = kesirHam.padEnd(FON_ONDALIK, "0").slice(0, FON_ONDALIK);
  return BigInt(tam) * 1_000_000n + BigInt(kesir);
}

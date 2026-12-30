/** Turkish search normalisation. Must match the generated column `enstruman_katalogu.arama`. */

const KAYNAK_HARFLER = "çğıîöşüâûÇĞİIÖŞÜÂÎÛ";
const HEDEF_HARFLER = "cgiiosuauCGIIOSUAIU";

const KATLAMA = new Map<string, string>(
  [...KAYNAK_HARFLER].map((harf, i) => [harf, HEDEF_HARFLER[i] ?? harf]),
);

/** Folds Turkish letters to ASCII and uppercases: `"Türkiye Şişe Cam"` → `"TURKIYE SISE CAM"`. */
export function aramaNormalize(metin: string): string {
  let sonuc = "";
  for (const harf of metin) sonuc += KATLAMA.get(harf) ?? harf;
  return sonuc.toUpperCase();
}

/** Escapes the wildcards of a `LIKE` pattern. */
export function likeKacir(metin: string): string {
  return metin.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

/**
 * Converts search text to an `ilike` pattern. Returns `null` for empty input, in which case no
 * query should run.
 */
export function aramaDeseni(ham: string): string | null {
  const kirpilmis = ham.trim();
  if (kirpilmis === "") return null;
  return `%${likeKacir(aramaNormalize(kirpilmis))}%`;
}

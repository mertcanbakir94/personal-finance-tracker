/** Theme preference. Follows the operating system unless the user chooses a theme. */

export type Tema = "acik" | "koyu";

export const TEMA_ANAHTARI = "tema";

/** Script that runs before the first paint, to avoid a flash of the wrong theme. */
export const TEMA_BETIGI = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  TEMA_ANAHTARI,
)});if(t==="acik"||t==="koyu")document.documentElement.dataset.tema=t}catch(e){}})()`;

export function kayitliTema(): Tema | null {
  try {
    const t = localStorage.getItem(TEMA_ANAHTARI);
    return t === "acik" || t === "koyu" ? t : null;
  } catch {
    return null;
  }
}

/** Removes the explicit choice and follows the operating system again. */
export function sistemeBirak(): void {
  delete document.documentElement.dataset.tema;
  try {
    localStorage.removeItem(TEMA_ANAHTARI);
  } catch {}
}

export function temayiUygula(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem(TEMA_ANAHTARI, tema);
  } catch {}
}

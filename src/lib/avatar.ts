/** Profile avatars, stored in `public/avatar/`. */

const ADET = 28;

export const AVATARLAR: readonly string[] = Array.from(
  { length: ADET },
  (_, i) => `a${String(i + 1).padStart(2, "0")}`,
);

export const AVATAR_ANAHTARI = "avatar";

const DEGISKEN = "--avatar-gorsel";

export const avatarYolu = (id: string): string => `/avatar/${id}.webp`;

export const gecerliAvatar = (id: string | null): id is string =>
  id !== null && AVATARLAR.includes(id);

/**
 * Script that runs before the first paint. Accessing `localStorage` can throw in private
 * windows.
 */
export const AVATAR_BETIGI = `(function(){try{var a=localStorage.getItem(${JSON.stringify(
  AVATAR_ANAHTARI,
)});if(a&&/^a\\d{2}$/.test(a)){document.documentElement.dataset.avatar=a;document.documentElement.style.setProperty(${JSON.stringify(
  DEGISKEN,
)},"url(/avatar/"+a+".webp)")}}catch(e){}})()`;

export function kayitliAvatar(): string | null {
  try {
    const a = localStorage.getItem(AVATAR_ANAHTARI);
    return gecerliAvatar(a) ? a : null;
  } catch {
    return null;
  }
}

export function avatariUygula(id: string): void {
  document.documentElement.dataset.avatar = id;
  document.documentElement.style.setProperty(DEGISKEN, `url(${avatarYolu(id)})`);
  try {
    localStorage.setItem(AVATAR_ANAHTARI, id);
  } catch {}
}

export function avatariKaldir(): void {
  delete document.documentElement.dataset.avatar;
  document.documentElement.style.removeProperty(DEGISKEN);
  try {
    localStorage.removeItem(AVATAR_ANAHTARI);
  } catch {}
}

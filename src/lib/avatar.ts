/**
 * Profil avatarı — tek kaynak.
 *
 * Görseller Figma Community'deki "Memoji Profile Placeholder" dosyasının
 * YUVARLAK varyantları; 28 tanesi `public/avatar/aNN.webp` olarak duruyor
 * (256×256, WebP). Yükleme YOK — kullanıcı yalnızca bu listeden seçer.
 *
 * 🔴 **Tema ile aynı desen, bilerek.** Avatar da tıpkı tema gibi sunucunun
 * bilemeyeceği bir tercih: React state'ine bağlansaydı sayfa önce baş
 * harflerle çizilir, mount'tan sonra memoji'ye atlardı — her açılışta görünen
 * bir sıçrama. Bunun yerine ilk boyamadan ÖNCE çalışan bir betik `<html>`
 * üstüne `data-avatar` ve bir CSS değişkeni yazıyor; React ilk boyamaya hiç
 * karışmıyor. `tema.ts`'teki gerekçenin aynısı.
 *
 * ⚠️ Faz 2'de seçim `profiller` tablosuna taşınacak; sunucu zaten bileceği
 * için betik gereksiz kalacak ve avatar `Kabuk`'un kullanıcı bağlamından
 * gelecek.
 */

/** Kaç memoji var — dosya adları `a01`…`a28`. */
const ADET = 28;

export const AVATARLAR: readonly string[] = Array.from(
  { length: ADET },
  (_, i) => `a${String(i + 1).padStart(2, "0")}`,
);

export const AVATAR_ANAHTARI = "avatar";

/** CSS değişkeni — `globals.css`'teki avatar yardımcı sınıfı bunu okuyor. */
const DEGISKEN = "--avatar-gorsel";

export const avatarYolu = (id: string): string => `/avatar/${id}.webp`;

/** Bilinmeyen bir id kabul edilmez — silinmiş dosyaya referans kalmasın. */
export const gecerliAvatar = (id: string | null): id is string =>
  id !== null && AVATARLAR.includes(id);

/**
 * İlk boyamadan ÖNCE çalışması gereken betik.
 *
 * try/catch şart: gizli sekmede ve site verisi engelliyken `localStorage`
 * erişimi istisna fırlatıyor — o durumda sessizce baş harflere düşülür.
 */
export const AVATAR_BETIGI = `(function(){try{var a=localStorage.getItem(${JSON.stringify(
  AVATAR_ANAHTARI,
)});if(a&&/^a\\d{2}$/.test(a)){document.documentElement.dataset.avatar=a;document.documentElement.style.setProperty(${JSON.stringify(
  DEGISKEN,
)},"url(/avatar/"+a+".webp)")}}catch(e){}})()`;

/** Kayıtlı seçim; yoksa null (= baş harfleri göster). */
export function kayitliAvatar(): string | null {
  try {
    const a = localStorage.getItem(AVATAR_ANAHTARI);
    return gecerliAvatar(a) ? a : null;
  } catch {
    return null;
  }
}

/** Seçimi uygula ve kalıcılaştır. */
export function avatariUygula(id: string): void {
  document.documentElement.dataset.avatar = id;
  document.documentElement.style.setProperty(DEGISKEN, `url(${avatarYolu(id)})`);
  try {
    localStorage.setItem(AVATAR_ANAHTARI, id);
  } catch {
    // Yazılamıyorsa da seçim bu oturum boyunca geçerli kalsın
  }
}

/** Avatarı kaldır — baş harflere dönülür. */
export function avatariKaldir(): void {
  delete document.documentElement.dataset.avatar;
  document.documentElement.style.removeProperty(DEGISKEN);
  try {
    localStorage.removeItem(AVATAR_ANAHTARI);
  } catch {
    // Silinemiyorsa da bu oturumda baş harfler geçerli
  }
}

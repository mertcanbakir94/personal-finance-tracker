/**
 * Tema tercihi — tek kaynak.
 *
 * Uygulama varsayılan olarak işletim sistemini izler (`color-scheme: light dark`
 * + `light-dark()`). Kullanıcı sidebar'daki anahtara dokunduğu anda açık bir
 * tercih oluşur ve `<html data-tema>` ile kalıcılaşır.
 *
 * Anahtar adı burada duruyor çünkü iki ayrı yerden okunuyor: layout'taki
 * bloklayıcı betik (string olarak gömülür) ve TemaAnahtari bileşeni. İkisine
 * ayrı sabit koymak, biri değişince diğerinin sessizce bozulması demekti.
 */

export type Tema = "acik" | "koyu";

export const TEMA_ANAHTARI = "tema";

/**
 * İlk boyamadan ÖNCE çalışması gereken betik.
 *
 * Neden bloklayıcı: nitelik geç yazılırsa sayfa bir kare sistem temasıyla
 * çizilip zıplar. Bu yüzden `<body>`nin ilk çocuğu olarak senkron gömülüyor.
 *
 * try/catch şart: gizli sekmede ve site verisi engelliyken `localStorage`
 * erişimi istisna fırlatıyor — o durumda sessizce sistemi izlemeye düşülür.
 */
export const TEMA_BETIGI = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  TEMA_ANAHTARI,
)});if(t==="acik"||t==="koyu")document.documentElement.dataset.tema=t}catch(e){}})()`;

/** Kayıtlı tercih; yoksa null (= sistemi izle). */
export function kayitliTema(): Tema | null {
  try {
    const t = localStorage.getItem(TEMA_ANAHTARI);
    return t === "acik" || t === "koyu" ? t : null;
  } catch {
    return null;
  }
}

/**
 * Açık tercihi kaldır — uygulama tekrar işletim sistemini izler.
 *
 * `data-tema` niteliği de silinmek zorunda: yalnızca localStorage temizlenirse
 * nitelik DOM'da kalır ve seçim bir sonraki yüklemeye kadar etkisiz görünür.
 */
export function sistemeBirak(): void {
  delete document.documentElement.dataset.tema;
  try {
    localStorage.removeItem(TEMA_ANAHTARI);
  } catch {
    // Silinemiyorsa da bu oturumda sistem teması geçerli
  }
}

/** Tercihi uygula ve kalıcılaştır. */
export function temayiUygula(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem(TEMA_ANAHTARI, tema);
  } catch {
    // Yazılamıyorsa da tema bu oturum boyunca geçerli kalsın
  }
}

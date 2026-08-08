/**
 * Giriş denemesi hız sınırı — kayan pencere, bellek içi.
 *
 * Neden gerekli: giriş Supabase'e SUNUCUDAN gidiyor, yani Supabase'in kendi
 * IP-bazlı hız sınırı gerçek saldırganın IP'sini değil Vercel'in çıkış IP'sini
 * görüyor. Kaba kuvvet freni bu yüzden bizim tarafta, gerçek istemci IP'siyle
 * kurulur.
 *
 * ⚠️ BİLİNEN ÖDÜN: bellek içi Map sunucusuz ortamda örnek (instance) başınadır —
 * eşzamanlı iki Vercel örneği ayrı sayaç tutar. Tek kullanıcılı bir uygulama
 * için yeterli; paylaşımlı sayaç Redis/DB demek, bütçe $0/ay (AGENTS) ve yeni
 * bağımlılık sorulmadan eklenmez. Supabase'in kendi sınırı arkada ikinci fren.
 */

/** Pencere: 60 sn — spec'teki mesajla uyumlu ("1 dakika sonra tekrar dene"). */
const PENCERE_MS = 60_000;
/** Pencere başına en fazla deneme (IP + kullanıcı adı başına). */
const EN_FAZLA_DENEME = 5;
/** Map bu boyutu aşarsa süresi geçmiş anahtarlar süpürülür. */
const SUPURME_ESIGI = 10_000;

const denemeler = new Map<string, number[]>();

/**
 * Denemeyi kaydeder ve sınırın aşılıp aşılmadığını söyler.
 * `true` dönerse çağıran kimlik doğrulamaya HİÇ gitmemeli.
 */
export function hizSiniriAsildi(anahtar: string): boolean {
  const simdi = Date.now();
  const taze = (denemeler.get(anahtar) ?? []).filter((t) => simdi - t < PENCERE_MS);

  if (taze.length >= EN_FAZLA_DENEME) {
    denemeler.set(anahtar, taze);
    return true;
  }

  denemeler.set(anahtar, [...taze, simdi]);

  if (denemeler.size > SUPURME_ESIGI) {
    for (const [k, zamanlar] of denemeler) {
      if (zamanlar.every((t) => simdi - t >= PENCERE_MS)) denemeler.delete(k);
    }
  }

  return false;
}

/**
 * Yay (spring) hareketi ve momentum izdüşümü — WWDC 2018 *Designing Fluid
 * Interfaces*'in web karşılığı.
 *
 * 🔴 NEDEN EĞRİ DEĞİL YAY. Sabit süreli bir CSS geçişi yarıda yakalanamaz:
 * kullanıcı kapanmakta olan sheet'i tekrar tuttuğunda geçiş ya bitmeyi bekler
 * ya da yeni bir geçişle değiştirilir ve o an hız sıfırlanır — ekranda "duvara
 * çarpma" olarak okunur. Yay her karede ÇÖZÜLEN bir denklem: hedefi
 * değiştirmek hareketi kesmez, yalnızca yöneldiği yeri değiştirir, hız
 * korunur. Kesilebilirlik bu dosyanın tek varlık sebebi.
 *
 * 🔴 YENİ BAĞIMLILIK YOK. Motion/Framer bunu hazır veriyor ama bundle bütçesi
 * ~130 KB gzip ve tek ihtiyacımız tek eksende bir yay. Denklem otuz satır.
 *
 * Apple fizik üçlüsünü (kütle/sertlik/sönüm) iki tasarımcı parametresine
 * indirdi ve WWDC'de bunlarla konuşuyor:
 *
 *   sönüm (damping ratio) — 1,0 kritik sönümlü, taşma yok. <1 taşar ve salınır.
 *   tepki (response, sn)  — hedefe ne kadar çabuk varıldığı. **SÜRE DEĞİL**:
 *                           yayın sabit bir süresi yoktur; oturma zamanı
 *                           parametrelerden doğar.
 */

/** Apple'ın yayımladığı değerler: taşıma 1,0/0,4 · döndürme 0,8/0,4 · çekmece 0,8/0,3. */
export const YAY_SHEET = { sonum: 0.8, tepki: 0.3 } as const;

/**
 * Kendiliğinden beliren yüzeyler için: taşma YOK.
 *
 * Taşma yalnızca hareketi başlatan şey parmağın momentumuysa doğrudur.
 * Kullanıcının fırlattığı bir kart taşarsa fiziksel durur; kendiliğinden açılan
 * bir menü taşarsa oyuncak gibi durur.
 */
export const YAY_SAKIN = { sonum: 1, tepki: 0.4 } as const;

/**
 * Bir kaydırmanın nerede duracağını hızdan kestir — Apple'ın örnek kodundaki
 * fonksiyonun birebir karşılığı.
 *
 * 🔴 Fizik kitabındaki `v²/(2a)` DEĞİL. Apple üstel sönüm biçimini kullanıyor;
 * iOS'un kaydırma yavaşlamasının ta kendisi bu ve fırlatma hissini veren şey o.
 *
 * Kullanımı: bırakma noktasına EN YAKIN durağa değil, izdüşümüne en yakın
 * durağa gidilir. Küçük bir girdiden büyük bir çıktı almanın yolu bu.
 *
 * @param hiz px/sn cinsinden bırakma hızı
 * @param yavaslama 0,998 normal kaydırma hissi · 0,99 daha çabuk duran
 */
export function izdusum(hiz: number, yavaslama = 0.998): number {
  return ((hiz / 1000) * yavaslama) / (1 - yavaslama);
}

interface YayAyari {
  /** Sönüm oranı. 1 = taşma yok. */
  sonum: number;
  /** Tepki süresi, saniye. */
  tepki: number;
  /** Başlangıç hızı, px/sn — jestten devralınan hız buraya gelir. */
  hiz?: number;
}

/** Hareketin bittiği kabul edilen eşikler: yarım pikselin ve 10 px/sn'nin altı. */
const KONUM_ESIGI = 0.5;
const HIZ_ESIGI = 10;

/**
 * Arka arkaya iki kare arasındaki en uzun adım (sn). Sekme arka plana alınıp
 * geri gelince `rAF` arası saniyelerce olabiliyor; sınırsız bırakılırsa
 * entegrasyon patlar ve öğe ekrandan fırlar.
 */
const EN_UZUN_ADIM = 1 / 30;

/**
 * Tek eksende yay hareketi başlatır ve **iptal fonksiyonu** döndürür.
 *
 * ⚠️ İki eksen gerekiyorsa bu fonksiyon İKİ KEZ çağrılır, 2B mesafeye tek yay
 * takılmaz: X ve Y farklı hızlarla girdiğinde tek yay ikisini senkronize eder
 * ve hareket köşegene kilitlenir.
 *
 * @param baslangic hareketin başladığı değer — hedef değil, EKRANDAKİ değer
 * @param hedef yöneldiği değer
 * @param uygula her karede çağrılır; DOM'a yazma işi burada yapılır
 * @param bitti yay oturunca çağrılır (iptal edilirse ÇAĞRILMAZ)
 */
export function yayla(
  baslangic: number,
  hedef: number,
  uygula: (deger: number) => void,
  ayar: YayAyari,
  bitti?: () => void,
): () => void {
  /* Açısal frekans: tepki süresinin tam bir salınıma karşılık geldiği kabulü.
     Apple'ın `response` tanımı bu. */
  const omega = (2 * Math.PI) / ayar.tepki;

  /* Denklem hedefe göre çözülüyor (x = 0 hedefte), sonuç yazarken geri ekleniyor.
     Sabit terimi denklemden çıkarmak hem aritmetiği hem eşik kontrolünü sadeleştiriyor. */
  let x = baslangic - hedef;
  let v = ayar.hiz ?? 0;
  let onceki = 0;
  let kare = 0;
  let iptal = false;

  const adim = (zaman: number) => {
    if (iptal) return;
    if (onceki === 0) {
      onceki = zaman;
      kare = requestAnimationFrame(adim);
      return;
    }
    const dt = Math.min((zaman - onceki) / 1000, EN_UZUN_ADIM);
    onceki = zaman;

    /* Yarı örtük (semi-implicit) Euler: hız önce güncellenir, konum yeni hızla
       ilerletilir. Açık Euler'e göre kararlı, üstelik aynı maliyette. */
    const ivme = -omega * omega * x - 2 * ayar.sonum * omega * v;
    v += ivme * dt;
    x += v * dt;

    if (Math.abs(x) < KONUM_ESIGI && Math.abs(v) < HIZ_ESIGI) {
      uygula(hedef);
      bitti?.();
      return;
    }

    uygula(hedef + x);
    kare = requestAnimationFrame(adim);
  };

  kare = requestAnimationFrame(adim);

  return () => {
    iptal = true;
    if (kare !== 0) cancelAnimationFrame(kare);
  };
}

/**
 * Sınırın ötesine geçen sürüklemede ilerlemeyi kademeli kıs — iOS'un
 * rubber-band'i.
 *
 * Sert durdurmak "donmuş" okunur; giderek artan direnç "duyarlı, ama burada
 * daha fazlası yok" okunur. Sabit iOS'un kendi değeri.
 *
 * @param tasma sınırın ötesine geçilen ham mesafe (px)
 * @param olcu hareketin yaşadığı boyut — genelde öğenin yüksekliği
 */
export function lastik(tasma: number, olcu: number, sabit = 0.55): number {
  return (tasma * olcu * sabit) / (olcu + sabit * Math.abs(tasma));
}

/** Kullanıcı hareketi kısıtlamışsa yay çalıştırmak yerine doğrudan sonuca git. */
export function hareketKisitli(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

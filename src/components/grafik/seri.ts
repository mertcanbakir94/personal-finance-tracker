/**
 * Grafik serileri için ortak katman — palet, gruplama ve pay hesabı.
 *
 * Palet gerekçesi tokens.css'te: seriler `--seri-*` ailesinden gelir, ham
 * Apple renklerinden DEĞİL (dolu şekil olarak light'ta ham yeşil 2,22:1).
 */

/**
 * 🔴 ORTAK GRAFİK GEOMETRİSİ — üç eksenli grafik de buradan okur.
 *
 * Daha önce her dosya kendi sayısını taşıyordu ve kaçınılmaz olan oldu:
 * alan/yığın 240×52'de, çift çizgi 220×48'de kalmıştı. Sonuç, yan yana duran
 * iki kartın çizim alanının ne aynı yükseklikte ne aynı sol kenarda olması —
 * ızgara hizalı olsa bile grafikler kaymış görünüyordu (ölçüldü).
 *
 * Y ekseni genişliği sabit olmak ZORUNDA: Recharts genişliği etiket uzunluğuna
 * göre kendi seçseydi "%60" ile "135 B" farklı yer kaplar, alt alta duran iki
 * grafiğin çizim alanı birbirinden kayardı.
 */
export const GRAFIK_YUKSEKLIK = 240;
export const Y_EKSEN_GENISLIK = 52;

/**
 * Grafik işaretlerinin (dilim, çubuk) köşe yumuşaması. Donut ile yığın çubuk
 * aynı sayıyı paylaşır — iki grafik yan yana durduğunda köşe yarıçapının
 * farklı olması gözle yakalanır.
 */
export const KOSE_YARICAP = 4;

/** Kategorik palet — sırayla tüketilir, tükenince başa döner. */
export const SERI_RENKLERI = [
  "var(--seri-blue)",
  "var(--seri-orange)",
  "var(--seri-green)",
  "var(--seri-purple)",
  "var(--seri-cyan)",
  "var(--seri-yellow)",
] as const;

export const seriRengi = (i: number): string =>
  // biome-ignore lint/style/noNonNullAssertion: modulo indeks daima sınırlar içinde
  SERI_RENKLERI[i % SERI_RENKLERI.length]!;

export interface Dilim {
  ad: string;
  /** Negatif olamaz; dağılım grafiklerinde pay hesaplanır */
  deger: number;
}

export interface HesaplananDilim extends Dilim {
  renk: string;
  /** 0–1 arası pay */
  oran: number;
}

/**
 * Kaç dilimden sonra "Diğer"e toplanacağı.
 *
 * 12 varlıklı bir donut okunmaz; Apple'ın kendi dağılım grafikleri de baskın
 * birkaç dilim + toplayıcı gösterir. Palet 6 renk taşıdığı için 5 + "Diğer"
 * tam oturuyor: hiçbir renk tekrar etmiyor.
 */
export const VARSAYILAN_EN_FAZLA = 5;

/**
 * Dilimleri büyükten küçüğe sıralar, `enFazla`yı aşanları "Diğer"de toplar ve
 * her birine palet rengiyle pay bilgisini ekler.
 *
 * Sıfır ve negatif değerler elenir: donut'ta negatif payın geometrik karşılığı
 * yok, sıfırlık dilim de lejantı şişirir. Toplam sıfırsa boş dizi döner —
 * çağıran bunu boş duruma çevirir.
 */
export function dilimleriHesapla(
  dilimler: readonly Dilim[],
  enFazla: number = VARSAYILAN_EN_FAZLA,
): { dilimler: HesaplananDilim[]; toplam: number } {
  const gecerli = dilimler.filter((d) => d.deger > 0);
  const toplam = gecerli.reduce((t, d) => t + d.deger, 0);
  if (toplam === 0) return { dilimler: [], toplam: 0 };

  const sirali = [...gecerli].sort((a, b) => b.deger - a.deger);
  const bas = sirali.slice(0, enFazla);
  const kuyruk = sirali.slice(enFazla);

  const gorunen: Dilim[] =
    kuyruk.length > 0
      ? [...bas, { ad: "Diğer", deger: kuyruk.reduce((t, d) => t + d.deger, 0) }]
      : bas;

  return {
    toplam,
    dilimler: gorunen.map((d, i) => ({
      ...d,
      renk: seriRengi(i),
      oran: d.deger / toplam,
    })),
  };
}

/**
 * Ayarlar ekranlarının Faz 1 örnek verisi.
 *
 * `ornek-veri.ts`'ten ayrı duruyor: orası Özet/Portföy'ün finansal fotoğrafı,
 * burası uygulamanın kendi ayar yüzeyi. İkisi Faz 2'de farklı tablolara
 * bağlanacak (`enstrumanlar`, `auth.sessions`, cron kayıtları), o yüzden
 * şimdiden ayrı dosyalar.
 *
 * ⚠️ Hepsi sentetik. Gerçek veri `06-veri/` altında ve asla repoya girmez.
 */

/**
 * Fiyatın nereden geldiği. Kullanıcıya kaynak adı gösterilir — "otomatik"
 * demek yetmez: fiyat yanlışsa hangi kaynağı sorgulayacağını bilmesi gerekir.
 */
export type FiyatKaynagi = "bist" | "tefas" | "tcmb" | "ons" | "manuel";

export const KAYNAK_ADI: Record<FiyatKaynagi, string> = {
  bist: "BIST kapanış",
  tefas: "TEFAS",
  tcmb: "TCMB EVDS",
  ons: "Ons piyasası",
  manuel: "Manuel giriş",
};

export interface Enstruman {
  sembol: string;
  ad: string;
  sinif: "hisse" | "fon" | "altin" | "doviz";
  kaynak: FiyatKaynagi;
  /** Kaç pozisyonda kullanılıyor — 0 ise güvenle silinebilir */
  kullanim: number;
  /** Fiyatın ait olduğu son gün; `null` = hiç fiyat çekilemedi */
  sonFiyatTarihi: string | null;
  takipte: boolean;
}

export const enstrumanlar: readonly Enstruman[] = [
  {
    sembol: "XAU",
    ad: "Gram altın",
    sinif: "altin",
    kaynak: "ons",
    kullanim: 1,
    sonFiyatTarihi: "2026-08-07",
    takipte: true,
  },
  {
    sembol: "USD",
    ad: "Amerikan doları",
    sinif: "doviz",
    kaynak: "tcmb",
    kullanim: 2,
    sonFiyatTarihi: null,
    takipte: true,
  },
  {
    sembol: "EUR",
    ad: "Euro",
    sinif: "doviz",
    kaynak: "tcmb",
    kullanim: 1,
    sonFiyatTarihi: "2026-08-07",
    takipte: true,
  },
  {
    sembol: "THYAO",
    ad: "Türk Hava Yolları",
    sinif: "hisse",
    kaynak: "bist",
    kullanim: 1,
    sonFiyatTarihi: "2026-08-07",
    takipte: true,
  },
  {
    sembol: "TUPRS",
    ad: "Tüpraş",
    sinif: "hisse",
    kaynak: "bist",
    kullanim: 1,
    sonFiyatTarihi: "2026-08-07",
    takipte: true,
  },
  {
    sembol: "AFT",
    ad: "Ak Portföy Teknoloji",
    sinif: "fon",
    kaynak: "tefas",
    kullanim: 1,
    sonFiyatTarihi: "2026-08-06",
    takipte: true,
  },
  {
    sembol: "GARAN",
    ad: "Garanti BBVA",
    sinif: "hisse",
    kaynak: "bist",
    kullanim: 0,
    sonFiyatTarihi: "2026-05-14",
    takipte: false,
  },
];

export const SINIF_ADI: Record<Enstruman["sinif"], string> = {
  hisse: "Hisse",
  fon: "Fon",
  altin: "Değerli maden",
  doviz: "Döviz",
};

export interface Oturum {
  id: string;
  cihaz: string;
  tarayici: string;
  /**
   * Kaba konum — IP'den. Tam IP gösterilmiyor: kendi cihazını tanıman için
   * şehir yeterli, IP ise ekran paylaşımında sızacak fazladan bir veri.
   */
  konum: string;
  sonGorulme: string;
  /** Bu istekteki oturum — kapatılamaz, "Çıkış yap" ile kapanır */
  buCihaz: boolean;
}

export const oturumlar: readonly Oturum[] = [
  {
    id: "o-1",
    cihaz: "MacBook Pro",
    tarayici: "Safari 26",
    konum: "İstanbul, TR",
    sonGorulme: "2026-08-08T22:04:00+03:00",
    buCihaz: true,
  },
  {
    id: "o-2",
    cihaz: "iPhone 17 Pro",
    tarayici: "Safari",
    konum: "İstanbul, TR",
    sonGorulme: "2026-08-08T08:41:00+03:00",
    buCihaz: false,
  },
  {
    id: "o-3",
    cihaz: "Windows PC",
    tarayici: "Chrome 141",
    konum: "Ankara, TR",
    sonGorulme: "2026-07-29T13:17:00+03:00",
    buCihaz: false,
  },
];

export interface CronKaydi {
  ad: string;
  /** İnsan okunur tarife — cron ifadesi gösterilmiyor, kimse okumuyor */
  tarife: string;
  sonCalisma: string | null;
  durum: "basarili" | "kismi" | "hata";
  /** Ne olduğu — "hata" demek yetmez, hangi sembolde patladığı lazım */
  sonuc: string;
}

export const cronKayitlari: readonly CronKaydi[] = [
  {
    ad: "Günlük fiyat çekimi",
    tarife: "Hafta içi 19:30",
    sonCalisma: "2026-08-07T19:30:00+03:00",
    durum: "kismi",
    sonuc: "6 sembolden 5'i güncellendi — USD/TRY alınamadı",
  },
  {
    ad: "TÜFE güncellemesi",
    tarife: "Her ayın 3'ü 10:00",
    sonCalisma: "2026-08-03T10:00:00+03:00",
    durum: "basarili",
    sonuc: "Temmuz verisi işlendi",
  },
  {
    ad: "Günlük yedek",
    tarife: "Her gece 03:00",
    sonCalisma: "2026-08-08T03:00:00+03:00",
    durum: "basarili",
    sonuc: "Anlık görüntü alındı",
  },
];

/**
 * Ana para birimi seçenekleri.
 *
 * 🔴 Ana para birimi **net serveti hangi birimde okuduğunu** değiştirir,
 * kayıtları değiştirmez: her hesap kendi para biriminde durur, dönüşüm
 * görüntüleme anında yapılır. Geri dönüşü olan, zararsız bir ayar — bu yüzden
 * onay diyaloğu yok, satır içi segmentli kontrol yetiyor.
 */
export const PARA_BIRIMLERI = [
  { deger: "TRY", etiket: "₺ TL" },
  { deger: "USD", etiket: "$ USD" },
  { deger: "EUR", etiket: "€ EUR" },
] as const;

export type ParaBirimi = (typeof PARA_BIRIMLERI)[number]["deger"];

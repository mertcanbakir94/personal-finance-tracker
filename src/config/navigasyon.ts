import type { IkonAdi } from "@/components/ikon";

/**
 * Navigasyonun tek kaynağı. Rota ağacı: ../03-urun/akislar/site-haritasi.md §1–2.
 *
 * 🔴 Navigasyon ilk günden SON HALİYLE kurulur. Gelmemiş özelliğin yeri
 * rezervedir ama sekmesi **gizlidir** — pasif gösterilmez (HIG "Don't disable
 * or hide tab bar buttons" pasifleştirmeyi yasaklar; "yakında" rozeti de
 * kullanıcıya erişemeyeceği bir şeyi göstermek olur). Sürüm artınca sekme
 * kendi rezerve yerine oturur; hiçbir sekme yer değiştirmez.
 */
export type Surum = 0 | 1 | 2;

/**
 * Yayınlanmış sürüm. V0'da görünen: **4 sekme** (Özet · Portföy · Cüzdan ·
 * Ayarlar) + profil rozeti + ayrık aksiyon butonu.
 */
export const SURUM: Surum = 0;

export interface Sekme {
  href: string;
  etiket: string;
  ikon: IkonAdi;
  /** Hangi sürümde görünür olur */
  gelir: Surum;
  /**
   * Sidebar satır ikonunun renkli tile'ı. Dekoratif değil: daraltılmış rayda
   * etiket görünmediği için ayırt edici tek işaret ikon ve rengi kalıyor.
   * Beyaz glifle ≥4,5:1 verecek değerler seçildi (ham --green 2,22:1'de kalır).
   */
  tile: string;
  /**
   * Yalnızca **mobil tab bar**'da sekme olur; sidebar bu satırı basmaz.
   *
   * Masaüstünde sekme limiti yok ve Ayarlar gezinmenin devamı değil ayrı bir
   * katman olduğu için sidebar onu kendi bölümünde tutuyor
   * (`layout/sidebar.tsx › AYAR_SATIRI`). Aynı satırı sekme listesine de
   * eklemek onu sidebar'da iki kez bastırırdı.
   */
  yalnizTabBar?: true;
}

/**
 * Sekmeler — HIG: 5 veya daha az, etiket zorunlu, tek kelime tercih edilir.
 *
 * 🔴 **Ayarlar 10 Ağu 2026'da sekme oldu** (kullanıcı kararı). Önceki karar
 * "Ayarlar hiçbir zaman sekme olmaz, mobilde NavBar'daki profil ikonunda"
 * şeklindeydi (site-haritasi §0/3, §2.1, §10/4); gerekçesi sekme sayısını 4'te
 * sabit tutmak ve HIG'in overflow ("More") sekmesi yasağıydı.
 *
 * 🔴 **11 Ağu 2026: Cüzdan eklendi, İşlemler çıkarıldı** (kullanıcı kararı).
 * Cüzdan Portföy'ün ardına girince toplam altıya çıkıyordu; İşlemler sekmesi
 * kalkınca dört slot dolu, Bütçe'nin V2 rezervi sayılınca tavan tam **5**.
 *
 * Bugün görünen dört sekme: **Özet · Portföy · Cüzdan · Ayarlar** — kullanıcının
 * yazdığı sıranın aynısı. Beşinci slot Bütçe için rezerve, V2'de kendi yerine
 * oturur ve hiçbir sekme yer değiştirmez.
 *
 * Sıra pazarlık konusu değil: Ayarlar **en sonda**. Hem iOS yerleşimi bu, hem
 * rezerve slot modeliyle tutarlı — Bütçe (V2) kendi yerine oturunca Ayarlar
 * sağda kalmaya devam eder.
 */
export const SEKMELER: readonly Sekme[] = [
  { href: "/", etiket: "Özet", ikon: "home", gelir: 0, tile: "var(--blue-aksiyon)" },
  { href: "/portfoy", etiket: "Portföy", ikon: "chart-pie", gelir: 0, tile: "var(--indigo)" },
  /*
   * 🔴 **Cüzdan 11 Ağu 2026'da sekme oldu** (kullanıcı kararı) ve Portföy'ün
   * HEMEN ARDINDA duruyor. Gerekçe komşuluk: Portföy değer saklayan varlıkları
   * gösteriyor, Cüzdan harcanabilir ₺'yi — ikisi net servetin iki yarısı ve
   * kullanıcı aralarında gidip geliyor. Araya başka bir sekme girseydi bu
   * okuma bozulurdu.
   *
   * `wallet` ikonu bu satıra geçti, Bütçe (V2) `piggy-bank`e taşındı: aynı
   * ikonun iki sekmede durması V2'de ikisi birden görünürken ayırt edilemez
   * hâle gelirdi.
   */
  { href: "/cuzdan", etiket: "Cüzdan", ikon: "wallet", gelir: 0, tile: "var(--green-metin)" },
  /*
   * 🔴 **İşlemler sekmesi 11 Ağu 2026'da kaldırıldı** (kullanıcı kararı).
   * Cüzdan eklenince V2'de toplam 6 sekme oluyordu; iOS tab bar'ının üst
   * sınırı 5 ve HIG overflow ("More") sekmesini yasaklıyor. Kullanıcının
   * kararı: *"Özet-Portföy-Cüzdan-Ayarlar şeklinde olacak, birde en sağda
   * ekle butonu var zaten, işlemlere gerek yok."*
   *
   * `/islemler` ROTASI iptal edilmedi — kaldırılan yalnızca sekmesi. V1'de
   * işlem listesine giriş Özet'ten ya da Cüzdan'dan verilir; buraya geri
   * koymak sekme sayısını tekrar 6'ya çıkarır.
   */
  { href: "/butce", etiket: "Bütçe", ikon: "piggy-bank", gelir: 2, tile: "var(--orange-metin)" },
  /*
   * İkon ve tile sidebar'daki `AYAR_SATIRI` ile birebir aynı: aynı hedef iki
   * yüzeyde farklı görünürse kullanıcı iki ayrı şey olduğunu sanır.
   */
  {
    href: "/ayarlar",
    etiket: "Ayarlar",
    ikon: "settings",
    gelir: 0,
    tile: "#636366",
    yalnizTabBar: true,
  },
];

/**
 * Sidebar listesi — `yalnizTabBar` satırları hariç.
 * Ayarlar sidebar'da gezinmenin altındaki ayrı bölümde duruyor.
 */
export const gorunenSekmeler: readonly Sekme[] = SEKMELER.filter(
  (s) => s.gelir <= SURUM && !s.yalnizTabBar,
);

/** Mobil tab bar listesi — Ayarlar dâhil, sonda. */
export const gorunenTabSekmeleri: readonly Sekme[] = SEKMELER.filter((s) => s.gelir <= SURUM);

/**
 * Aktif sekmenin indeksi — bulunamazsa −1.
 * Kök "/" tam eşleşme ister; yoksa her yol Özet'i aktif gösterirdi.
 */
export function aktifSekmeIndeksi(
  yol: string,
  sekmeler: readonly Sekme[] = gorunenSekmeler,
): number {
  return sekmeler.findIndex(({ href }) => (href === "/" ? yol === "/" : yol.startsWith(href)));
}

export interface AyarSatiri {
  href: string;
  etiket: string;
  /** Satırın altındaki açıklama — ne yaptığı bir bakışta anlaşılsın */
  aciklama?: string;
  ikon: IkonAdi;
  tile: string;
  gelir: Surum;
  /** Yalnızca yöneticiye görünür. Yetkisize 404 döner — 403 değil (site-haritasi §3) */
  yoneticiye?: true;
}

/** Ayarlar hub'ının bölümleri — inset grouped liste. */
export const AYAR_BOLUMLERI: ReadonlyArray<{
  baslik: string;
  satirlar: readonly AyarSatiri[];
}> = [
  {
    baslik: "Veriler",
    satirlar: [
      {
        href: "/ayarlar/hesaplar",
        etiket: "Hesaplar",
        aciklama: "Ekle, düzenle, arşivle",
        ikon: "bank",
        tile: "var(--blue-aksiyon)",
        gelir: 0,
      },
      {
        href: "/ayarlar/enstrumanlar",
        etiket: "Enstrümanlar",
        aciklama: "Takip edilen semboller ve fiyat kaynakları",
        ikon: "list",
        tile: "var(--indigo)",
        gelir: 0,
      },
      {
        href: "/ayarlar/fiyatlar",
        etiket: "Fiyatlar",
        aciklama: "Manuel giriş ve geçmiş veri boşlukları",
        ikon: "coins",
        tile: "var(--orange-metin)",
        gelir: 0,
      },
      {
        href: "/ayarlar/kategoriler",
        etiket: "Kategoriler",
        aciklama: "Gelir ve gider kategorileri",
        ikon: "chart-histogram",
        tile: "var(--green-metin)",
        /*
         * V1'den V0'a çekildi (2026-08-08): Gelir/Gider "Ekle" modalına girdi
         * ve `islem-ekle-sheet` kategori çipi gösteriyor. Seçebildiği listeyi
         * yönetemeyen bir kullanıcı bırakmak tutarsız olurdu.
         */
        gelir: 0,
      },
    ],
  },
  {
    baslik: "Uygulama",
    satirlar: [
      {
        href: "/ayarlar/ozet",
        etiket: "Özet düzeni",
        aciklama: "Widget kartlarının sırası",
        /*
         * İkon ve tile, Özet sekmesinin kendi değerleriyle birebir aynı
         * (`SEKMELER[0]`): Özet'i yapılandıran satırın Özet'in rengini taşıması,
         * kullanıcının hangi ekranı düzenlediğini okumadan anlamasını sağlıyor.
         * Ayarlar satırının sekmeyle aynı ikonu taşımasındaki gerekçenin aynısı.
         */
        ikon: "home",
        tile: "var(--blue-aksiyon)",
        gelir: 0,
      },
      {
        href: "/ayarlar/veri",
        etiket: "Veri",
        aciklama: "Tam export, veri tazeliği, cron durumu",
        ikon: "database",
        tile: "#636366",
        gelir: 0,
      },
      {
        href: "/ayarlar/guvenlik",
        etiket: "Güvenlik",
        aciklama: "Şifreni değiştir, açık oturumlar",
        ikon: "shield-check",
        tile: "var(--green-metin)",
        gelir: 0,
      },
    ],
  },
  {
    baslik: "Yönetim",
    satirlar: [
      {
        href: "/ayarlar/kullanicilar",
        etiket: "Kullanıcılar",
        aciklama: "Alt kullanıcı aç, şifre ata, pasifleştir",
        ikon: "users",
        tile: "var(--red-metin)",
        gelir: 0,
        yoneticiye: true,
      },
    ],
  },
];

/** Sürüm ve role göre süzülmüş ayar bölümleri; boş kalan bölüm hiç dönmez. */
export function gorunenAyarBolumleri(rol: "admin" | "kullanici") {
  return AYAR_BOLUMLERI.map((bolum) => ({
    ...bolum,
    satirlar: bolum.satirlar.filter((s) => s.gelir <= SURUM && (!s.yoneticiye || rol === "admin")),
  })).filter((bolum) => bolum.satirlar.length > 0);
}

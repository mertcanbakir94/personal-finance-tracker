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

/** Yayınlanmış sürüm. V0'da görünen: 2 sekme + profil ikonu + ayrık aksiyon butonu. */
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
}

/**
 * Sekmeler — HIG: 5 veya daha az, etiket zorunlu, tek kelime tercih edilir.
 * ⚠️ **Ayarlar burada YOK.** Hiçbir zaman sekme olmaz; mobilde NavBar sağ
 * üstteki profil ikonunda, masaüstünde sidebar'ın ayrı bölümünde durur.
 */
export const SEKMELER: readonly Sekme[] = [
  { href: "/", etiket: "Özet", ikon: "home", gelir: 0, tile: "var(--blue-aksiyon)" },
  { href: "/portfoy", etiket: "Portföy", ikon: "chart-pie", gelir: 0, tile: "var(--indigo)" },
  {
    href: "/islemler",
    etiket: "İşlemler",
    ikon: "exchange",
    gelir: 1,
    tile: "var(--orange-metin)",
  },
  { href: "/butce", etiket: "Bütçe", ikon: "wallet", gelir: 2, tile: "var(--green-metin)" },
];

export const gorunenSekmeler: readonly Sekme[] = SEKMELER.filter((s) => s.gelir <= SURUM);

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

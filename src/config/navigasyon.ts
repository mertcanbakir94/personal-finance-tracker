import type { IkonAdi } from "@/components/ikon";

/** Single source for the navigation. */
export type Surum = 0 | 1 | 2;

export const SURUM: Surum = 0;

export interface Sekme {
  href: string;
  etiket: string;
  ikon: IkonAdi;
  gelir: Surum;
  tile: string;
  yalnizTabBar?: true;
}

export const SEKMELER: readonly Sekme[] = [
  { href: "/", etiket: "Özet", ikon: "home", gelir: 0, tile: "var(--blue-aksiyon)" },
  { href: "/portfoy", etiket: "Portföy", ikon: "chart-pie", gelir: 0, tile: "var(--indigo)" },
  { href: "/cuzdan", etiket: "Cüzdan", ikon: "wallet", gelir: 0, tile: "var(--green-metin)" },
  { href: "/butce", etiket: "Bütçe", ikon: "piggy-bank", gelir: 2, tile: "var(--orange-metin)" },
  {
    href: "/ayarlar",
    etiket: "Ayarlar",
    ikon: "settings",
    gelir: 0,
    tile: "#636366",
    yalnizTabBar: true,
  },
];

export const gorunenSekmeler: readonly Sekme[] = SEKMELER.filter(
  (s) => s.gelir <= SURUM && !s.yalnizTabBar,
);

/** Mobile tab bar items, with settings last. */
export const gorunenTabSekmeleri: readonly Sekme[] = SEKMELER.filter((s) => s.gelir <= SURUM);

export function aktifSekmeIndeksi(
  yol: string,
  sekmeler: readonly Sekme[] = gorunenSekmeler,
): number {
  return sekmeler.findIndex(({ href }) => (href === "/" ? yol === "/" : yol.startsWith(href)));
}

export interface AyarSatiri {
  href: string;
  etiket: string;
  aciklama?: string;
  ikon: IkonAdi;
  tile: string;
  gelir: Surum;
  yoneticiye?: true;
}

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

export function gorunenAyarBolumleri(rol: "admin" | "kullanici") {
  return AYAR_BOLUMLERI.map((bolum) => ({
    ...bolum,
    satirlar: bolum.satirlar.filter((s) => s.gelir <= SURUM && (!s.yoneticiye || rol === "admin")),
  })).filter((bolum) => bolum.satirlar.length > 0);
}

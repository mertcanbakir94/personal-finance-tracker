import type { IkonAdi } from "@/components/ikon";

/** Registry of the summary widgets and their order. */

export type OzetWidgetId =
  | "net-servet"
  | "piyasa"
  | "varlik-dagilimi"
  | "ayristirma"
  | "reel-getiri"
  | "hesaplar"
  | "pozisyonlar"
  | "tazelik";

export interface OzetWidget {
  id: OzetWidgetId;
  ad: string;
  aciklama: string;
  ikon: IkonAdi;
  tile: string;
  bosBaslik: string;
  bosAciklama: string;
  tamGenislik?: true;
  gizli?: true;
}

export const OZET_WIDGETLARI: readonly OzetWidget[] = [
  {
    id: "net-servet",
    ad: "Net servet",
    aciklama: "Toplam servet, delta ve zaman aralığı",
    ikon: "chart-line-up",
    tile: "var(--blue-aksiyon)",
    bosBaslik: "Henüz hesap eklemedin",
    bosAciklama: "İlk hesabını ekle; net servetin ve aylık değişimi burada görünmeye başlasın.",
  },
  {
    id: "piyasa",
    ad: "Piyasa",
    aciklama: "Kur, gram altın ve endeks kotasyonları",
    ikon: "coins",
    tile: "var(--orange-metin)",
    bosBaslik: "Piyasa verisi gelmedi",
    bosAciklama:
      "Kur ve altın fiyatları dış kaynaktan çekilir. Bağlantı döndüğünde kart kendiliğinden dolar.",
  },
  {
    id: "varlik-dagilimi",
    ad: "Varlık dağılımı",
    aciklama: "Hangi sepette ne kadar var",
    ikon: "chart-pie",
    tile: "var(--indigo)",
    bosBaslik: "Dağılım için varlık gerekiyor",
    bosAciklama: "Yatırım hesaplarını ekledikçe hangi sepette ne kadar durduğun buraya çıkar.",
  },
  {
    id: "ayristirma",
    ad: "Kur ayrıştırması",
    aciklama: "Bu artış gerçek mi, kur mu",
    ikon: "exchange",
    tile: "var(--orange)",
    bosBaslik: "Ayrıştırma için geçmiş gerekiyor",
    bosAciklama:
      "Artışın ne kadarı kur, ne kadarı gerçek birikim — bunu ayırmak için en az iki aylık kayıt gerekiyor.",
  },
  {
    id: "reel-getiri",
    ad: "Reel getiri",
    aciklama: "TÜFE ile düzeltilmiş nominal getiri",
    ikon: "arrow-trend-up",
    tile: "var(--green-metin)",
    bosBaslik: "Reel getiri için geçmiş gerekiyor",
    bosAciklama: "Getirini TÜFE ile düzeltmek için en az iki aylık kayıt biriktirmen gerekiyor.",
    gizli: true,
  },
  {
    id: "hesaplar",
    ad: "Hesaplar",
    aciklama: "Bakiye listesi ve mini trendler",
    ikon: "bank",
    tile: "var(--blue-aksiyon)",
    bosBaslik: "Henüz hesap yok",
    bosAciklama:
      "Cüzdan, yatırım ya da kredi kartı ekle; bakiyeler ve aylık değişimleri burada listelenir.",
  },
  {
    id: "pozisyonlar",
    ad: "Pozisyonlar",
    aciklama: "Portföydeki enstrümanlar ve K/Z",
    ikon: "chart-histogram",
    tile: "var(--indigo)",
    bosBaslik: "Henüz pozisyon yok",
    bosAciklama: "İlk yatırımını eklediğinde maliyetin ve kâr-zararın burada görünür.",
  },
  {
    id: "tazelik",
    ad: "Veri tazeliği",
    aciklama: "Varlık sınıfı başına fiyat tarihi",
    ikon: "clock",
    tile: "#636366",
    tamGenislik: true,
    bosBaslik: "İzlenen fiyat yok",
    bosAciklama:
      "Bir yatırım eklediğinde her varlık sınıfının fiyat tarihi burada ayrı ayrı takip edilir.",
  },
];

export const GORUNEN_WIDGETLAR: readonly OzetWidget[] = OZET_WIDGETLARI.filter((w) => !w.gizli);

export const VARSAYILAN_SIRA: readonly OzetWidgetId[] = GORUNEN_WIDGETLAR.map((w) => w.id);

export const SIRA_COOKIE = "ozet-sirasi";

export const SIRA_COOKIE_OMRU = 60 * 60 * 24 * 365;

const GECERLI = new Set<string>(VARSAYILAN_SIRA);

export function siraCoz(ham: string | null | undefined): OzetWidgetId[] {
  const gelen = (ham ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter((p): p is OzetWidgetId => GECERLI.has(p));

  const sonuc: OzetWidgetId[] = [];
  for (const id of gelen) if (!sonuc.includes(id)) sonuc.push(id);
  for (const id of VARSAYILAN_SIRA) if (!sonuc.includes(id)) sonuc.push(id);
  return sonuc;
}

export const siraKodla = (sira: readonly OzetWidgetId[]): string => sira.join(",");

export function widgetTanimi(id: OzetWidgetId): OzetWidget {
  const bulunan = OZET_WIDGETLARI.find((w) => w.id === id);
  if (!bulunan) throw new Error(`Bilinmeyen widget: ${id}`);
  return bulunan;
}

export const varsayilanMi = (sira: readonly OzetWidgetId[]): boolean =>
  sira.length === VARSAYILAN_SIRA.length && sira.every((id, i) => id === VARSAYILAN_SIRA[i]);

/**
 * Yatırım yazma sözleşmesi.
 *
 * Ayrı dosya, çünkü `actions.ts` `"use server"` ile başlıyor: oradaki her
 * export istemciden çağrılabilen bir uç hâline gelir. Tipler ve sabitler
 * orada duramaz (`features/hesaplar/tipler.ts` ile aynı gerekçe).
 */

/** Enstrüman olarak modellenen ve fiyatı çekilebilen sınıflar. */
export type YatirimSinifi = "bist_hisse" | "tefas_fon";

/**
 * Formun sunduğu işlemler.
 *
 * Şemadaki `yatirim_islem_tipi` daha geniş (bedelsiz, bedelli, split,
 * fon_birlesme). Onlar kurumsal aksiyon ve girişlerin ~%1'i; yeri bu form
 * değil, `/portfoy/[sembol]` detayındaki kurumsal aksiyon akışı.
 */
export type YatirimIslemi = "alis" | "satis" | "temettu";

export interface YatirimGirdisi {
  hesapId: string;
  sembol: string;
  sinif: YatirimSinifi;
  islem: YatirimIslemi;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /**
   * Adet — kesirli olabilir (fon payı). Temettüde kullanılmaz.
   * Metin olarak taşınıyor: `Number` dönüşümü tek yerde, sunucuda yapılıyor.
   */
  miktarMetni: string;
  /**
   * Alış/satışta BİRİM fiyat, temettüde ELE GEÇEN toplam — kuruş, yalnızca
   * rakam. İstemci `paraKurusa()` ile çeviriyor; sunucu biçimlenmiş metne
   * güvenmiyor (`hesaplar/tipler.ts › kurusMetni` deseni).
   */
  kurusMetni: string;
  notMetni?: string;
}

export interface EylemSonucu {
  hata?: string;
}

/** Yatırım kaydedilebilecek hesap — `hisse` ya da `yatirim_fonu` tipinde. */
export interface YatirimHesabi {
  id: string;
  ad: string;
  tip: string;
}

/**
 * Yeni yatırım hesabına önerilen ad.
 *
 * Akış içinde hesap açarken kullanıcıyı boş bir alanla karşılamak, asıl işi
 * (yatırım eklemek) yapmaya gelmiş birine ikinci bir form doldurtmak demek.
 * Öneri dolu geliyor, isteyen değiştiriyor.
 */
export const VARSAYILAN_HESAP_ADI: Record<YatirimSinifi, string> = {
  bist_hisse: "Hisse hesabım",
  tefas_fon: "Fon hesabım",
};

/** `yatirim_islemleri.not_metni` üst sınırı — serbest metin, sınırsız değil. */
export const EN_UZUN_NOT = 280;

/**
 * Adet üst sınırı.
 *
 * Nakit tutarı `miktar × birim_fiyat` ile hesaplanıyor; ikisi de üst sınırsız
 * olsaydı çarpım `Number`ın güvenli tamsayı aralığını aşar ve tutar sessizce
 * yanlış yazılırdı. 1 milyar adet gerçek bir portföy için fazlasıyla geniş.
 */
export const EN_FAZLA_MIKTAR = 1_000_000_000;

/** Şemadaki `miktar_delta numeric(20,8)` ile aynı çözünürlük. */
export const MIKTAR_ONDALIK = 8;

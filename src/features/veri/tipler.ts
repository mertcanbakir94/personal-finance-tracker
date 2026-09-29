/**
 * Veri sıfırlama ve dışa aktarım — sayım, sonuç ve tablo tipleri.
 *
 * İstemci de bu dosyayı alıyor (`sifirla-karti.tsx`, `disa-aktar-karti.tsx`):
 * sunucuya ait hiçbir şey import etmiyor ve etmemeli.
 *
 * Ayrı bir `features/veri` klasörü var çünkü sıfırlama tek bir tablonun işi
 * değil: hesapları, bakiye serisini ve yatırım defterini birlikte ilgilendiren
 * bir ekran eylemi. `features/hesaplar`a konsaydı adı yalan söylerdi.
 */

/**
 * Silinecek satır sayıları — onay kutusunda GÖSTERİLİYOR.
 *
 * 🔴 Sayılar onayın kendisi kadar önemli. "Emin misin?" tek başına hiçbir şey
 * anlatmıyor; kullanıcı neyi kaybedeceğini ancak "3 hesap · 12 bakiye kaydı"
 * yazınca biliyor. Aynı gerekçe `form/lot-eylem-sheet.tsx`teki silme onayında
 * da yazılı: "Somut sonuç yazılıyor".
 *
 * Sayım sunucuda, sayfa çizilirken yapılıyor — onay kutusu açılınca ikinci bir
 * gidiş dönüş beklemek gerekmiyor.
 */
export interface SifirlamaOzeti {
  hesap: number;
  /**
   * Gelir/gider kaydı (`islemler`). Sonradan eklendi (29 Eyl 2026): sayım
   * işlemleri görmüyordu ama `hesaplar` cascade'i onları da siliyordu — onay
   * kutusu kaybedilecek en kalabalık kalemi saymadan "emin misin" diyordu.
   */
  islem: number;
  bakiyeKaydi: number;
  yatirimIslemi: number;
}

/** Özetteki sayıların toplamı — "silinecek bir şey var mı" sorusunun cevabı. */
export const sifirlanacakSatir = (ozet: SifirlamaOzeti): number =>
  ozet.hesap + ozet.islem + ozet.bakiyeKaydi + ozet.yatirimIslemi;

/**
 * Dışa aktarılan tablolar — CSV'de her biri ayrı dosya.
 *
 * 🔴 NEDEN TABLO BAŞINA BİR CSV. CSV tek bir tablo taşır; beş tabloyu tek
 * dosyaya koymanın iki yolu da kötü: bölümlü CSV hiçbir içe aktarıcıda
 * açılmıyor, tek bir "hareketler" tablosu ise anlamı farklı kolonları
 * (işlem tutarı her zaman pozitif, yatırım `nakit_delta`sı işaretli, bakiye
 * kaydı bir DURUM) aynı sütuna karıştırıyor. ZIP bağımlılık istiyor. Bütün
 * veri tek dosyada lazımsa o JSON.
 *
 * Sıra kullanım sıklığına göre: en çok aranan işlem listesi en üstte.
 */
export const DISA_TABLOLAR = [
  "islemler",
  "bakiye_snapshotlari",
  "hesaplar",
  "yatirim_islemleri",
  "kredi_karti_detay",
] as const;

export type DisaTablo = (typeof DISA_TABLOLAR)[number];

/** Arayüzdeki ad ve indirilen dosyanın adı. */
export const DISA_TABLO_BILGISI: Record<DisaTablo, { etiket: string; dosya: string }> = {
  islemler: { etiket: "İşlemler", dosya: "islemler" },
  bakiye_snapshotlari: { etiket: "Bakiye geçmişi", dosya: "bakiye-gecmisi" },
  hesaplar: { etiket: "Hesaplar", dosya: "hesaplar" },
  yatirim_islemleri: { etiket: "Yatırım işlemleri", dosya: "yatirim-islemleri" },
  kredi_karti_detay: { etiket: "Kredi kartları", dosya: "kredi-kartlari" },
};

/** URL'den gelen metin bir dışa aktarım tablosu mu — route'un kapısı. */
export const disaTabloMu = (deger: string | null): deger is DisaTablo =>
  (DISA_TABLOLAR as readonly string[]).includes(deger ?? "");

/**
 * Eylem sonucu. `features/hesaplar/tipler.ts › EylemSonucu` ile aynı şekil —
 * bilerek kopyalandı, iki özellik birbirinin tipine bağlanmasın.
 */
export interface SifirlamaSonucu {
  hata?: string;
}

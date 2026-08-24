/**
 * Veri sıfırlama — sayım ve sonuç tipleri.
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
  bakiyeKaydi: number;
  yatirimIslemi: number;
}

/** Özetteki üç sayının toplamı — "silinecek bir şey var mı" sorusunun cevabı. */
export const sifirlanacakSatir = (ozet: SifirlamaOzeti): number =>
  ozet.hesap + ozet.bakiyeKaydi + ozet.yatirimIslemi;

/**
 * Eylem sonucu. `features/hesaplar/tipler.ts › EylemSonucu` ile aynı şekil —
 * bilerek kopyalandı, iki özellik birbirinin tipine bağlanmasın.
 */
export interface SifirlamaSonucu {
  hata?: string;
}

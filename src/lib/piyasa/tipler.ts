/**
 * Piyasa panosunun tipleri ve türetilmiş değerleri.
 *
 * Veri artık sentetik değil, canlı kaynaklardan geliyor (`kaynaklar.ts`).
 * Tipler ayrı dosyada çünkü hem sunucu tarafı (route handler) hem istemci
 * tarafı (kart) bunları okuyor; adaptörleri istemciye taşımanın anlamı yok.
 */

/** Değerin hangi birimde okunacağı. */
export type PiyasaBicimi = "try" | "usd" | "endeks";

export interface PiyasaKalemi {
  anahtar: string;
  /** Kullanıcının aradığı etiket — "USD/TRY", "BIST 100" */
  sembol: string;
  /** Uzun ad; sembol yetmediğinde ekran okuyucuya gider */
  ad: string;
  bicim: PiyasaBicimi;
  /**
   * `null` = fiyat çekilemedi. **0 YAZMA** — sıfır "bedava" demektir.
   *
   * Bu teorik bir kaygı değil: Truncgil'in `ONS` alanı gerçekten `0` dönüyor
   * (9 Ağu 2026'da ölçüldü). Ham değeri olduğu gibi geçiren bir adaptör
   * ekrana "0,00 $" basardı.
   */
  deger: number | null;
  /**
   * Günlük değişim ORANI (0,0259 = %2,59); `null` = kaynak vermiyor.
   *
   * 🔴 `null` ile `0` FARKLI: sıfır "gün başından beri değişmedi", null ise
   * "bilmiyoruz". Spot altın kaynağı değişim alanı taşımıyor, o yüzden orada
   * hiçbir delta gösterilmiyor — 0 yazmak "sabit kaldı" yalanı olurdu.
   */
  degisimOrani: number | null;
  /*
   * ⚠️ Geçmiş seri alanı YOK. Kullandığımız canlı kaynakların hiçbiri tarihsel
   * veri vermiyor; her satıra `[]` koyup sparkline çizmeye çalışmak hiç
   * boyanmayan bir bileşen bırakırdı. Faz 2'de `fiyatlar` tablosu dolunca
   * seri buraya geri gelecek — o zaman gerçek veriyle.
   */
  /** Kotasyonun ait olduğu an (ISO); `null` = hiç alınamadı */
  fiyatZamani: string | null;
  /**
   * Fiyatın nereden geldiği. Kullanıcıya gösterilir — "otomatik" demek
   * yetmez: rakam yanlışsa hangi kaynağı sorgulayacağını bilmesi gerekir.
   *
   * ⚠️ Araştırma notu (`01-arastirma/teknik/…:262`): resmî (TCMB) ve serbest
   * piyasa kurunu KARIŞTIRMA. Bu pano baştan sona serbest piyasa; tek
   * istisna spot altın ve o da ayrıca etiketli.
   */
  kaynak: string;
  /** Not metni — rozete sığmayan açıklama, araç ipucuna gider */
  not?: string;
  /**
   * Notun tonu. Kart bunu TAHMİN ETMEZ, adaptör söyler.
   *
   * Önce ton `deger`/`degisimOrani` boşluğundan çıkarılıyordu; spot altın
   * ikisini de taşıdığı hâlde açıklama notu olduğu için "uyarı" tonunda
   * çıkıyor, çalışan bir satır arızalı görünüyordu. Notun neden yazıldığını
   * yalnızca onu yazan yer bilir.
   */
  notTonu?: "bilgi" | "uyari" | "hata";
}

/** Panonun tamamı + çekim anı. Route handler bunu döndürür. */
export interface PiyasaSonucu {
  kalemler: readonly PiyasaKalemi[];
  /** Sunucunun kaynaklara gittiği an (ISO) */
  alindi: string;
}

/**
 * Panonun bütününün tazeliği = EN ESKİ kotasyonun zamanı.
 *
 * En yenisini göstermek yanıltıcı olurdu: bir kalem 10 dakika önce, diğeri üç
 * gün önce güncellendiyse pano üç gün eskidir. Hiçbiri alınamadıysa `null`.
 */
export function panoTazeligi(kalemler: readonly PiyasaKalemi[]): string | null {
  const zamanlar = kalemler.map((k) => k.fiyatZamani).filter((z): z is string => z !== null);
  if (zamanlar.length === 0) return null;
  return zamanlar.reduce((enEski, z) => (new Date(z) < new Date(enEski) ? z : enEski));
}

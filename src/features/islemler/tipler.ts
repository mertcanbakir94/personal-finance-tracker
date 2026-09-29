import type { IslemTipi } from "@/config/taksonomi";

/**
 * Gelir/gider işlemi — yazma girdisi ve sonucu.
 *
 * 🔴 `user_id` BURADA YOK ve olmamalı. Değer `oturumProfili()`den geliyor
 * (`features/hesaplar/actions.ts` ile aynı kural): istemciden alınsaydı bir
 * kullanıcı başkasının kimliğiyle satır yazmayı deneyebilirdi. RLS bunu
 * reddederdi ama sunulmaması gereken bir yüzey açmış olurduk.
 */

/** Giderde zorunlu, gelirde anlamsız — şemadaki `check` kısıtının ikizi. */
export type OdemeYontemi = "nakit" | "kredi_karti";

export interface IslemGirdisi {
  tip: IslemTipi;
  /** `lib/ornek-veri.ts › kategoriler` kimliği, ör. `k-market`. */
  kategoriId: string;
  /** Paranın girdiği ya da çıktığı hesap. */
  hesapId: string;
  /**
   * Tutar KURUŞ ve metin.
   *
   * 🔴 `bigint` DEĞİL: Server Action sınırından `bigint` geçemiyor (JSON'a
   * serileştirilemiyor). `number`a çevirmek de istenmiyor — metin geçip
   * sunucuda doğrulamak hassasiyeti hiçbir noktada kayan noktadan geçirmiyor.
   * `features/hesaplar/actions.ts › kurusCoz` ile aynı desen.
   */
  kurusMetni: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** Yalnızca gider için; gelirde verilmez. */
  odemeYontemi?: OdemeYontemi;
  /**
   * Tekrar günü — `"1"`…`"31"` ya da `SON_GUN` (`"son"`); verilmezse
   * tekrarlamaz.
   *
   * 🔴 `number` DEĞİL, bilerek. "Ayın son günü" bir sayı değil; aya göre
   * 28/29/30/31'e kayan bir kural. Bir ara `number`dı ve çağıranlar
   * `Number("son")` gönderiyordu — sonuç `NaN`, doğrulama da onu geçiriyordu
   * (`NaN < 1` ve `NaN > 31` İKİSİ DE false) ve kayıt insert hatasına
   * düşüyordu. Tip artık arayüzün kendi değer kümesiyle aynı: dönüşüm yok,
   * dönüşüm hatası da yok.
   */
  tekrarGunu?: string;
  not?: string;
}

/**
 * Eylem sonucu. `features/hesaplar/tipler.ts › EylemSonucu` ile aynı şekil —
 * bilerek kopyalandı, iki özellik birbirinin tipine bağlanmasın.
 */
export interface IslemSonucu {
  hata?: string;
  /*
   * ⛔ `uyari` KALDIRILDI (29 Eyl 2026). Tek üreticisi "geçmiş tarihli kayıt
   * bugünkü bakiyeyi değiştirmedi" bildirimiydi; hareket artık sonraki
   * snapshot'ları da kaydırdığı için o durum ortadan kalktı
   * (`lib/bakiye-defteri.ts`). Hatanın kendisini açıklayan bir bildirim,
   * hatanın düzeltilmesinin yerine geçmemeli.
   */
}

/**
 * Hesap detayındaki işlem listesinin satırı — sınırdan geçen DTO.
 *
 * Tutar string kuruş (`features/hesaplar/tipler.ts` başındaki gerekçe: bigint
 * RSC sınırından geçmiyor) ve İŞARETSİZ — yön `tip`te, şemadaki gibi.
 */
export interface IslemKaydi {
  id: string;
  tip: IslemTipi;
  /** `lib/ornek-veri.ts › kategoriler` kimliği */
  kategoriId: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  tutarKurus: string;
  odemeYontemi: OdemeYontemi | null;
  /** `"1"`…`"31"` ya da `"son"`; tekrarlamıyorsa `null` */
  tekrarGunu: string | null;
  not: string | null;
}

/** `islemler.not_metni` üst sınırı — serbest metin, sınırsız değil. */
export const EN_UZUN_NOT = 280;

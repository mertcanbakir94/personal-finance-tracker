/**
 * Katalog arama tipleri — istemci ve sunucu ORTAK sözleşmesi.
 *
 * 🔴 NEDEN AYRI DOSYA: `katalog-ara.ts` `"use client"` taşıyor; sunucudaki
 *    route handler ondan tip alamaz. Tipleri tarafsız bir dosyada tutmak,
 *    ikisinin aynı şekli konuştuğunu derleme anında garanti eder.
 */

export type KatalogSinifi = "bist_hisse" | "tefas_fon";

export interface KatalogSonucu {
  sembol: string;
  ad: string;
  /** 'hisse' | 'YAT' | 'EMK' | 'BYF' | 'GYF' */
  tur: string;
}

/** Kullanıcıya gösterilen sonuç sayısı. Uzun liste seçimi kolaylaştırmıyor. */
export const SONUC_SINIRI = 8;

/** Sıralama için çekilen aday sayısı — sınırdan fazlası bilerek alınıyor. */
export const ADAY_SINIRI = 40;

const SINIFLAR: readonly string[] = ["bist_hisse", "tefas_fon"];

/**
 * Dış dünyadan gelen `sinif` parametresini doğrular.
 *
 * Route handler'a sorgu dizesiyle ne gelirse gelsin doğrudan veritabanına
 * geçirilmez: `sinif` bir enum kolonu, geçersiz değer Postgres hatası üretir
 * ve dönen mesaj şema bilgisi sızdırabilir.
 */
export function katalogSinifiMi(deger: unknown): deger is KatalogSinifi {
  return typeof deger === "string" && SINIFLAR.includes(deger);
}

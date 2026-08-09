/**
 * Kullanıcı yönetiminin paylaşılan tipleri ve kuralları.
 *
 * Ayrı dosya, çünkü `actions.ts` `"use server"` ile başlıyor: oradaki her export
 * bir uzak çağrı yüzeyi hâline geliyor. Tipler ve sabitler o yüzeyin parçası
 * değil; istemci bunları buradan alıyor, `actions.ts`'e hiç dokunmadan.
 */

export interface YonetilenKullanici {
  id: string;
  kullaniciAdi: string;
  ad: string | null;
  rol: "admin" | "kullanici";
  aktif: boolean;
  /** ISO 8601; hiç giriş yapılmadıysa `null`. `auth.users.last_sign_in_at`. */
  sonGiris: string | null;
  /** Oturumdaki yöneticinin kendisi mi — kendine uygulanamayacak eylemler var. */
  benMiyim: boolean;
}

export interface EylemSonucu {
  hata?: string;
}

/** Yeni kullanıcı ya da şifre atama sonucu — şifre YALNIZCA burada döner. */
export interface SifreSonucu extends EylemSonucu {
  sifre?: string;
}

/**
 * Kullanıcı adı kuralı — `profiller.kullanici_adi` CHECK kısıtıyla birebir aynı
 * (`20260808120000_profiller.sql`).
 *
 * İstemci de aynı ifadeyi kullanıyor ki yazarken anında geri bildirim
 * verilebilsin; doğrulama yine de sunucuda TEKRAR yapılıyor — istemci kontrolü
 * kolaylıktır, kapı değil.
 */
export const KULLANICI_ADI_DESENI = /^[a-z0-9_]{3,32}$/;

/** NIST 800-63B: uzunluk zorunlu, kompozisyon kuralı yok (akış dokümanı §8). */
export const EN_AZ_SIFRE = 12;

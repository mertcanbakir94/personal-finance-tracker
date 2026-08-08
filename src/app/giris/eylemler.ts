"use server";

import { z } from "zod";

/**
 * Giriş — Server Action.
 *
 * ⚠️ TEK hata mesajı (AGENTS): "böyle bir kullanıcı yok" denmez, çünkü bu
 * kullanıcı adı sayımına (enumeration) açık kapı bırakır. Kullanıcı adı biçimi
 * hatalı da olsa, şifre yanlış da olsa, hesap hiç yoksa da aynı cümle döner.
 * Biçim uyarısını tarayıcı `pattern`/`required` ile zaten veriyor; sunucu
 * yalnızca sonucu bildirir.
 */
const HATA_MESAJI = "Kullanıcı adı veya şifre hatalı";

/** Kullanıcı adı kuralı `giris-ve-kullanici-yonetimi.md` §profiller ile birebir. */
const girisSemasi = z.object({
  kullaniciAdi: z.string().regex(/^[a-z0-9_]{3,32}$/, HATA_MESAJI),
  sifre: z.string().min(1, HATA_MESAJI),
});

export interface GirisDurumu {
  hata?: string;
}

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const sonuc = girisSemasi.safeParse({
    kullaniciAdi: form.get("kullaniciAdi"),
    sifre: form.get("sifre"),
  });

  if (!sonuc.success) return { hata: HATA_MESAJI };

  /*
   * TODO(auth): supabaseSunucu().auth.signInWithPassword(...) ve başarıda
   * redirect(donus ?? "/").
   *
   * `email` istemciden GELMEZ — kullanıcı adına sabit alan adı eklenerek
   * sunucuda üretilir (giris-ve-kullanici-yonetimi.md §75: sentetik iç
   * e-posta). Eşlemeyi okuyan public bir RPC bilinçli olarak reddedilmişti.
   *
   * Oturum çerezi, middleware koruması ve `?donus=` yönlendirmesi bu akışın
   * parçası ve hiçbiri henüz kurulmadı; `cikisYap` da aynı durumda. Form şu an
   * yalnızca doğrulama yapıp hata yolunu çalıştırıyor.
   */
  return { hata: HATA_MESAJI };
}

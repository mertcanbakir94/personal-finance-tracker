"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { SIRA_COOKIE, SIRA_COOKIE_OMRU, siraCoz, siraKodla } from "@/config/ozet-widgetlari";
import { oturumProfili } from "@/lib/kimlik";

/**
 * Özet widget sırasını kalıcılaştırır.
 *
 * 🔴 Tercih ÇEREZDE, localStorage'da değil. Tema ve avatar localStorage'ta,
 * çünkü onları `<html>`e yazan bloklayıcı bir betik var; sıra ise ekranın
 * KENDİ YAPISI — sunucu ilk HTML'i doğru sırayla üretmek zorunda. localStorage
 * sunucudan okunamadığı için Özet önce varsayılan sırayla çizilir, mount'tan
 * sonra kartlar yer değiştirirdi: tam anlamıyla layout kayması (CLS).
 *
 * 🔴 İlk satır oturum kontrolü (AGENTS §9). Çerez finansal veri taşımıyor ama
 * oturumsuz bir isteğin kullanıcının ekran düzenini değiştirebilmesi için de
 * bir sebep yok.
 *
 * 🔴 Gelen dizi `siraCoz()`ten geçiyor: istemciden gelen metne güvenilmez.
 * Çerezde her zaman geçerli ve TAM bir dizilim duruyor, bozuk bir değer Özet'i
 * eksik açamıyor.
 *
 * ⚠️ Faz 2: `profiller.ozet_sirasi` kolonuna taşınacak — o zaman tercih cihaz
 * değil kullanıcı başına olur. Doğrulama mantığı aynen kullanılabilir.
 */
export async function siraKaydet(sira: string[]): Promise<void> {
  const profil = await oturumProfili();
  if (!profil) return;

  const temiz = siraCoz(sira.join(","));
  const kavanoz = await cookies();
  kavanoz.set(SIRA_COOKIE, siraKodla(temiz), {
    path: "/",
    maxAge: SIRA_COOKIE_OMRU,
    sameSite: "lax",
    /* Yalnızca sunucu okuyor; istemcinin bu değere erişmesi gerekmiyor. */
    httpOnly: true,
  });

  /*
   * Özet dinamik render ediliyor ama Next istemci tarafında yönlendirici
   * önbelleği tutuyor: yeniden doğrulanmazsa kullanıcı Ayarlar'dan Özet'e
   * geçtiğinde eski sırayı görürdü.
   */
  revalidatePath("/");
}

/**
 * Varsayılana dön — çerezi SİLER, varsayılan sırayı çereze yazmaz.
 *
 * Varsayılanı yazmak onu kullanıcının açık tercihi hâline getirirdi; ileride
 * varsayılan sıra değişirse bu kullanıcı eskisinde donup kalırdı. Çerez yokken
 * `siraCoz(undefined)` zaten güncel varsayılanı döndürüyor.
 */
export async function varsayilanaDon(): Promise<void> {
  const profil = await oturumProfili();
  if (!profil) return;

  const kavanoz = await cookies();
  kavanoz.delete(SIRA_COOKIE);
  revalidatePath("/");
}

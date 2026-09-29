"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { sentetikEposta } from "@/lib/kimlik";
import { supabaseSunucu } from "@/lib/supabase/server";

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
  // Açık yönlendirme (open redirect) kapalı: yalnızca tek eğik çizgiyle
  // başlayan iç yollar kabul edilir. "//evil.com" ve "https://…" elenir.
  donus: z
    .string()
    .regex(/^\/(?!\/)[\w\-/?=&.]*$/)
    .optional()
    .catch(undefined),
});

export interface GirisDurumu {
  hata?: string;
}

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const sonuc = girisSemasi.safeParse({
    kullaniciAdi: form.get("kullaniciAdi"),
    sifre: form.get("sifre"),
    donus: form.get("donus") ?? undefined,
  });

  if (!sonuc.success) return { hata: HATA_MESAJI };

  /*
   * Hız sınırı Supabase'e gitmeden ÖNCE: sunucudan çıkan istekler Vercel'in
   * IP'sini taşıdığı için Supabase'in kendi freni saldırganı ayırt edemiyor —
   * gerçek istemci IP'si yalnızca burada, x-forwarded-for'da var.
   * Mesaj spec'ten: giris-ve-kullanici-yonetimi.md §hata-sözlüğü.
   */
  const istemciIp = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "bilinmeyen";
  if (hizSiniriAsildi(`${istemciIp}|${sonuc.data.kullaniciAdi}`)) {
    console.error(`[giris] hiz siniri — kullanici: ${sonuc.data.kullaniciAdi}, ip: ${istemciIp}`);
    return { hata: "Çok fazla deneme yapıldı. 1 dakika sonra tekrar dene." };
  }

  const supabase = await supabaseSunucu();
  const { data, error } = await supabase.auth.signInWithPassword({
    // ⚠️ E-posta istemciden GELMEZ, burada üretilir (kimlik.ts)
    email: sentetikEposta(sonuc.data.kullaniciAdi),
    password: sonuc.data.sifre,
  });

  if (error) {
    /*
     * Kullanıcıya TEK cümle döner ama sunucuya gerçek sebep yazılır — ikisi
     * ayrı şeyler. Dışarıya "kullanıcı yok" ile "şifre yanlış" farkını
     * sızdırmak sayıma kapı açar; sebebi hiç kaydetmemek ise teşhisi tahmine
     * bırakıyor ("Email not confirmed" ile "Invalid login credentials" dışarıdan
     * aynı görünüyor).
     *
     * Kullanıcı adı loglanır, ŞİFRE ASLA.
     */
    console.error(
      `[giris] basarisiz — kullanici: ${sonuc.data.kullaniciAdi}, sebep: ${error.message}`,
    );
    return { hata: HATA_MESAJI };
  }

  /*
   * 🔴 PASİF HESAP ŞİFRESİ DOĞRU OLSA DA GİREMEZ. Pasifleştirme normalde
   * Supabase'de bir giriş yasağı da yazıyor ve o durumda buraya hiç
   * gelinmiyor; ama yasak yazılamamışsa (service-role anahtarı yok ya da o
   * adım hata verdi) Supabase oturumu açıyor. Uygulamanın kapısı `aktif_mi` —
   * oturum burada hemen kapatılıyor.
   *
   * Bu bir sayım kapısı değil: mesaja ancak DOĞRU şifreyle ulaşılıyor, yani
   * okuyan hesabın sahibi.
   *
   * Profil okunamazsa (geçici hata) giriş sürüyor — karar layout'ta ve
   * `proxy.ts`te yeniden veriliyor, oradaki yol döngüsüz.
   */
  if (data.user) {
    const { data: profil, error: profilHatasi } = await supabase
      .from("profiller")
      .select("aktif_mi")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profilHatasi && profil?.aktif_mi !== true) {
      console.error(`[giris] pasif hesap — kullanici: ${sonuc.data.kullaniciAdi}`);
      await supabase.auth.signOut();
      redirect("/giris?durum=pasif");
    }
  }

  /*
   * redirect() bir istisna fırlatarak çalışır; try/catch içine ALINMAZ, yoksa
   * yönlendirme yutulup "başarılı ama sayfada kalındı" hâli çıkar.
   */
  redirect(sonuc.data.donus ?? "/");
}

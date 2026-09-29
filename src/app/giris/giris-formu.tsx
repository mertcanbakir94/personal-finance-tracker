"use client";

import { useActionState } from "react";
import { Buton } from "@/components/ui/buton";
import { Girdi } from "@/components/ui/girdi";
import { SifreGirdi } from "@/components/ui/sifre-girdi";
import { type GirisDurumu, girisYap } from "./eylemler";

const BASLANGIC: GirisDurumu = {};

/**
 * Giriş formu — yalnızca kullanıcı adı ve şifre.
 *
 * E-posta alanı YOK (AGENTS): kullanıcı yalnızca kullanıcı adını yazar,
 * sentetik adresi sunucu ekler. Kayıt ol / şifremi unuttum bağlantısı da yok —
 * hesabı yalnızca admin açar.
 *
 * Hata TEK bir uyarıda toplanır, alan bazında değil: "kullanıcı adı yanlış" ile
 * "şifre yanlış"ı ayırmak kullanıcı adı sayımına kapı açar. Alanlar bu yüzden
 * `hata` prop'u almıyor.
 */
export function GirisFormu({ donus, bilgi }: { donus?: string; bilgi?: string }) {
  const [durum, eylem, bekliyor] = useActionState(girisYap, BASLANGIC);

  return (
    <form action={eylem} className="space-y-4">
      {/* Korumalı bir rotadan yönlendirildiyse giriş sonrası oraya döner.
          Değeri sunucu ayrıca doğrular — açık yönlendirme kapalı (eylemler.ts). */}
      {donus && <input type="hidden" name="donus" value={donus} />}
      <Girdi
        etiket="Kullanıcı adı"
        name="kullaniciAdi"
        // Biçim uyarısını tarayıcı verir: sunucuya gidip jenerik mesaj almaktan
        // hem hızlı hem de bilgi sızdırmayan yol bu.
        pattern="[a-z0-9_]{3,32}"
        required
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="kullanici_adi"
      />

      <SifreGirdi etiket="Şifre" name="sifre" required autoComplete="current-password" />

      {/* Bilgi notu (ör. hesap kapatıldı) hata DEĞİL: kırmızı değil nötr dolgu,
          `alert` değil `status`. Yeni bir deneme hata üretirse yerini ona
          bırakıyor — iki kutu üst üste binmesin. */}
      {bilgi && !durum.hata && (
        <p
          role="status"
          className="rounded-ios-md bg-[var(--fill-2)] px-3 py-2.5 text-footnote text-[var(--label)]"
        >
          {bilgi}
        </p>
      )}

      {durum.hata && (
        <p
          role="alert"
          className="rounded-ios-md bg-[color-mix(in_srgb,var(--red)_15%,transparent)] px-3 py-2.5 text-footnote text-[var(--red-metin)]"
        >
          {durum.hata}
        </p>
      )}

      <Buton type="submit" boy="lg" disabled={bekliyor} className="w-full">
        {bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}
      </Buton>
    </form>
  );
}

"use client";

import { useEffect } from "react";

/**
 * Klavye yüksekliğini ölçüp `--klavye` CSS değişkenine yazar.
 *
 * NEDEN GEREKLİ — ölçülen sorun: giriş sayfası tam olarak viewport kadar,
 * yani `scrollHeight === clientHeight` ve kaydırma payı SIFIR. iOS Safari
 * `interactive-widget=resizes-content` anahtarını yok sayıyor: klavye açılınca
 * layout viewport küçülmüyor, yalnızca görsel viewport küçülüyor. Safari
 * odaklanan alanı görünür kılmak için sayfayı kaydırmak istiyor ama kaydıracak
 * yer bulamıyor; kart klavyenin altında kalıyordu.
 *
 * "Kapatıp açınca düzeliyor" kısmının açıklaması da bu: Safari'nin adres
 * çubuğu göründüğünde `dvh` küçülüyor, kart viewport'u taşırıyor ve sayfa
 * kaydırılabilir hâle geliyor — yani davranış çubuğun durumuna bağlıydı, bu
 * yüzden tutarsız görünüyordu.
 *
 * Çözüm Safari'nin kaydırmasına bel bağlamamak: klavyeyi kendimiz ölçüp kartı
 * `transform` ile yukarı itiyoruz.
 *
 * Formül her iki tarayıcı ailesinde de doğru:
 *   · iOS (layout viewport sabit)    → innerHeight − görsel yükseklik = klavye
 *   · resizes-content destekleyenler → innerHeight zaten küçülmüş, fark ≈ 0,
 *                                      ekstra itme olmaz (çifte kaydırma yok)
 */
export function KlavyeIzleyici() {
  useEffect(() => {
    const gorsel = window.visualViewport;
    if (!gorsel) return;

    const guncelle = () => {
      // offsetTop: Safari klavye açılınca görsel viewport'u kaydırabiliyor
      const yukseklik = window.innerHeight - gorsel.height - gorsel.offsetTop;
      // 1px'lik yuvarlama gürültüsü titreme yaratmasın
      const klavye = yukseklik > 1 ? Math.round(yukseklik) : 0;
      document.documentElement.style.setProperty("--klavye", `${klavye}px`);
    };

    guncelle();
    gorsel.addEventListener("resize", guncelle);
    gorsel.addEventListener("scroll", guncelle);
    return () => {
      gorsel.removeEventListener("resize", guncelle);
      gorsel.removeEventListener("scroll", guncelle);
      document.documentElement.style.removeProperty("--klavye");
    };
  }, []);

  return null;
}

import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { site } from "@/config/site";
import { AVATAR_BETIGI } from "@/lib/avatar";
import { TEMA_BETIGI } from "@/lib/tema";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: site.ad, template: `%s · ${site.ad}` },
  description: site.aciklama,
  appleWebApp: { capable: true, statusBarStyle: "default", title: site.ad },
  robots: { index: false, follow: false }, // kişisel uygulama — arama motoruna girmesin
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover", // ⚠️ env(safe-area-inset-*) için ŞART
  /*
   * Klavye açılınca layout viewport da küçülsün.
   *
   * Varsayılan `resizes-visual`da yalnızca görsel viewport küçülür; `dvh`
   * aynı kalır, yani alta yaslı giriş kartı klavyenin ARKASINDA kalır ve
   * tarayıcı yalnızca odaklanan alanı kaydırıp gösterir — gönder butonu
   * çoğunlukla klavyenin altında kaybolur.
   *
   * `resizes-content` ile `dvh` gerçekten kısalır, sticky kart klavyenin
   * üstüne çıkar ve "alt çubuğun 24px üstünde" kuralı klavye açıkken de
   * geçerli kalır.
   *
   * ⚠️ iOS Safari bu anahtarı yok sayar: orada klavye her zaman yalnızca
   * görsel viewport'u küçültür, alanı görünür kılmak Safari'nin işidir.
   */
  interactiveWidget: "resizes-content",
  /*
   * 🔴 `themeColor` BİLEREK YOK (11 Ağu 2026, kullanıcı kararı: *"safarinin
   * toolbar ın solid arkaplanı duruyor. Solid arkaplanını kaldır."*).
   *
   * iOS Safari'de bu meta'nın varlığı bir tercih değil, bir ANAHTAR:
   *   tanımlıysa → alt araç çubuğunu ve status bar'ı o renkle DÜZ boyar
   *   tanımsızsa → varsayılan yarı saydam materyale döner, arkasındaki sayfa
   *                içeriği çubuğun altından okunur
   *
   * Değer dark'ta `#000000`di; nav bar'ın altındaki alan bu yüzden solid siyah
   * bir bant olarak kalıyordu. Rengi sayfa zeminine eşitlemek çözüm değil —
   * bant yine solid olur, yalnızca tonu değişir. Tek yol meta'yı hiç
   * yayımlamamak.
   *
   * ⚠️ Bu iki uca birden dokunur: status bar da artık sabit renkte değil.
   * ⚠️ Android Chrome'da adres çubuğu tarayıcının kendi varsayılanına döner.
   *
   * `giris/page.tsx` KENDİ `themeColor`ını tanımlamaya devam ediyor ve etkilenmez:
   * orada tam ekran bir görsel var, chrome'un görselle aynı renkte olması
   * İSTENİYOR — o sayfanın sorunu bandın varlığı değil, rengiydi.
   */
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // CSP nonce'u — proxy her istekte üretip `x-nonce` ile taşıyor. Tema betiği
  // inline olduğu için nonce'suz kalırsa CSP onu engeller ve sayfa bir kare
  // yanlış temayla açılır.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    // suppressHydrationWarning: aşağıdaki betik <html>'e `data-tema` yazıyor,
    // yani sunucu çıktısıyla istemci ağacı bilerek ayrışıyor.
    <html lang="tr" suppressHydrationWarning>
      <body>
        {/* İlk boyamadan önce çalışmalı — geç kalırsa sayfa bir kare yanlış
            temayla çizilip zıplar. İçerik geliştirici tarafından yazılmış
            sabit bir string; kullanıcı girdisi bulaşmıyor. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: sabit, veri içermeyen tema betiği */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
        {/* Avatar da aynı sebeple bloklayıcı: React'e bağlansaydı sayfa önce
            baş harflerle çizilip mount'tan sonra memoji'ye atlardı. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: sabit, veri içermeyen avatar betiği */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: AVATAR_BETIGI }} />
        {children}
      </body>
    </html>
  );
}

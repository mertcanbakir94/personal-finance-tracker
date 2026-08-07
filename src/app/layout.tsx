import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: aşağıdaki betik <html>'e `data-tema` yazıyor,
    // yani sunucu çıktısıyla istemci ağacı bilerek ayrışıyor.
    <html lang="tr" suppressHydrationWarning>
      <body>
        {/* İlk boyamadan önce çalışmalı — geç kalırsa sayfa bir kare yanlış
            temayla çizilip zıplar. İçerik geliştirici tarafından yazılmış
            sabit bir string; kullanıcı girdisi bulaşmıyor. */}
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: sabit, veri içermeyen tema betiği */}
        <script dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
        {children}
      </body>
    </html>
  );
}

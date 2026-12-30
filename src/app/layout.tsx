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
  robots: { index: false, follow: false }, // private app, not for search engines
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="tr" suppressHydrationWarning>
      <body>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme script without user data */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static avatar script without user data */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: AVATAR_BETIGI }} />
        {children}
      </body>
    </html>
  );
}

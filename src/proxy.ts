import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { zorunluOrtam } from "@/lib/ortam";
import type { Database } from "@/types/database.types";

/** Session refresh and route protection. In Next 16 this file replaces `middleware.ts`. */

/** The only page that needs no session. */
const ACIK_ROTALAR = ["/giris"];

/** `/giris?durum=pasif`: the session was closed because the account is inactive. */
const PASIF_DURUMU = "pasif";

/**
 * CSP with a nonce per request. The nonce is also set on the request headers, where Next reads
 * it.
 */
function icerikGuvenligi(nonce: string): string {
  const dev = process.env.NODE_ENV !== "production";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export async function proxy(istek: NextRequest) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const csp = icerikGuvenligi(nonce);

  const istekBasliklari = new Headers(istek.headers);
  istekBasliklari.set("x-nonce", nonce);
  istekBasliklari.set("content-security-policy", csp);

  let yanit = NextResponse.next({ request: { headers: istekBasliklari } });

  const supabase = createServerClient<Database>(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    {
      cookies: {
        getAll: () => istek.cookies.getAll(),
        setAll: (gelenler) => {
          for (const { name, value } of gelenler) istek.cookies.set(name, value);
          // Keep the nonce headers, otherwise Next cannot apply the nonce to its own scripts
          yanit = NextResponse.next({ request: { headers: istekBasliklari } });
          for (const { name, value, options } of gelenler) {
            yanit.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const yol = istek.nextUrl.pathname;
  const acikRota = ACIK_ROTALAR.some((r) => yol === r || yol.startsWith(`${r}/`));

  if (!user && !acikRota) {
    const url = istek.nextUrl.clone();
    url.pathname = "/giris";
    url.searchParams.set("donus", yol);
    return NextResponse.redirect(url);
  }

  if (user && acikRota) {
    const { data: profil, error } = await supabase
      .from("profiller")
      .select("aktif_mi")
      .eq("id", user.id)
      .maybeSingle();

    if (error) {
      yanit.headers.set("content-security-policy", csp);
      return yanit;
    }

    if (profil?.aktif_mi === true) {
      const url = istek.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }

    await supabase.auth.signOut();
    if (istek.nextUrl.searchParams.get("durum") === PASIF_DURUMU) {
      yanit.headers.set("content-security-policy", csp);
      return yanit;
    }
    const url = istek.nextUrl.clone();
    url.search = "";
    url.searchParams.set("durum", PASIF_DURUMU);
    const yonlendirme = NextResponse.redirect(url);
    for (const cerez of yanit.cookies.getAll()) yonlendirme.cookies.set(cerez);
    return yonlendirme;
  }

  yanit.headers.set("content-security-policy", csp);
  return yanit;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|icons/|gorsel/|.*\\.(?:svg|png|jpg|webp)$).*)",
  ],
};

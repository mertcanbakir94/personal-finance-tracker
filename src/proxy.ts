import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { zorunluOrtam } from "@/lib/ortam";

/**
 * Oturum tazeleme + rota koruması.
 *
 * ⚠️ Dosya adı `proxy.ts`, `middleware.ts` DEĞİL: Next 16 middleware
 * konvansiyonunu kullanımdan kaldırdı ve dev sunucusu uyarı basıyor.
 * Dışa aktarılan fonksiyonun adı da `proxy` olmak zorunda.
 *
 * İki iş yapar:
 *   1. Supabase erişim jetonunu yeniler ve yenilenen çerezleri yanıta yazar.
 *      Bu olmadan jeton süresi dolunca kullanıcı sessizce düşer.
 *   2. Oturumsuz isteği `/giris`e yollar, oturumluyu `/giris`ten geri alır.
 *
 * ⚠️ `getUser()` çağrılır, `getSession()` DEĞİL: `getSession()` çerezdeki
 * jetonu doğrulamadan okur, oysa güven sınırı tam burasıdır.
 *
 * ⚠️ Yetki kararı yalnızca buna bırakılmaz. Asıl savunma hattı RLS — her tablo
 * `auth.uid()` ile korunuyor; middleware yalnızca gezinme deneyimini düzeltir.
 */

/** Oturum gerektirmeyen tek sayfa (site-haritasi.md:33). */
const ACIK_ROTALAR = ["/giris"];

/**
 * CSP — nonce'lu, istek başına.
 *
 * Nonce hem yanıt başlığına hem İSTEK başlığına konur: Next, istekteki
 * `content-security-policy`den nonce'u okuyup kendi enjekte ettiği inline
 * script'lere uygular; tema betiği ise `x-nonce` üzerinden layout'ta alır.
 * App Router'da nonce'lu CSP'nin belgelenmiş yolu bu.
 *
 * `style-src 'unsafe-inline'`: Next'in enjekte ettiği stiller + React'in
 * `style={{}}` nitelikleri nonce alamıyor; script tarafı sıkı olduğu sürece
 * bilinen ve kabul edilen bir ödün.
 *
 * `connect-src 'self'`: tarayıcı Supabase'e hiç bağlanmıyor (ölçüldü — tüm
 * sorgular sunucudan). İleride tarayıcı istemcisi kullanılırsa Supabase
 * origin'i buraya eklenecek.
 */
function icerikGuvenligi(nonce: string): string {
  const dev = process.env.NODE_ENV !== "production";
  return [
    "default-src 'self'",
    // strict-dynamic: nonce'lu script'in yüklediği zincir (Next chunk'ları) da güvenilir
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
  // Edge çalışma zamanı: Buffer yok — btoa + getRandomValues
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const csp = icerikGuvenligi(nonce);

  const istekBasliklari = new Headers(istek.headers);
  istekBasliklari.set("x-nonce", nonce);
  istekBasliklari.set("content-security-policy", csp);

  let yanit = NextResponse.next({ request: { headers: istekBasliklari } });

  const supabase = createServerClient(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    {
      cookies: {
        getAll: () => istek.cookies.getAll(),
        setAll: (gelenler) => {
          for (const { name, value } of gelenler) istek.cookies.set(name, value);
          // ⚠️ Nonce'lu istek başlıkları burada da taşınmalı — `istek` ile
          // yeniden kurulursa Next kendi script'lerine nonce uygulayamaz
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
    // Giriş sonrası kullanıcı gitmek istediği yere döner
    url.searchParams.set("donus", yol);
    return NextResponse.redirect(url);
  }

  if (user && acikRota) {
    const url = istek.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // CSP yalnızca belge yanıtına — yönlendirmelerde belge yok, başlık anlamsız
  yanit.headers.set("content-security-policy", csp);
  return yanit;
}

export const config = {
  /*
   * Statik varlıklar hariç her şey. Arka plan JPEG'leri de dışarıda: her
   * istekte Supabase'e gitmenin anlamı yok ve giriş sayfasının kendi zemini
   * oradan geliyor — koruma altına alınırsa oturumsuz kullanıcı zemini göremez.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons/|gorsel/|.*\\.(?:svg|png|jpg|webp)$).*)",
  ],
};

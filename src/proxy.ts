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

export async function proxy(istek: NextRequest) {
  let yanit = NextResponse.next({ request: istek });

  const supabase = createServerClient(
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    zorunluOrtam("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    {
      cookies: {
        getAll: () => istek.cookies.getAll(),
        setAll: (gelenler) => {
          for (const { name, value } of gelenler) istek.cookies.set(name, value);
          yanit = NextResponse.next({ request: istek });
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

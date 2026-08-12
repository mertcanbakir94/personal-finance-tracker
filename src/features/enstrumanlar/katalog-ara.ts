"use client";

import type { KatalogSinifi, KatalogSonucu } from "./tipler";

/**
 * Enstrüman kataloğunda arama — istemci tarafı.
 *
 * 🔴 SUPABASE'E DOĞRUDAN GİTMEZ. İlk sürüm `supabaseTarayici()` ile tarayıcıdan
 *    sorguluyordu; CSP engelledi (ölçüldü, 12 Ağu 2026):
 *
 *        Refused to connect … violates directive: "connect-src 'self' ws:"
 *
 *    `proxy.ts` bunu bilerek kuruyor — tarayıcı Supabase'e hiç bağlanmaz.
 *    Sorgu artık kendi origin'imizdeki `/api/katalog` ucuna gidiyor; süzme,
 *    sıralama ve oturum kontrolü orada.
 *
 * Tipler `./tipler`'den yeniden dışa aktarılıyor: çağıran bileşenlerin import
 * satırları bu taşımadan etkilenmesin.
 */

export { SONUC_SINIRI } from "./tipler";
export type { KatalogSinifi, KatalogSonucu };

type Yanit = { sonuclar?: unknown };

/**
 * Hem koda hem isme bakan arama.
 *
 * Boş sorguda ağa ÇIKMAZ, boş dizi döner. Çağıran ayrıca geciktiriyor ki her
 * tuş vuruşu bir istek başlatmasın (`components/form/sembol-arama.tsx`).
 */
export async function katalogAra(
  ham: string,
  sinif: KatalogSinifi,
  sinyal?: AbortSignal,
): Promise<KatalogSonucu[]> {
  if (ham.trim() === "") return [];

  const sorgu = new URLSearchParams({ q: ham, sinif });
  const yanit = await fetch(`/api/katalog?${sorgu}`, {
    signal: sinyal,
    headers: { accept: "application/json" },
  });

  if (!yanit.ok) {
    /* Sunucu gövdeye ayrıntı yazmıyor (şema sızıntısı olmasın diye); burada da
       durum kodundan fazlasını kullanıcıya taşımaya çalışmıyoruz. */
    throw new Error(`Katalog araması başarısız (${yanit.status})`);
  }

  const govde = (await yanit.json()) as Yanit;
  return Array.isArray(govde.sonuclar) ? (govde.sonuclar as KatalogSonucu[]) : [];
}

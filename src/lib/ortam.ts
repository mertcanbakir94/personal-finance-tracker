/**
 * Ortam değişkeni sınır doğrulaması.
 *
 * `process.env.X!` yazmak eksik değişkeni `undefined` olarak geçirir; hata
 * Supabase istemcisinin içinde, bağlamsız bir mesajla patlar. Burada sınırda
 * durdurup hangi değişkenin eksik olduğunu söylüyoruz.
 *
 * ⚠️ `process.env.NEXT_PUBLIC_*` çağrı yerinde birebir yazılmalı — Next build
 * sırasında bu ifadeyi metin olarak değiştirir. Dinamik erişim (`process.env[ad]`)
 * istemci tarafında `undefined` döner.
 */
export function zorunluOrtam(ad: string, deger: string | undefined): string {
  if (!deger) {
    throw new Error(
      `Ortam değişkeni eksik: ${ad}. .env.example dosyasını .env.local olarak kopyalayıp doldur.`,
    );
  }
  return deger;
}

/** Validates environment variables, so a missing one fails with a clear message. */
export function zorunluOrtam(ad: string, deger: string | undefined): string {
  if (!deger) {
    throw new Error(
      `Ortam değişkeni eksik: ${ad}. .env.example dosyasını .env.local olarak kopyalayıp doldur.`,
    );
  }
  return deger;
}

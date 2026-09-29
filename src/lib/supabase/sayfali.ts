import { okumayiYenidenDene, type SorguHatasi } from "@/lib/yeniden-dene";

/**
 * PostgREST'in satır tavanı — `supabase/config.toml › max_rows`, barındırılan
 * projede de varsayılan 1000.
 *
 * 🔴 NEDEN VAR (29 Eyl 2026). Tavan HATA VERMİYOR, sessizce kesiyor: 1000.
 * satırdan sonrası yanıta hiç girmiyor. Artan tarih sırasıyla okunan bir
 * seride kesilen kısım EN YENİ satırlar — yani bakiye geçmişi ya da fiyat
 * tablosu büyüdükçe "güncel bakiye" ve "son fiyat" sessizce geriye kayıyordu.
 * On hesaplı bir kullanıcıda üç ayda sınıra geliniyor.
 *
 * ⚠️ Tavan düşürülürse bu sabit de düşürülmeli: döngü "istenenden az geldi →
 * son sayfa" diye bitiyor. Her seferinde boş sayfa görene kadar sormak her
 * okumaya bir gidiş-dönüş eklerdi.
 */
export const SAYFA_BOYU = 1000;

/**
 * Bir OKUMA sorgusunun tüm sayfalarını sırayla çeker.
 *
 * Sorgu `(bas, son) => builder.range(bas, son)` biçiminde bir FONKSİYON:
 * Supabase sorgu kurucusu bir kez beklendikten sonra yeniden çalışmıyor, her
 * sayfa kendi isteğini kurmak zorunda (`okumayiYenidenDene` ile aynı gerekçe).
 * Her sayfa geçici hatada tekrar deneniyor.
 *
 * 🔴 SIRALAMA KARARLI OLMALI. `order("tarih")` tek başına yetmez: aynı tarihli
 * satırların sırası sayfadan sayfaya değişebilir ve bir satır iki kez gelip
 * diğeri hiç gelmeyebilir. Çağıran benzersiz bir ikinci anahtar eklemeli
 * (`id`, `created_at` …).
 *
 * Hata hâlinde o ana kadar okunanlar ve hata birlikte dönüyor; kısmi veriyle
 * ne yapılacağına çağıran karar veriyor (çoğu yerde fırlatmak).
 */
export async function tumSatirlariOku<S>(
  sayfa: (bas: number, son: number) => PromiseLike<{ data: S[] | null; error: SorguHatasi | null }>,
  ad: string,
): Promise<{ data: S[]; error: SorguHatasi | null }> {
  const satirlar: S[] = [];

  for (let bas = 0; ; bas += SAYFA_BOYU) {
    const { data, error } = await okumayiYenidenDene(() => sayfa(bas, bas + SAYFA_BOYU - 1), ad);
    if (error) return { data: satirlar, error };

    const gelen = data ?? [];
    satirlar.push(...gelen);
    if (gelen.length < SAYFA_BOYU) return { data: satirlar, error: null };
  }
}

/**
 * Geçici okuma hatalarında sınırlı yeniden deneme.
 *
 * 🔴 NEDEN VAR. `JWT issued at future` hatası özet ekranının tamamını hata
 * ekranına çevirmişti. Teşhis (17 Ağu 2026, ölçüldü): makine saati doğru
 * (Supabase/Apple/Cloudflare'a karşı 0–1 sn), token sağlıklı (`iat` 17 dk
 * geçmişte), bağlantı sağlam (10/10, ~20 ms). Yani kalıcı bir arıza yok —
 * hata, token tazelendikten sonraki birkaç saniyede, üreten servisle
 * doğrulayan veritabanı arasındaki saniye altı farkta doğuyor ve kendiliğinden
 * geçiyor. Aynı günlükte kopan soketler de vardı (`UND_ERR_SOCKET`), onlar da
 * tekrarlamıyor.
 *
 * Bir saniyelik altyapı takılmasının kullanıcıya "Hesaplar okunamadı" diye
 * dönmesi orantısız. Ama hatayı YUTMAK da yanlış — `sorgular.ts`teki gerekçe
 * yerinde duruyor: okuma hatası meşru bir "boş" hâli değildir, sekiz hesabı
 * olan kullanıcıya "henüz hesap yok" göstermek verisini kaybettiğini
 * düşündürür. İkisi birbirini dışlamıyor: önce tekrar dene, ısrar ederse
 * fırlat.
 *
 * 🔴 YALNIZCA OKUMA. Bu yardımcı bir yazma işlemine ASLA sarılmaz. Ağ
 * kopmasında istek sunucuya ulaşmış ama yanıt dönmemiş olabilir; tekrar
 * denemek aynı işlemi iki kez yazar. Finansal veride çift kayıt, hata
 * ekranından çok daha pahalıdır. İsimdeki "okuma" bunu hatırlatmak için var.
 *
 * 🔴 GEÇİCİ LİSTESİ DAR VE AÇIK. Şüpheliyi tekrar denemek, kalıcı bir hatayı
 * gecikmeyle göstermekten başka bir şey yapmaz. RLS reddi, sözdizimi hatası,
 * bulunamayan kolon — hepsi ilk seferde ne ise ikincisinde de odur ve anında
 * fırlamalıdır.
 */

/** Toplam deneme sayısı (ilk deneme dâhil). */
const EN_COK_DENEME = 3;

/**
 * Denemeler arası bekleme (ms). Artan: ilki saat kaymasının kapanması için
 * yeterli, ikincisi kısa bir ağ kesintisine pay bırakıyor. Toplam en kötü
 * gecikme 520 ms ve YALNIZCA hata yolunda — başarılı okuma hiç beklemiyor.
 */
const BEKLEME_MS = [120, 400] as const;

/** Beklemenin son çaresi: dizi biterse bu kullanılır. */
const SON_BEKLEME = 400;

/**
 * Geçici sayılan Postgres SQLSTATE kodları.
 *
 * `08*` bağlantı istisnaları, `40001/40P01` eşzamanlılık çakışmaları,
 * `53300` bağlantı havuzu dolu, `57P01/57P03` sunucu o an kabul etmiyor.
 * Hepsi "aynı sorgu birazdan çalışır" anlamına gelir.
 */
const GECICI_KODLAR = new Set([
  "08000",
  "08001",
  "08003",
  "08004",
  "08006",
  "08007",
  "40001",
  "40P01",
  "53300",
  "57P01",
  "57P03",
]);

/**
 * Geçici sayılan mesaj parçaları — kodu olmayan taşıma katmanı hataları.
 *
 * ⚠️ `issued at future` burada: PostgREST bunu bir SQLSTATE ile değil düz
 * metinle bildiriyor. `issued in the future` varyantı da kapsanıyor, sürüm
 * farkına takılmamak için.
 */
const GECICI_METINLER = [
  "issued at future",
  "issued in the future",
  "fetch failed",
  "socket",
  "econnreset",
  "etimedout",
  "econnrefused",
  "network",
  "timeout",
] as const;

/** Supabase yanıtındaki hata nesnesinin okuduğumuz kadarı. */
export interface SorguHatasi {
  message: string;
  code?: string;
}

/** Bu hata kendiliğinden geçer mi? Emin değilsek HAYIR. */
export function geciciMi(hata: SorguHatasi | null | undefined): boolean {
  if (!hata) return false;
  if (hata.code && GECICI_KODLAR.has(hata.code)) return true;
  const mesaj = hata.message.toLowerCase();
  return GECICI_METINLER.some((parca) => mesaj.includes(parca));
}

const bekle = (ms: number) => new Promise((coz) => setTimeout(coz, ms));

/**
 * Bir Supabase **okuma** sorgusunu çalıştırır; hata geçiciyse tekrar dener.
 *
 * Sorgu hazır bir promise olarak değil, bir FONKSİYON olarak alınıyor:
 * Supabase'in sorgu kurucusu "thenable" ve bir kez beklendikten sonra yeniden
 * çalıştırılamıyor. Her deneme kendi isteğini kurmak zorunda.
 *
 * @param calistir sorguyu kuran ve çalıştıran fonksiyon
 * @param ad günlükte görünecek kısa etiket (ör. "hesaplar")
 */
export async function okumayiYenidenDene<T extends { error: SorguHatasi | null }>(
  calistir: () => PromiseLike<T>,
  ad: string,
): Promise<T> {
  let sonuc = await calistir();

  for (let deneme = 1; deneme < EN_COK_DENEME; deneme++) {
    if (!geciciMi(sonuc.error)) return sonuc;

    /* Sessiz yeniden deneme sistemik bir sorunu gizler: üç gün boyunca her
       okumanın iki kez denendiğini kimse fark etmez. Günlüğe düşüyor —
       `console.error` projede zaten sunucu tarafı olay kaydı için kullanılıyor
       (`app/giris/eylemler.ts`). */
    console.error(
      `[yeniden-dene] ${ad}: geçici hata, ${deneme}. tekrar — ${sonuc.error?.message ?? ""}`,
    );
    await bekle(BEKLEME_MS[deneme - 1] ?? SON_BEKLEME);
    sonuc = await calistir();
  }

  return sonuc;
}

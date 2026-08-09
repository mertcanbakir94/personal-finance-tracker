import { NextResponse } from "next/server";
import { hizSiniriAsildi } from "@/lib/hiz-siniri";
import { oturumProfili } from "@/lib/kimlik";
import { piyasaVerisi } from "@/lib/piyasa/kaynaklar";

/**
 * Piyasa panosu — yenileme uç noktası.
 *
 * İlk yükte kullanılmaz: sayfa açılırken veri sunucu bileşeninde çekilip
 * karta prop olarak iniyor (AGENTS §5). Burası yalnızca kullanıcı **Yenile**'ye
 * bastığında çağrılıyor; o an bütün sayfayı yeniden çizmek yerine tek bir
 * kartın tazelenmesi yetiyor.
 *
 * 🔴 Oturum kontrolü BURADA da var. `proxy.ts` matcher'ı statik varlıklar
 * hariç her şeyi kapsıyor, yani oturumsuz istek zaten `/giris`'e düşer — ama
 * middleware'e tek savunma hattı olarak güvenmek AGENTS'ın yasakladığı şey.
 * Yetkisize 401 dönüyor.
 *
 * 🔴 Hız sınırı kullanıcı BAŞINA. Yenile butonu önbelleği atlıyor; sınır
 * olmasaydı düğmeye basılı tutmak dış servislere doğrudan trafik pompalardı
 * ve araştırma notundaki "IP engeli riski" bizim IP'mizde gerçekleşirdi.
 */
export async function GET(istek: Request) {
  const profil = await oturumProfili();
  if (!profil) {
    return NextResponse.json({ hata: "Oturum gerekli" }, { status: 401 });
  }

  const taze = new URL(istek.url).searchParams.get("taze") === "1";

  if (taze && hizSiniriAsildi(`piyasa:${profil.id}`)) {
    return NextResponse.json(
      { hata: "Çok sık yeniledin. Bir dakika sonra tekrar dene." },
      { status: 429 },
    );
  }

  try {
    const sonuc = await piyasaVerisi(taze);
    // Yanıt kullanıcıya özel bir oturumun arkasında — ara katmanlar saklamasın
    return NextResponse.json(sonuc, { headers: { "cache-control": "no-store" } });
  } catch {
    /*
     * Buraya düşmek beklenmez: `piyasaVerisi` kısmi başarısızlığı kendi içinde
     * karşılıyor ve boş satırlarla dönüyor. Yine de gövdeye hata detayı
     * yazmıyoruz — dış servisin mesajı kullanıcıya bir şey anlatmaz, üstelik
     * altyapı bilgisi sızdırabilir.
     */
    return NextResponse.json({ hata: "Piyasa verisi alınamadı" }, { status: 502 });
  }
}

import { arsivlenmisHesaplariGetir, hesaplariGetir } from "@/features/hesaplar/sorgular";
import { HesapListesi } from "./hesap-listesi";

export const metadata = { title: "Hesaplar" };

/**
 * `/ayarlar/hesaplar` — hesapların listesi (site-haritasi §1).
 *
 * 🔴 Bu sayfa artık **Server Component**. Eskiden `"use client"` ile başlıyor ve
 * `lib/ornek-veri.ts`teki sabit diziyi okuyordu; hesap ekleme gerçekten
 * Supabase'e yazmaya başlayınca ("Ekle butonuna bastıktan sonra buraya hiç bir
 * veri gelmiyor") veri çekmenin sunucuya taşınması gerekti (AGENTS §5). Arayüz
 * `./hesap-listesi`e ayrıldı — komşu `ayarlar/kullanicilar/` klasöründeki
 * desenin aynısı.
 *
 * 🔴 `hesaplariGetir()` hata durumunda boş dizi dönmüyor, FIRLATIYOR: okuma
 * hatasında "henüz hesap yok" göstermek kullanıcıya verisini kaybettiğini
 * düşündürürdü. Fırlatınca Next'in hata sınırı devreye giriyor.
 */
export default async function HesapAyarlariSayfasi() {
  /* İki okuma birbirinden bağımsız — sıralı beklemenin sebebi yok. Arşiv
     sorgusu hata hâlinde boş dönüyor, yani bu sayfayı düşürmüyor. */
  const [kayitlar, arsiv] = await Promise.all([hesaplariGetir(), arsivlenmisHesaplariGetir()]);

  return <HesapListesi kayitlar={kayitlar} arsiv={arsiv} />;
}

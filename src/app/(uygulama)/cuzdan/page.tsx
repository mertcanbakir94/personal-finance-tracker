import { hesaplariGetir } from "@/features/hesaplar/sorgular";
import { CuzdanIcerik } from "./cuzdan-icerik";

export const metadata = { title: "Cüzdan" };

/**
 * `/cuzdan` — hesaplardaki toplam nakit ve hangi hesapta ne kadar durduğu
 * (site-haritasi §1). Sekme olarak Portföy'ün hemen ardında.
 *
 * 🔴 Kullanıcı kararı 11 Ağu 2026: *"Cüzdan (yani nakit para), bu hesaplardaki
 * toplam nakit miktarını temsil edecek. Hangi hesapta ne kadar."* Yani "cüzdan"
 * artık bir hesap TÜRÜ değil, hesapların toplamının adı.
 *
 * 🔴 `/ayarlar/hesaplar` KALIYOR ve bu sayfayla çakışmıyor (kullanıcı kararı:
 * *"Ayarlardaki Hesaplar kısmı kalacak yine."*). İkisi farklı soruya cevap
 * veriyor:
 *
 *   /cuzdan           → "ne kadar param var, nerede?"  günlük okuma
 *   /ayarlar/hesaplar → "hesap tanımlarımı yönet"      kurulum, düzenleme, arşiv
 *
 * Ayarlar üç grubu birden (cüzdan · yatırım · gider) listeliyor; burası nakit
 * tarafı + borç tarafı. Sorgu tek: ikisi de `hesaplariGetir()` okuyor, yani
 * "hangi hesaplar var" sorusunun tek bir cevabı üretiliyor.
 *
 * 🔴 `hesaplariGetir()` hata durumunda boş dizi dönmüyor, FIRLATIYOR: okuma
 * hatasında "henüz hesap yok" göstermek kullanıcıya verisini kaybettiğini
 * düşündürürdü. Fırlatınca Next'in hata sınırı devreye giriyor
 * (`/ayarlar/hesaplar` ile aynı gerekçe).
 */
export default async function CuzdanSayfasi() {
  const kayitlar = await hesaplariGetir();

  return <CuzdanIcerik kayitlar={kayitlar} />;
}

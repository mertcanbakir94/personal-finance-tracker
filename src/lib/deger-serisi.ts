import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Kurus } from "@/lib/para";
import { ACIKLAMA, etiketBicimi, PENCERE, type PortfoyPeriyot } from "@/lib/portfoy-serisi";
import { type PeriyotVerisi, periyot } from "@/lib/zaman-serisi";

/**
 * GERÇEK portföy değeri serisi — sentetik üretecin (`portfoy-serisi.ts`)
 * karşılığı, ama uydurma değil, `yatirim_islemleri` × `fiyatlar`dan türetilmiş.
 *
 * 🔴 Neden ayrı dosya: `portfoy-serisi.ts` tasarım fazının rastgele yürüyüş
 * üreteci. Gerçek türetmeyi oraya koysaydım iki farklı doğruluk seviyesi aynı
 * modülde karışırdı ve "bu sayı gerçek mi" sorusunun cevabı import satırından
 * okunamazdı. Periyot TANIMLARI (pencere, açıklama, etiket biçimi) ise
 * paylaşılıyor — "1 Ay" düğmesi iki ekranda aynı aralığı göstermeli.
 *
 * 🔴 Saf ve istemci-güvenli: sunucu tarafı okuma `features/yatirimlar/
 * sorgular.ts › portfoyDegerSerisi()`te; burada yalnızca dönüşüm var.
 */

/** Portföyün bir gündeki toplam değeri. */
export interface DegerNoktasi {
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  kurus: Kurus;
}

/**
 * ISO tarihi YEREL gece yarısına çeviriyor.
 *
 * `new Date("2026-08-12")` UTC gece yarısı demek; TSİ'de (UTC+3) bu hâlâ 12
 * Ağustos, ama UTC−5'te 11 Ağustos'a düşer ve eksen bir gün geri kayar.
 * Saat kısmını açıkça yazınca ayrıştırma yerel takvimden yapılıyor.
 */
const yerelGun = (iso: string) => new Date(`${iso}T00:00:00`);

const GUN_MS = 86_400_000;

/**
 * Günlük değer noktalarını dört pencerenin grafik verisine çevirir.
 *
 * 🔴 PENCERE SON NOKTAYA GÖRE, BUGÜNE GÖRE DEĞİL. Cron bir hafta atlarsa
 * bugünden sayan bir pencere sessizce 30 yerine 23 gün gösterirdi — grafik
 * kısalır, sebebi görünmez. Son veriden geriye saymak elde ne varsa onu
 * gösteriyor, eksikliği de aşağıdaki açıklama söylüyor.
 *
 * ⚠️ Fiyat geçmişi bugün ~1 ay derinliğinde, yani "Aylık" ve "Yıllık"
 * pencereleri aynı seriyi çiziyor. Bu bir hata değil, veri yaşının sonucu;
 * kullanıcının "yıllık grafiğim neden 30 gün" diye sormaması için açıklama
 * satırı gerçek gün sayısını yazıyor.
 */
export function degerPeriyotlari(
  noktalar: readonly DegerNoktasi[],
): Record<PortfoyPeriyot, PeriyotVerisi> {
  const olustur = (p: PortfoyPeriyot): PeriyotVerisi => {
    const son = noktalar.at(-1);
    if (son === undefined) return periyot([], ACIKLAMA[p]);

    const esik = new Date(yerelGun(son.tarih).getTime() - (PENCERE[p] - 1) * GUN_MS);

    const pencere = noktalar.filter((n) => yerelGun(n.tarih) >= esik);

    /* 🔴 Etiket biçimi PENCERENİN ADINDAN DEĞİL, elde gerçekten kaç günlük veri
       olduğundan seçiliyor. Fiyat geçmişi 31 günken "Yıllık" sekmesi 365 günlük
       biçimi kullanıyordu ve eksen `Tem Tem … Ağu Ağu` basıyordu (ölçüldü). */
    const ilk = pencere[0] ?? son;
    const gunSayisi =
      Math.round((yerelGun(son.tarih).getTime() - yerelGun(ilk.tarih).getTime()) / GUN_MS) + 1;
    const bicimle = etiketBicimi(gunSayisi);
    const seri: AlanNoktasi[] = pencere.map((n) => ({
      etiket: bicimle(yerelGun(n.tarih)),
      /* `deger` kuruş cinsinden (`AlanNoktasi` sözleşmesi). Kuruş değerleri
         2⁵³'ün çok altında; `Number` bu aralıkta kayıpsız. */
      deger: Number(n.kurus),
    }));

    /* Pencere dolmadıysa periyodun adını yazmak yanıltıcı olurdu. Günlük
       pencere iki noktalık; orada "2 günlük geçmiş" demek gereksiz, açıklama
       zaten "Son 24 saat" ve iki nokta o aralığın tamamı. */
    const aciklama =
      p === "gunluk" || pencere.length >= PENCERE[p]
        ? ACIKLAMA[p]
        : `${pencere.length} günlük geçmiş`;

    return periyot(seri, aciklama);
  };

  return {
    gunluk: olustur("gunluk"),
    haftalik: olustur("haftalik"),
    aylik: olustur("aylik"),
    yillik: olustur("yillik"),
  };
}

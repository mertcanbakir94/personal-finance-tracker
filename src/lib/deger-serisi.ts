import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { BirimFiyat, Kurus } from "@/lib/para";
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
 * sorgular.ts › portfoyGecmisiGetir()`te; burada yalnızca dönüşüm var.
 */

/** Portföyün bir gündeki toplam değeri. */
export interface DegerNoktasi {
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  kurus: Kurus;
  /**
   * O güne kadarki NET KATKI, kuruş: alışlara ödenen − satış ve temettüden ele
   * geçen (`features/yatirimlar/defter.ts › degerSerisiTuret`).
   *
   * Verilirse dönem farkı bundan ARINDIRILIR — yeni alış kazanç sayılmaz.
   * Net servet serisi bu alanı taşımıyor: orada nakitten yatırıma geçen para
   * zaten iç transfer, fark ham hâliyle doğru.
   */
  katki?: Kurus;
}

/** Bir sembolün bir gündeki kapanışı — birim başına MİKRO-LİRA. */
export interface FiyatNoktasi {
  /** ISO `YYYY-MM-DD` — fiyatın AİT OLDUĞU gün (`price_date`) */
  tarih: string;
  fiyat: BirimFiyat;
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
 * Pencerede tek nokta kaldığında başa eklenebilecek önceki noktanın en fazla
 * kaç gün geride olabileceği. 5: hafta sonu ve kısa tatil sonrası "Günlük"
 * cuma kapanışıyla karşılaştırılsın; haftalar önceki seyrek bir bakiye kaydı
 * "son 24 saat" diye okunmasın.
 */
const ONCEKI_NOKTA_GUN = 5;

const gunArasi = (a: string, b: string) =>
  Math.round((yerelGun(b).getTime() - yerelGun(a).getTime()) / GUN_MS);

interface Pencere<T> {
  noktalar: readonly T[];
  bicimle: (d: Date) => string;
  aciklama: string;
}

/**
 * Bir periyodun penceresi, etiket biçimi ve açıklaması.
 *
 * 🔴 PENCERE SON NOKTAYA GÖRE, BUGÜNE GÖRE DEĞİL. Cron bir hafta atlarsa
 * bugünden sayan bir pencere sessizce 30 yerine 23 gün gösterirdi — grafik
 * kısalır, sebebi görünmez. Son veriden geriye saymak elde ne varsa onu
 * gösteriyor, eksikliği de açıklama söylüyor.
 *
 * 🔴 "DOLU MU" SORUSU TAKVİMDEN, NOKTA SAYISINDAN DEĞİL. Borsa hafta sonu
 * fiyat üretmiyor; 30 günlük pencerede ~22 kapanış var. Nokta saymak her hisse
 * grafiğine "22 günlük geçmiş" yazdırırdı. Veri pencerenin başına ulaşıyorsa
 * pencere doludur.
 *
 * ⚠️ Pencerede tek nokta kalırsa (hafta sonu sonrası "Günlük") bir önceki
 * nokta başa ekleniyor — `AlanGrafik` iki noktadan azını çizmiyor. Yalnızca
 * `ONCEKI_NOKTA_GUN` içindeyse.
 */
function pencereAl<T extends { tarih: string }>(
  noktalar: readonly T[],
  p: PortfoyPeriyot,
): Pencere<T> {
  const son = noktalar.at(-1);
  if (son === undefined) return { noktalar: [], bicimle: etiketBicimi(0), aciklama: ACIKLAMA[p] };

  const esik = new Date(yerelGun(son.tarih).getTime() - (PENCERE[p] - 1) * GUN_MS);
  const ilkIcerde = Math.max(
    0,
    noktalar.findIndex((n) => yerelGun(n.tarih) >= esik),
  );
  const onceki = noktalar[ilkIcerde - 1];
  const oncekiEklenir =
    noktalar.length - ilkIcerde < 2 &&
    onceki !== undefined &&
    gunArasi(onceki.tarih, son.tarih) <= ONCEKI_NOKTA_GUN;
  const pencere = noktalar.slice(oncekiEklenir ? ilkIcerde - 1 : ilkIcerde);

  /* 🔴 Etiket biçimi PENCERENİN ADINDAN DEĞİL, elde gerçekten kaç günlük veri
     olduğundan seçiliyor. Fiyat geçmişi 31 günken "Yıllık" sekmesi 365 günlük
     biçimi kullanıyordu ve eksen `Tem Tem … Ağu Ağu` basıyordu (ölçüldü). */
  const ilk = pencere[0] ?? son;
  const gunSayisi = gunArasi(ilk.tarih, son.tarih) + 1;

  /* Günlük pencere iki noktalık; orada "2 günlük geçmiş" demek gereksiz. */
  const dolu = p === "gunluk" || yerelGun(noktalar[0]?.tarih ?? son.tarih) <= esik;

  return {
    noktalar: pencere,
    bicimle: etiketBicimi(gunSayisi),
    aciklama: dolu ? ACIKLAMA[p] : `${gunSayisi} günlük geçmiş`,
  };
}

/**
 * Günlük değer noktalarını dört pencerenin grafik verisine çevirir.
 *
 * 🔴 FARK KATKIDAN ARINDIRILIYOR (noktalar `katki` taşıyorsa):
 *
 *   fark  = (son − ilk) − (katkı_son − katkı_ilk)
 *   oran  = fark ÷ (ilk + dönemde eklenen net para)
 *
 * Payda "dönemde çalışan sermaye": dönem başı değeri ile dönem içinde giren
 * net para. Dönem başında portföy boşsa ilk alış paydaya giriyor, oran yine
 * anlamlı kalıyor. Payda sıfır ya da eksiyse oran YOK — uydurulmuyor.
 *
 * ⚠️ Fiyat geçmişi kısaysa "Aylık" ve "Yıllık" aynı seriyi çizer; açıklama
 * satırı gerçek gün sayısını yazıyor.
 */
export function degerPeriyotlari(
  noktalar: readonly DegerNoktasi[],
): Record<PortfoyPeriyot, PeriyotVerisi> {
  const olustur = (p: PortfoyPeriyot): PeriyotVerisi => {
    const pencere = pencereAl(noktalar, p);
    const seri: AlanNoktasi[] = pencere.noktalar.map((n) => ({
      etiket: pencere.bicimle(yerelGun(n.tarih)),
      /* `deger` kuruş cinsinden (`AlanNoktasi` sözleşmesi). Kuruş değerleri
         2⁵³'ün çok altında; `Number` bu aralıkta kayıpsız. */
      deger: Number(n.kurus),
    }));
    const temel = periyot(seri, pencere.aciklama);

    const ilk = pencere.noktalar[0];
    const son = pencere.noktalar.at(-1);
    if (ilk?.katki === undefined || son?.katki === undefined) return temel;

    const katkiFarki = son.katki - ilk.katki;
    const fark = son.kurus - ilk.kurus - katkiFarki;
    const taban = ilk.kurus + (katkiFarki > 0n ? katkiFarki : 0n);
    return { ...temel, fark, farkOrani: taban > 0n ? Number(fark) / Number(taban) : undefined };
  };

  return {
    gunluk: olustur("gunluk"),
    haftalik: olustur("haftalik"),
    aylik: olustur("aylik"),
    yillik: olustur("yillik"),
  };
}

/** Mikro-lira → kuruş (float). Eksen kuruş konuşuyor; fon NAV'ının küsuratı çizimde kalsın. */
const fiyatKurusu = (f: BirimFiyat): number => Number(f) / 10_000;

/**
 * Bir sembolün GERÇEK kapanış fiyatlarını dört pencereye çevirir — pozisyon
 * detayındaki "Fiyat geçmişi".
 *
 * 🔴 Önceki hâl `portfoy-serisi.ts`teki örnek diziden eğri UYDURUYORDU:
 * THYAO/ASELS/TTE/XAU için kullanıcının hiç yaşamadığı bir geçmiş, geri
 * kalan her sembol için "güncel fiyatı çekilemedi". Artık `fiyatlar`
 * tablosundan geliyor (`sorgular.ts › sembolFiyatGecmisi`).
 *
 * İki noktadan az fiyat varsa `null` — tek nokta düz çizgi olurdu.
 */
export function fiyatPeriyotlari(
  noktalar: readonly FiyatNoktasi[],
): Record<PortfoyPeriyot, PeriyotVerisi> | null {
  if (noktalar.length < 2) return null;

  const olustur = (p: PortfoyPeriyot): PeriyotVerisi => {
    const pencere = pencereAl(noktalar, p);
    return periyot(
      pencere.noktalar.map((n) => ({
        etiket: pencere.bicimle(yerelGun(n.tarih)),
        deger: fiyatKurusu(n.fiyat),
      })),
      pencere.aciklama,
    );
  };

  return {
    gunluk: olustur("gunluk"),
    haftalik: olustur("haftalik"),
    aylik: olustur("aylik"),
    yillik: olustur("yillik"),
  };
}

/** Sparkline kaç nokta çizsin. 13 ≈ ayda bir örnek; 64px'lik çizime sığıyor. */
const SPARK_NOKTA = 13;

/**
 * Liste satırındaki mini trend — son bir yılın kapanışları, TL.
 *
 * Sunucuda hesaplanıyor (`portfoy/page.tsx`): satır başına 365 fiyatı istemciye
 * taşımak 13 noktalık bir çizgi için gereksiz yük olurdu.
 *
 * Fiyatı olmayan pozisyonda boş dizi — `Sparkline` 2 noktadan azını çizmiyor.
 */
export function fiyatSparkline(noktalar: readonly FiyatNoktasi[]): number[] {
  const seri = pencereAl(noktalar, "yillik").noktalar;
  if (seri.length < 2) return [];

  const tl = (n: FiyatNoktasi | undefined) => (n === undefined ? 0 : Number(n.fiyat) / 1_000_000);
  const adim = Math.max(1, Math.floor((seri.length - 1) / (SPARK_NOKTA - 1)));
  const sonuc: number[] = [];
  for (let i = 0; i < seri.length - 1; i += adim) sonuc.push(tl(seri[i]));

  /* Son nokta ayrıca: adım seriyi tam bölmediğinde bugünün fiyatı — kullanıcının
     en çok baktığı değer — çizimin dışında kalıyordu. */
  sonuc.push(tl(seri.at(-1)));
  return sonuc;
}

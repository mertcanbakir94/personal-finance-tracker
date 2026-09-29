/**
 * Portföy zaman serileri — periyot TANIMLARI ve tasarım fazının sentetik
 * toplam değer eğrisi.
 *
 * Üreteç ortak katmanda (`zaman-serisi.ts`): hash'lenmiş dalgalanma, sabit
 * bitiş, çivilenmiş çapalar. Burada yalnızca **portföye özgü çapalar** var.
 *
 * 🔴 Gerçek veri buradan GEÇMEZ. Portföy değeri ve pozisyon fiyat geçmişi
 * `lib/deger-serisi.ts`te, `fiyatlar` tablosundan türüyor; bu dosyadan yalnızca
 * pencere uzunlukları, açıklamalar ve etiket biçimi paylaşılıyor.
 */

import { toplamYatirimDegeri, toplamYatirimFarki } from "./portfoy-veri";
import {
  ayFmt,
  type Capa,
  capaliDeger,
  gunAyFmt,
  gunPenceresi,
  type PeriyotVerisi,
  periyot,
  sapma,
} from "./zaman-serisi";

/**
 * 🔴 SEGMENTLER PENCERE SEÇİYOR, GRANÜLERLİK DEĞİL — `net-servet-serisi.ts`
 * ile aynı sözleşme (Apple Stocks'taki 1G/1H/1A/1Y mantığı).
 *
 * Eskiden `1 Ay · 6 Ay · 1 Yıl` idi. Aynı uygulamada iki ayrı zaman kontrolü
 * vardı: Özet'te Günlük/Haftalık/Aylık/Yıllık, Portföy'de 1 Ay/6 Ay/1 Yıl.
 * Kullanıcı iki ekran arasında geçerken hangi aralığa baktığını yeniden
 * öğrenmek zorunda kalıyordu. Tek sözleşme, tek okuma.
 */
export type PortfoyPeriyot = "gunluk" | "haftalik" | "aylik" | "yillik";

/**
 * Pencere uzunlukları, gün.
 *
 * 🔴 `export` — periyot TANIMI bu dosyaya ait, sentetik üreteç değil. Gerçek
 * değer serisi (`lib/deger-serisi.ts`) aynı pencereleri kullanıyor; ikinci bir
 * yerde 30/182/365 yazsaydım biri değişince diğeri sessizce ayrışırdı ve aynı
 * "1 Ay" düğmesi iki ekranda iki farklı aralık gösterirdi.
 */
export const PENCERE: Record<PortfoyPeriyot, number> = {
  /* 🔴 GÜNLÜK 1 DEĞİL 2. Pencere "son N noktayı al" diye çalışıyor; 1 yazsaydım
     tek nokta kalırdı ve `AlanGrafik` iki noktadan azında hiçbir şey çizmiyor —
     sekme kalıcı olarak boş görünürdü. Fiyatlar günde bir kez kapanışla
     yazılıyor (gün içi bilerek yok, 12 Ağu 2026 kullanıcı kararı), dolayısıyla
     "son 24 saat" bu veride tam olarak DÜN KAPANIŞ → BUGÜN KAPANIŞ demek. */
  gunluk: 2,
  haftalik: 7,
  aylik: 30,
  yillik: 365,
};

/* Etiketler `net-servet-serisi.ts › PERIYOTLAR` ile BİREBİR aynı — iki kontrol
   yan yana geldiğinde aynı kelimeler aynı aralığı göstermeli. */
export const PORTFOY_PERIYOTLARI = [
  { deger: "gunluk" as const, etiket: "Günlük" },
  { deger: "haftalik" as const, etiket: "Haftalık" },
  { deger: "aylik" as const, etiket: "Aylık" },
  { deger: "yillik" as const, etiket: "Yıllık" },
];

/**
 * X ekseni etiketi.
 *
 * 🔴 120 GÜNÜN ALTINDA GÜN-AY ("5 Tem"), üstünde ay adı ("Tem").
 *
 * Ölçüldü: 182 günlük bir pencere ay adıyla etiketlenince eksen
 * `Şub · Mar · Mar · Nis…` çıkıyordu — tick adımı 26 güne oturuyor, 5 Mart ile
 * 31 Mart aynı "Mar" etiketine düşüyor. 365 günde ise tersi geçerli: gün
 * numarası eksende bilgi taşımadan yer kaplıyor. Eşik ikisinin arasında.
 */
/**
 * 🔴 BİÇİM PENCERENİN ADINDAN DEĞİL, KAÇ GÜN ÇİZİLDİĞİNDEN geliyor.
 *
 * Önce `p === "yillik" ? ay : gün-ay` diye yazılıydı. Fiyat geçmişi 31 günken
 * "Yıllık" sekmesi seçilince eksen `Tem Tem Tem Tem Tem Tem Tem Ağu Ağu Ağu
 * Ağu` çıkıyordu (12 Ağu 2026'da ölçüldü) — on bir tick, iki ayrı etiket.
 * Tekrar eden etiket okuyucuya farklı noktaların aynı zamana düştüğünü söyler.
 * Pencere adı bir NİYET; ekranda ne olduğunu seri belirliyor.
 */
export const AY_ADI_ESIGI = 120;

export const etiketBicimi = (gunSayisi: number) =>
  gunSayisi > AY_ADI_ESIGI ? (d: Date) => ayFmt.format(d) : (d: Date) => gunAyFmt.format(d);

export const etiketle = (p: PortfoyPeriyot) => etiketBicimi(PENCERE[p]);

/* ⚠️ Günlük pencerede SAAT etiketi YOK, gün-ay var — `net-servet-serisi`den
   ayrıldığı tek nokta. Orada seri saatlik üretiliyor; burada iki günlük kapanış
   var, "14:00" yazmak olmayan bir gün içi çözünürlük iddia etmek olurdu. */

export const ACIKLAMA: Record<PortfoyPeriyot, string> = {
  gunluk: "Son 24 saat",
  haftalik: "Son 7 gün",
  aylik: "Son 30 gün",
  yillik: "Son 12 ay",
};

/**
 * Yatırım varlıkları net servetten daha oynak: altın, döviz ve hisse aynı anda
 * hareket ediyor, aralarında dengeleyici bir vadesiz bakiye yok.
 */
const PORTFOY_DALGA = 0.004;

/**
 * Toplam yatırım değeri çapaları.
 *
 * · gün 0  = `toplamYatirimDegeri` — grafiğin bittiği yer başlıktaki rakamla
 *   birebir aynı olmak zorunda.
 * · gün 30 = gün 0 − `toplamYatirimFarki` — hesapların 30 günlük değişim
 *   toplamı, dolayısıyla "Aylık" pencerenin farkı ona eşit çıkıyor.
 *
 * Gerisi yıllık ~%38 ile geriye üretiliyor: net servetin %43'ünün altında,
 * çünkü o toplamın içinde maaşla büyüyen cüzdan bakiyesi de var; yatırım tarafı
 * yalnızca değerlemeyle büyüyor.
 */
function portfoyCapalari(): Capa[] {
  const bugun = Number(toplamYatirimDegeri);
  const otuzGunOnce = Number(toplamYatirimDegeri - toplamYatirimFarki);
  const liste: Capa[] = [
    { gun: 0, deger: bugun },
    { gun: 30, deger: otuzGunOnce },
  ];

  const aylikOran = 1.38 ** (1 / 12);
  let deger = otuzGunOnce;

  // 365 günlük pencereyi rahatça kapsasın diye 14 ay geriye
  for (let ay = 2; ay <= 14; ay++) {
    deger = (deger / aylikOran) * (1 + sapma(ay * 6151) * 0.014);
    liste.push({ gun: ay * 30, deger });
  }

  return liste;
}

const PORTFOY_CAPALARI = portfoyCapalari();

const portfoyDegeri = (gun: number): number => capaliDeger(PORTFOY_CAPALARI, gun, PORTFOY_DALGA);

const portfoyPeriyodu = (p: PortfoyPeriyot): PeriyotVerisi =>
  periyot(gunPenceresi(PENCERE[p], portfoyDegeri, etiketle(p)), ACIKLAMA[p]);

export const portfoyPeriyotlari: Record<PortfoyPeriyot, PeriyotVerisi> = {
  gunluk: portfoyPeriyodu("gunluk"),
  haftalik: portfoyPeriyodu("haftalik"),
  aylik: portfoyPeriyodu("aylik"),
  yillik: portfoyPeriyodu("yillik"),
};

/*
 * ⛔ POZİSYON FİYAT SERİSİ BURADAN KALDIRILDI (29 Eyl 2026).
 *
 * `fiyatPeriyodu` / `fiyatSparkline` örnek dizideki (`portfoy-veri.ts`)
 * pozisyonu arıyor ve lot fiyatlarının arasına dalga uyduruyordu. Gerçek
 * pozisyon detayı ve liste satırları bu fonksiyonları çağırdığı için
 * THYAO/ASELS/TTE/XAU'da kullanıcının hiç yaşamadığı bir eğri, diğer her
 * sembolde "güncel fiyatı çekilemedi" görünüyordu. Gerçek seri `fiyatlar`
 * tablosundan, sunucuda kuruluyor: `lib/deger-serisi.ts › fiyatPeriyotlari`.
 */

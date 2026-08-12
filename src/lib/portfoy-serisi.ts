/**
 * Portföy zaman serileri — toplam değer eğrisi ve pozisyon fiyat geçmişi.
 *
 * Üreteç ortak katmanda (`zaman-serisi.ts`): hash'lenmiş dalgalanma, sabit
 * bitiş, çivilenmiş çapalar. Burada yalnızca **portföye özgü çapalar** var.
 *
 * 🔴 Fiyat çapaları LOTLARDAN geliyor. Kullanıcının girdiği her alış/satış
 * fiyatı o günün gerçekten gözlenmiş bir fiyatı; eğri onların içinden geçiyor.
 * Bağımsız uydurulmuş bir seri, lot listesindeki "6 Kas 2025 · 3.440,00 ₺"
 * satırıyla grafikteki aynı günün değerini çelişkiye düşürürdü.
 *
 * 🔴 İlk alıştan öncesi DÜZ uzatılır (carry-forward), aşağı doğru uydurulmaz.
 * Elde olmayan bir dönemin fiyatını çizmek, kullanıcının hiç yaşamadığı bir
 * geçmişi rapor etmek olur.
 *
 * 🔴 Fiyatı çekilemeyen pozisyonun serisi YOK — `null` döner (AGENTS §3).
 * Çağıran bunu boş duruma çevirir, sıfırdan bir eğri çizmez.
 */

import type { BirimFiyat } from "./para";
import {
  type Pozisyon,
  pozisyonBul,
  sembolunLotlari,
  toplamYatirimDegeri,
  toplamYatirimFarki,
} from "./portfoy-veri";
import {
  ayFmt,
  type Capa,
  capaliDeger,
  gunAyFmt,
  gunFarki,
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
/** Tek bir enstrümanın günlük oynaklığı — sepetin belirgin biçimde üstünde. */
const FIYAT_DALGA = 0.012;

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

/**
 * Bir sembolün fiyat çapaları: bugün son kapanış, geçmişte her alış/satış günü.
 *
 * Temettü çapa DEĞİL — temettünün birim fiyatı yok, tahsil edilen bir tutar var.
 * Aynı güne düşen iki işlem varsa sonuncusu kalıyor: çapa listesi gün'e göre
 * tekil ve artan olmak zorunda, yoksa aradaki geçişte sıfıra bölünür.
 */
function fiyatCapalari(pozisyon: Pozisyon): Capa[] | null {
  if (pozisyon.sonFiyat === null) return null;

  /* 🔴 Çapa ekseni KURUŞ (`AlanNoktasi.deger` sözleşmesi), fiyat alanları ise
     mikro-lira. Ham `Number()` geçseydi eksen 10.000 katına çıkardı. */
  const kurusa = (f: BirimFiyat) => Number(f) / 10_000;

  const gunler = new Map<number, number>([[0, kurusa(pozisyon.sonFiyat)]]);

  for (const lot of sembolunLotlari(pozisyon.sembol)) {
    if (lot.islem === "temettu" || lot.birimFiyat === null) continue;
    const gun = gunFarki(lot.tarih);
    if (gun <= 0) continue;
    gunler.set(gun, kurusa(lot.birimFiyat));
  }

  return [...gunler.entries()].sort((a, b) => a[0] - b[0]).map(([gun, deger]) => ({ gun, deger }));
}

/** Sembolden değişmez bir tohum — dalgalanma her enstrümanda farklı kıvrılsın. */
const sembolTohumu = (sembol: string): number =>
  [...sembol].reduce((t, harf) => Math.imul(t, 31) + harf.charCodeAt(0), 7);

/** Pozisyonun birim fiyat serisi — kuruş. Fiyatı yoksa `null`. */
export function fiyatPeriyodu(sembol: string, periyotAdi: PortfoyPeriyot): PeriyotVerisi | null {
  const pozisyon = pozisyonBul(sembol);
  if (!pozisyon) return null;

  const capalar = fiyatCapalari(pozisyon);
  // Tek çapa düz çizgi demek; grafik yerine boş durum göstermek daha dürüst.
  if (!capalar || capalar.length < 2) return null;

  const tohum = sembolTohumu(pozisyon.sembol);
  const deger = (gun: number) => capaliDeger(capalar, gun, FIYAT_DALGA, tohum);

  return periyot(
    gunPenceresi(PENCERE[periyotAdi], deger, etiketle(periyotAdi)),
    ACIKLAMA[periyotAdi],
  );
}

/** Üç pencerenin tamamı; fiyatı olmayan pozisyonda `null`. */
export function fiyatPeriyotlari(sembol: string): Record<PortfoyPeriyot, PeriyotVerisi> | null {
  const gunluk = fiyatPeriyodu(sembol, "gunluk");
  const haftalik = fiyatPeriyodu(sembol, "haftalik");
  const aylik = fiyatPeriyodu(sembol, "aylik");
  const yillik = fiyatPeriyodu(sembol, "yillik");
  if (!gunluk || !haftalik || !aylik || !yillik) return null;
  return { gunluk, haftalik, aylik, yillik };
}

/** Sparkline kaç nokta çizsin. 13 ≈ ayda bir örnek; 64px'lik çizime sığıyor. */
const SPARK_NOKTA = 13;

/**
 * Liste satırındaki mini trend — TL (kuruş değil): `Sparkline` ham sayı ölçüyor,
 * birim önemsiz ama kuruş vermek gereksiz büyük sayılarla çalışmak olurdu.
 *
 * Fiyatı olmayan pozisyonda boş dizi döner; `Sparkline` 2 noktadan azında zaten
 * hiçbir şey çizmiyor.
 */
export function fiyatSparkline(sembol: string): number[] {
  const veri = fiyatPeriyodu(sembol, "yillik");
  if (!veri) return [];

  const adim = Math.max(1, Math.floor((veri.seri.length - 1) / (SPARK_NOKTA - 1)));
  const noktalar: number[] = [];
  for (let i = 0; i < veri.seri.length; i += adim) noktalar.push((veri.seri[i]?.deger ?? 0) / 100);

  /* Son nokta ayrıca ekleniyor: adım seriyi tam bölmediğinde bugünün fiyatı —
     kullanıcının en çok baktığı değer — çizimin dışında kalıyordu. */
  const son = veri.seri[veri.seri.length - 1]?.deger;
  if (son !== undefined) noktalar.push(son / 100);
  return noktalar;
}

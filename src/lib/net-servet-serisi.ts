import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import { netServet, netServetFarki } from "./ornek-veri";
import {
  ayFmt,
  type Capa,
  capaliDeger,
  gunAyFmt,
  gunPenceresi,
  haftaGunuFmt,
  type PeriyotVerisi,
  periyot,
  saatFmt,
  sapma,
  tarihSaat,
} from "./zaman-serisi";

/**
 * Net servet zaman serisi — dört PENCERE, tek temel seri.
 *
 * 🔴 Segmentler granülerlik değil **pencere** seçiyor (Apple Stocks'taki
 * 1G/1H/1A/1Y ile aynı mantık):
 *
 * | Segment  | Pencere      | Nokta   | X ekseni  |
 * |----------|--------------|---------|-----------|
 * | Günlük   | son 24 saat  | saatlik | 14:00     |
 * | Haftalık | son 7 gün    | günlük  | Pzt       |
 * | Aylık    | son 30 gün   | günlük  | 5 Tem     |
 * | Yıllık   | son 365 gün  | günlük  | Ağu       |
 *
 * Üreteç (hash'lenmiş dalgalanma, sabit bitiş, çivilenmiş çapalar) ortak
 * katmanda: `zaman-serisi.ts`. Portföy değeri ve pozisyon fiyat geçmişi aynı
 * motoru kullanıyor. Burada yalnızca **net servete özgü** çapalar ve pencere
 * tanımları duruyor.
 *
 * ⚠️ Faz 1: sentetik. Faz 2'de anlık görüntü tablosundan gelecek; pencereleme
 * ve etiketleme mantığı aynen kullanılabilir.
 */

export type { PeriyotVerisi };

const GUNLUK_SAAT = 24;
const HAFTALIK_GUN = 7;
const AYLIK_GUN = 30;
const YILLIK_GUN = 365;

/** Net servet günden güne ‰3,5 oynar — para giriş çıkışı seyrek. */
const GUNLUK_DALGA = 0.0035;
/** Gün içi dalgalanma daha küçük: yalnızca kur/altın/hisse hareketi. */
const SAATLIK_DALGA = 0.0012;

export type Periyot = "gunluk" | "haftalik" | "aylik" | "yillik";

export const PERIYOTLAR = [
  { deger: "gunluk" as const, etiket: "Günlük" },
  { deger: "haftalik" as const, etiket: "Haftalık" },
  { deger: "aylik" as const, etiket: "Aylık" },
  { deger: "yillik" as const, etiket: "Yıllık" },
];

/**
 * Aylık çapalar.
 *
 * 🔴 İki çapa örnek veriye ÇİVİLENMİŞ:
 * · gün 0  = `netServet` — grafiğin bittiği yer hero'daki rakamla aynı olmak
 *   zorunda, yoksa ekran kendi kendini yalanlar.
 * · gün 30 = `netServet − netServetFarki` — `netServetFarki` hesapların 30
 *   GÜNLÜK değişim toplamı, dolayısıyla **Aylık** pencerenin farkı ona birebir
 *   eşit çıkıyor. (Önce Günlük'e çivilenmişti; pencere 24 saate inince oraya
 *   ait olmadığı ortaya çıktı.)
 *
 * Gerisi yıllık ~%43 büyümeyle geriye üretiliyor — TL bazlı net servet
 * enflasyonla birlikte hızlı büyür.
 */
function capalar(): Capa[] {
  const liste: Capa[] = [
    { gun: 0, deger: Number(netServet) },
    { gun: AYLIK_GUN, deger: Number(netServet - netServetFarki) },
  ];

  const aylikOran = 1.43 ** (1 / 12);
  let deger = Number(netServet - netServetFarki);

  // 365 günlük pencereyi rahatça kapsasın diye 14 ay geriye
  for (let ay = 2; ay <= 14; ay++) {
    deger = (deger / aylikOran) * (1 + sapma(ay * 7919) * 0.012);
    liste.push({ gun: ay * AYLIK_GUN, deger });
  }

  return liste;
}

const CAPALAR = capalar();

const gunlukDeger = (gun: number): number => capaliDeger(CAPALAR, gun, GUNLUK_DALGA);

/**
 * Bir saatin değeri — son 24 saat için gün 1 ile gün 0 arasında geçiş.
 * Uçlarda sıfırlanıyor ki günlük seriyle dikişsiz birleşsin.
 */
function saatlikDeger(saat: number): number {
  const t = saat / GUNLUK_SAAT;
  const taban = gunlukDeger(1) + (gunlukDeger(0) - gunlukDeger(1)) * (1 - t);
  return taban * (1 + sapma(saat * 104_729) * SAATLIK_DALGA * Math.sin(Math.PI * t));
}

function gunlukNoktalar(): AlanNoktasi[] {
  return Array.from({ length: GUNLUK_SAAT + 1 }, (_, i) => {
    const saat = GUNLUK_SAAT - i;
    return { etiket: saatFmt.format(tarihSaat(saat)), deger: Math.round(saatlikDeger(saat)) };
  });
}

export const netServetPeriyotlari: Record<Periyot, PeriyotVerisi> = {
  gunluk: periyot(gunlukNoktalar(), `Son ${GUNLUK_SAAT} saat`),
  haftalik: periyot(
    gunPenceresi(HAFTALIK_GUN, gunlukDeger, (d) => haftaGunuFmt.format(d)),
    `Son ${HAFTALIK_GUN} gün`,
  ),
  aylik: periyot(
    gunPenceresi(AYLIK_GUN, gunlukDeger, (d) => gunAyFmt.format(d)),
    `Son ${AYLIK_GUN} gün`,
  ),
  yillik: periyot(
    gunPenceresi(YILLIK_GUN, gunlukDeger, (d) => ayFmt.format(d)),
    `Son ${YILLIK_GUN} gün`,
  ),
};

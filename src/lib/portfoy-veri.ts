/** Synthetic sample portfolio. Lots are the source; positions are derived from them. */

import type { Dilim } from "@/components/grafik/seri";
import type { IkonAdi } from "@/components/ikon";
import type { HesapTipi } from "@/config/taksonomi";
import { hesaplar } from "./ornek-veri";
import { type BirimFiyat, birimMaliyet, carp, fiyatToplami, type Kurus } from "./para";

export type VarlikSinifi = "altin" | "hisse" | "fon" | "doviz";

export const VARLIK_SINIFI_ADI: Record<VarlikSinifi, string> = {
  altin: "Değerli maden",
  hisse: "Hisse",
  fon: "Fon",
  doviz: "Döviz",
};

export const VARLIK_SINIFI_IKONU: Record<VarlikSinifi, IkonAdi> = {
  altin: "gem",
  hisse: "chart-histogram",
  fon: "chart-line-up",
  doviz: "coins",
};

/** List order, same as `/ayarlar/enstrumanlar`. */
export const SINIF_SIRASI: readonly VarlikSinifi[] = ["altin", "doviz", "hisse", "fon"];

/** Lot transaction type. */
export type LotIslemi = "alis" | "satis" | "temettu";

export const LOT_ISLEM_ADI: Record<LotIslemi, string> = {
  alis: "Alış",
  satis: "Satış",
  temettu: "Temettü",
};

export interface Lot {
  id: string;
  sembol: string;
  islem: LotIslemi;
  tarih: string;
  adet: number;
  birimFiyat: BirimFiyat | null;
  tutar: Kurus | null;
  komisyon: Kurus;
  kurum?: string;
  not?: string;
}

/** Sample lots. */
export const lotlar: readonly Lot[] = [
  {
    id: "lot-xau-1",
    sembol: "XAU",
    islem: "alis",
    tarih: "2024-03-14",
    adet: 100,
    birimFiyat: 2180_000000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Kasa",
    not: "Düğün takısı bozdurulup gram altına çevrildi",
  },
  {
    id: "lot-xau-2",
    sembol: "XAU",
    islem: "alis",
    tarih: "2025-01-20",
    adet: 90,
    birimFiyat: 2740_000000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Kasa",
  },
  {
    id: "lot-xau-3",
    sembol: "XAU",
    islem: "alis",
    tarih: "2025-11-06",
    adet: 60,
    birimFiyat: 3440_000000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Banka kasası",
  },

  {
    id: "lot-thyao-1",
    sembol: "THYAO",
    islem: "alis",
    tarih: "2025-02-11",
    adet: 900,
    birimFiyat: 189_000000n,
    tutar: null,
    komisyon: 34020n,
    kurum: "İş Yatırım",
  },
  {
    id: "lot-thyao-2",
    sembol: "THYAO",
    islem: "alis",
    tarih: "2025-06-03",
    adet: 500,
    birimFiyat: 236_000000n,
    tutar: null,
    komisyon: 23600n,
    kurum: "İş Yatırım",
  },
  {
    id: "lot-thyao-3",
    sembol: "THYAO",
    islem: "satis",
    tarih: "2026-01-15",
    adet: 200,
    birimFiyat: 271_500000n,
    tutar: null,
    komisyon: 10860n,
    kurum: "İş Yatırım",
  },
  {
    id: "lot-thyao-4",
    sembol: "THYAO",
    islem: "temettu",
    tarih: "2026-06-24",
    adet: 0,
    birimFiyat: null,
    tutar: 486000n,
    komisyon: 0n,
    kurum: "İş Yatırım",
    not: "Stopaj sonrası ele geçen",
  },

  {
    id: "lot-asels-1",
    sembol: "ASELS",
    islem: "alis",
    tarih: "2025-09-22",
    adet: 250,
    birimFiyat: 194_000000n,
    tutar: null,
    komisyon: 9700n,
    kurum: "İş Yatırım",
  },
  {
    id: "lot-asels-2",
    sembol: "ASELS",
    islem: "alis",
    tarih: "2026-05-07",
    adet: 150,
    birimFiyat: 162_000000n,
    tutar: null,
    komisyon: 4860n,
    kurum: "İş Yatırım",
  },

  {
    id: "lot-tte-1",
    sembol: "TTE",
    islem: "alis",
    tarih: "2025-07-18",
    adet: 13500,
    birimFiyat: 18_800000n,
    tutar: null,
    komisyon: 0n,
    kurum: "İş Portföy",
  },
  {
    id: "lot-tte-2",
    sembol: "TTE",
    islem: "alis",
    tarih: "2026-04-02",
    adet: 5000,
    birimFiyat: 22_500000n,
    tutar: null,
    komisyon: 0n,
    kurum: "İş Portföy",
  },

  {
    id: "lot-usd-1",
    sembol: "USD",
    islem: "alis",
    tarih: "2023-11-08",
    adet: 8000,
    birimFiyat: 28_150000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Garanti BBVA",
  },
  {
    id: "lot-usd-2",
    sembol: "USD",
    islem: "alis",
    tarih: "2025-01-16",
    adet: 4200,
    birimFiyat: 41_300000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Garanti BBVA",
  },
  {
    id: "lot-usd-3",
    sembol: "USD",
    islem: "alis",
    tarih: "2026-02-04",
    adet: 2000,
    birimFiyat: 59_110000n,
    tutar: null,
    komisyon: 0n,
    kurum: "Garanti BBVA",
  },
];

/** Sample corporate actions. */
export type KurumsalTip = "bedelsiz" | "bedelli" | "split" | "fon_birlesme";

export const KURUMSAL_ADI: Record<KurumsalTip, string> = {
  bedelsiz: "Bedelsiz",
  bedelli: "Bedelli",
  split: "Split",
  fon_birlesme: "Fon birleşmesi",
};

export const KURUMSAL_ACIKLAMA: Record<KurumsalTip, string> = {
  bedelsiz: "Adet artar, para çıkmaz. Birim fiyat oranla düşer.",
  bedelli: "Rüçhan hakkı — belirlenen fiyattan yeni pay alınır.",
  split: "Pay bölünmesi. Adet çarpanla artar, fiyat aynı oranda düşer.",
  fon_birlesme: "Fon başka bir fona devrolur; paylar dönüşüm oranıyla aktarılır.",
};

export interface KurumsalAksiyon {
  id: string;
  sembol: string;
  tip: KurumsalTip;
  tarih: string;
  oran: number | null;
  aciklama: string;
}

export const kurumsalAksiyonlar: readonly KurumsalAksiyon[] = [];

interface EnstrumanTanimi {
  sembol: string;
  ad: string;
  sinif: VarlikSinifi;
  birim: string;
  sonFiyat: BirimFiyat | null;
  fiyatTarihi: string | null;
  not?: string;
}

const ENSTRUMANLAR: readonly EnstrumanTanimi[] = [
  {
    sembol: "XAU",
    ad: "Gram altın",
    sinif: "altin",
    birim: "gram",
    sonFiyat: 3696_000000n,
    fiyatTarihi: "2026-08-07",
    not: "Cuma kapanışı — ons piyasası hafta sonu kapalı",
  },
  {
    sembol: "THYAO",
    ad: "Türk Hava Yolları",
    sinif: "hisse",
    birim: "adet",
    sonFiyat: 289_000000n,
    fiyatTarihi: "2026-08-07",
  },
  {
    sembol: "ASELS",
    ad: "Aselsan",
    sinif: "hisse",
    birim: "adet",
    sonFiyat: 162_500000n,
    fiyatTarihi: "2026-08-07",
  },
  {
    sembol: "TTE",
    ad: "İş Portföy Teknoloji Fonu",
    sinif: "fon",
    birim: "pay",
    sonFiyat: 20_890000n,
    fiyatTarihi: "2026-08-06",
    not: "6 Ağu fiyatı — fonlar günde bir kez, ertesi gün açıklanır",
  },
  {
    sembol: "USD",
    ad: "Amerikan doları",
    sinif: "doviz",
    birim: "USD",
    sonFiyat: null,
    fiyatTarihi: null,
    not: "7 Ağu kuru çekilemedi",
  },
];

export interface Pozisyon {
  sembol: string;
  ad: string;
  sinif: VarlikSinifi;
  adet: number;
  birim: string;
  lotSayisi: number;
  maliyet: Kurus;
  ortMaliyet: BirimFiyat;
  sonFiyat: BirimFiyat | null;
  deger: Kurus | null;
  kz: Kurus | null;
  kzOran: number | null;
  temettu: Kurus;
  /** Realised profit and loss in kuruş. */
  realizeKz?: Kurus;
  fiyatTarihi: string | null;
  not?: string;
  sonIslem: string | null;
}

export function sembolunLotlari(sembol: string): readonly Lot[] {
  return lotlar.filter((l) => l.sembol === sembol).sort((a, b) => a.tarih.localeCompare(b.tarih));
}

/** Cash value of a lot in kuruş. The commission is added to buys and deducted from sells. */
export function lotTutari(lot: Lot): Kurus {
  if (lot.islem === "temettu") return lot.tutar ?? 0n;
  const brut = fiyatToplami(lot.birimFiyat ?? 0n, lot.adet);
  return lot.islem === "alis" ? brut + lot.komisyon : brut - lot.komisyon;
}

/** Weighted average cost ledger. Lots are processed in chronological order. */
function pozisyonHesapla(tanim: EnstrumanTanimi): Pozisyon {
  const kendi = sembolunLotlari(tanim.sembol);

  let miktar = 0;
  let maliyet: Kurus = 0n;
  let temettu: Kurus = 0n;

  for (const lot of kendi) {
    if (lot.islem === "temettu") {
      temettu += lot.tutar ?? 0n;
      continue;
    }

    if (lot.islem === "alis") {
      maliyet += fiyatToplami(lot.birimFiyat ?? 0n, lot.adet) + lot.komisyon;
      miktar += lot.adet;
      continue;
    }

    if (miktar <= 0) continue;
    const oran = Math.min(lot.adet / miktar, 1);
    maliyet -= carp(maliyet, oran);
    miktar = Math.max(0, miktar - lot.adet);
  }

  const adet = Number(miktar.toFixed(8));
  const ortMaliyet = birimMaliyet(maliyet, adet);
  const deger = tanim.sonFiyat === null ? null : fiyatToplami(tanim.sonFiyat, adet);
  const kz = deger === null ? null : deger - maliyet;
  const kzOran = kz === null || maliyet === 0n ? null : Number(kz) / Number(maliyet);

  return {
    sembol: tanim.sembol,
    ad: tanim.ad,
    sinif: tanim.sinif,
    adet,
    birim: tanim.birim,
    lotSayisi: kendi.length,
    maliyet,
    ortMaliyet,
    sonFiyat: tanim.sonFiyat,
    deger,
    kz,
    kzOran,
    temettu,
    fiyatTarihi: tanim.fiyatTarihi,
    not: tanim.not,
    sonIslem: kendi[kendi.length - 1]?.tarih ?? null,
  };
}

export const pozisyonlar: readonly Pozisyon[] = ENSTRUMANLAR.map(pozisyonHesapla).sort((a, b) => {
  if (a.deger === null) return b.deger === null ? 0 : 1;
  if (b.deger === null) return -1;
  return Number(b.deger - a.deger);
});

export function pozisyonBul(sembol: string): Pozisyon | undefined {
  return pozisyonlar.find((p) => p.sembol === sembol.toLocaleUpperCase("tr"));
}

export const fiyatliPozisyonlar: readonly Pozisyon[] = pozisyonlar.filter((p) => p.deger !== null);

/** Positions without a price are left out of the total. */
export const fiyatsizPozisyonlar: readonly Pozisyon[] = pozisyonlar.filter((p) => p.deger === null);

export const portfoyPiyasaDegeri: Kurus = fiyatliPozisyonlar.reduce(
  (t, p) => t + (p.deger ?? 0n),
  0n,
);

export const portfoyMaliyeti: Kurus = fiyatliPozisyonlar.reduce((t, p) => t + p.maliyet, 0n);

export const portfoyKz: Kurus = portfoyPiyasaDegeri - portfoyMaliyeti;

export const portfoyKzOran: number =
  portfoyMaliyeti === 0n ? 0 : Number(portfoyKz) / Number(portfoyMaliyeti);

export const toplamTemettu: Kurus = pozisyonlar.reduce((t, p) => t + p.temettu, 0n);

export const yatirimHesaplari = hesaplar.filter((h) => h.grup === "yatirim");

export const toplamYatirimDegeri: Kurus = yatirimHesaplari.reduce((t, h) => t + h.bakiye, 0n);

export const toplamYatirimFarki: Kurus = yatirimHesaplari.reduce((t, h) => t + h.fark, 0n);

export const toplamYatirimFarkOrani: number =
  toplamYatirimDegeri === toplamYatirimFarki
    ? 0
    : Number(toplamYatirimFarki) / Number(toplamYatirimDegeri - toplamYatirimFarki);

/** Short slice names for the donut legend. */
export const DAGILIM_ADI: Record<HesapTipi, string> = {
  vadesiz: "Vadesiz",
  nakit: "Nakit",
  vadeli: "Vadeli",
  doviz: "Döviz",
  degerli_maden: "Altın",
  yatirim_fonu: "Fon",
  hisse: "Hisse",
  varlik: "Varlık",
  kredi_karti: "Kredi kartı",
  kmh: "KMH",
  kredi: "Kredi",
};

/** Donut slices, based on account balances. */
export const yatirimDagilimi: readonly Dilim[] = yatirimHesaplari
  .map((h) => ({ ad: DAGILIM_ADI[h.tip], deger: Number(h.bakiye) }))
  .sort((a, b) => b.deger - a.deger);

/** Profit and loss contribution as two series. */
export const kzKatkisi = [...fiyatliPozisyonlar]
  .sort((a, b) => Number((b.kz ?? 0n) - (a.kz ?? 0n)))
  .map((p) => ({
    etiket: p.sembol,
    kazanc: Number(p.kz ?? 0n) > 0 ? Number(p.kz) : 0,
    kayip: Number(p.kz ?? 0n) < 0 ? Number(p.kz) : 0,
  }));

export const KZ_SERILERI = [
  { anahtar: "kazanc", ad: "Kâr", renk: "var(--seri-green)" },
  { anahtar: "kayip", ad: "Zarar", renk: "var(--seri-orange)" },
];

/** Buys, sells and dividends per year. */
export const yillikHareket = (() => {
  const yillar = new Map<
    string,
    { etiket: string; alis: number; satis: number; temettu: number }
  >();

  for (const lot of [...lotlar].sort((a, b) => a.tarih.localeCompare(b.tarih))) {
    const yil = lot.tarih.slice(0, 4);
    const satir = yillar.get(yil) ?? { etiket: yil, alis: 0, satis: 0, temettu: 0 };

    const tutar = Number(lotTutari(lot));
    if (lot.islem === "temettu") satir.temettu += tutar;
    else if (lot.islem === "alis") satir.alis += tutar;
    else satir.satis -= tutar;

    yillar.set(yil, satir);
  }

  return [...yillar.values()];
})();

export const HAREKET_SERILERI = [
  { anahtar: "alis", ad: "Alış", renk: "var(--seri-blue)" },
  { anahtar: "temettu", ad: "Temettü", renk: "var(--seri-green)" },
  { anahtar: "satis", ad: "Satış", renk: "var(--seri-orange)" },
];

export interface SinifOzeti {
  sinif: VarlikSinifi;
  pozisyonlar: readonly Pozisyon[];
  deger: Kurus | null;
  kz: Kurus | null;
}

export const sinifOzetleri: readonly SinifOzeti[] = SINIF_SIRASI.map((sinif) => {
  const grup = pozisyonlar.filter((p) => p.sinif === sinif);
  const fiyatli = grup.filter((p) => p.deger !== null);
  return {
    sinif,
    pozisyonlar: grup,
    deger: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.deger ?? 0n), 0n),
    kz: fiyatli.length === 0 ? null : fiyatli.reduce((t, p) => t + (p.kz ?? 0n), 0n),
  };
}).filter((o) => o.pozisyonlar.length > 0);

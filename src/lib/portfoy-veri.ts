/**
 * ⚠️ TASARIM AŞAMASI VERİSİ — sentetik, gerçek finansal veri değil.
 *
 * Yatırım defteri: **lotlar kaynak, pozisyon türetilmiş.**
 *
 * 🔴 POZİSYON ELLE YAZILMAZ. Önce `ornek-veri.ts` içinde `adet`, `ortMaliyet`,
 * `deger`, `kz` ve `kzOran` beş ayrı sayı olarak duruyordu. Beşi de aynı üç
 * girdinin (lotlar, son fiyat, komisyon) sonucu; elle tutulunca biri değişip
 * diğeri unutulduğunda hangisinin doğru olduğu anlaşılmıyordu. Şemadaki
 * `generated` kolon kararının aynısı: tek kaynak, gerisi türev.
 *
 * 🔴 AĞIRLIKLI ORTALAMA MALİYET, FIFO DEĞİL (feature-listesi §2). Vergi hesabı
 * yapılmayacak. Satış maliyeti **oransal** düşürür: 1.400 adetin 200'ünü
 * satınca maliyet tabanının 200/1400'ü çıkar, birim maliyet değişmez.
 * Komisyon alışta maliyete GİRER, satışta hasılattan düşer — maliyeti şişirmez.
 *
 * 🔴 Eksik fiyat `null` — sıfır ya da bugünün fiyatı YAZILMAZ (AGENTS §3).
 * Fiyatı çekilemeyen pozisyonun değeri de K/Z'si de `null`; ekranda "—" olur.
 *
 * Kurallar burada da geçerli: tutarlar `bigint` kuruş (AGENTS §1), tarihler
 * ISO `YYYY-MM-DD` (site-haritasi §5).
 */

import type { Dilim } from "@/components/grafik/seri";
import type { IkonAdi } from "@/components/ikon";
import type { HesapTipi } from "@/config/taksonomi";
import { hesaplar } from "./ornek-veri";
import { type BirimFiyat, birimMaliyet, carp, fiyatToplami, type Kurus } from "./para";

/** Fiyatlanabilir varlık sınıfları — `ornek-ayarlar.ts › Enstruman.sinif` ile aynı. */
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

/**
 * Liste sırası — `/ayarlar/enstrumanlar` ile birebir aynı (`SIRA` sabiti).
 * İki ekran aynı varlıkları farklı sırayla dizerse kullanıcı ikisini ayrı
 * listeler sanır.
 */
export const SINIF_SIRASI: readonly VarlikSinifi[] = ["altin", "doviz", "hisse", "fon"];

/**
 * Lot işlem tipi.
 *
 * `bedelsiz` · `bedelli` · `split` · `fon_birlesme` burada YOK: şema enum'ında
 * (`yatirim_islem_tipi`) duruyorlar ama giriş noktaları ayrı — `/portfoy/[sembol]`
 * detayındaki "Kurumsal aksiyon" akışı (ekle-akislari.md §4.3). Girişlerin ~%1'i
 * olan bir olayı kritik yola koymak yanlıştı.
 */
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
  /** ISO `YYYY-MM-DD` — işlemin gerçekleştiği gün */
  tarih: string;
  /** Alış/satışta miktar (kesirli olabilir: 12,5 gram); temettüde 0 */
  adet: number;
  /** Birim başına MİKRO-LİRA (`para.ts › BirimFiyat`). Temettüde `null`. */
  birimFiyat: BirimFiyat | null;
  /** Temettüde ELE GEÇEN toplam; alış/satışta `null` */
  tutar: Kurus | null;
  /** Aracı kurum komisyonu, kuruş */
  komisyon: Kurus;
  /** Aracı kurum · banka · altının durduğu yer */
  kurum?: string;
  not?: string;
}

/**
 * Lot defteri — kullanıcının "Yatırım ekle" akışıyla girdiği ham kayıtlar.
 * Faz 2'de `yatirim_islemleri` tablosundan gelecek; şekil bilerek aynı.
 */
export const lotlar: readonly Lot[] = [
  // ── Gram altın ── komisyonsuz: kuyumcu makası fiyata gömülü, ayrı satır değil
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

  // ── THYAO ── satış ve temettü içeren tek pozisyon: türetim mantığını sınıyor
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

  // ── ASELS ── zararda duran pozisyon: K/Z grafiğinin negatif tarafını besliyor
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

  // ── TTE ── fonda komisyon yok, fiyat T−1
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

  // ── USD ── fiyatı bugün çekilemeyen pozisyon: kısmi hata hâlini besliyor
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

/**
 * Kurumsal aksiyonlar — bedelsiz, bedelli, split, fon birleşmesi.
 *
 * ⚠️ Faz 1'de liste BİLEREK BOŞ. Kurumsal aksiyon adet ve birim fiyatı birlikte
 * değiştirir (ex-date'te fiyat düşer, adet artar, çarpım korunur); uygulanmayan
 * bir kaydı listelemek lot defteriyle çelişen bir pozisyon üretirdi. Detay
 * sayfası boş durumunu gösteriyor, giriş akışı çalışıyor — Faz 2'de kayıtla
 * birlikte türetim de devreye girecek.
 */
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
  /** Bedelsiz/split oranı (1 = %100) ya da bedelli fiyatı — tipe göre okunur */
  oran: number | null;
  aciklama: string;
}

export const kurumsalAksiyonlar: readonly KurumsalAksiyon[] = [];

/** Sembolün kimliği ve son fiyatı — lotlardan bağımsız, fiyat motorundan gelir. */
interface EnstrumanTanimi {
  sembol: string;
  ad: string;
  sinif: VarlikSinifi;
  /** Miktarın birimi — "gram", "adet", "pay", "USD" */
  birim: string;
  /** Son kapanış, birim başına MİKRO-LİRA. `null` = fiyat çekilemedi (0 YAZMA) */
  sonFiyat: BirimFiyat | null;
  /** Fiyatın AİT OLDUĞU gün — ISO. Hafta sonu/tatil burada görünür */
  fiyatTarihi: string | null;
  /** Fiyat neden bayat/eksik — kullanıcıya gösterilecek sakin açıklama */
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
  /** Elde kalan miktar — lotlardan TÜRETİLİR */
  adet: number;
  birim: string;
  /** Kaç lot kaydı var (temettü dâhil) */
  lotSayisi: number;
  /** Kalan miktarın toplam maliyeti (komisyon dâhil), kuruş */
  maliyet: Kurus;
  /** Ağırlıklı ortalama maliyet — birim başına MİKRO-LİRA */
  ortMaliyet: BirimFiyat;
  /** Son kapanış — birim başına MİKRO-LİRA. `null` = fiyat çekilemedi (0 YAZMA) */
  sonFiyat: BirimFiyat | null;
  /** Piyasa değeri, kuruş. Fiyat yoksa `null` */
  deger: Kurus | null;
  /** Realize olmamış K/Z, kuruş */
  kz: Kurus | null;
  kzOran: number | null;
  /** Bugüne kadar tahsil edilen temettü, kuruş */
  temettu: Kurus;
  /**
   * Satışlardan GERÇEKLEŞEN K/Z, kuruş — ele geçen eksi satılan payın
   * ortalama maliyeti. Yalnızca gerçek veride dolu; örnek pozisyonlarda yok.
   */
  realizeKz?: Kurus;
  /** Fiyatın AİT OLDUĞU gün — ISO */
  fiyatTarihi: string | null;
  not?: string;
  /** En son işlem gören lotun tarihi — ISO */
  sonIslem: string | null;
}

/** Bir sembolün lotları, kronolojik. Detay sayfası ve türetim aynı sırayı ister. */
export function sembolunLotlari(sembol: string): readonly Lot[] {
  return lotlar.filter((l) => l.sembol === sembol).sort((a, b) => a.tarih.localeCompare(b.tarih));
}

/**
 * Bir lotun para karşılığı — kuruş, işlemin yönüne göre okunur.
 *
 * Komisyon alışta tutarı BÜYÜTÜR (cepten çıkan para), satışta KÜÇÜLTÜR (ele
 * geçen para). Hesap tek yerde: liste satırı, yıllık özet ve detay sayfası aynı
 * fonksiyonu çağırıyor, aksi hâlde aynı lot iki ekranda iki farklı tutar
 * gösterebilirdi.
 */
export function lotTutari(lot: Lot): Kurus {
  if (lot.islem === "temettu") return lot.tutar ?? 0n;
  /* 🔴 `carp()` DEĞİL: o kuruş × oran yapıyordu ve fon fiyatını kuruşa
     yuvarlıyordu. `fiyatToplami` mikro-lirayı bigint'te çarpıp TEK yuvarlamayı
     sonda yapıyor (`para.ts`). */
  const brut = fiyatToplami(lot.birimFiyat ?? 0n, lot.adet);
  return lot.islem === "alis" ? brut + lot.komisyon : brut - lot.komisyon;
}

/**
 * Ağırlıklı ortalama maliyet defteri.
 *
 * Lotlar kronolojik işlenir: alış maliyeti ve miktarı artırır, satış ikisini de
 * ORANSAL düşürür, temettü yalnızca tahsilat toplamına girer. Sıra önemli —
 * satış o ana kadarki ortalamayı kullanır, sonradan gelen alış geçmişi
 * değiştiremez.
 */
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

    /* Satış: elde olandan fazlası satılamaz — açığa satış bu üründe yok.
       Komisyon burada maliyete EKLENMEZ, hasılattan düşer. */
    if (miktar <= 0) continue;
    const oran = Math.min(lot.adet / miktar, 1);
    maliyet -= carp(maliyet, oran);
    miktar = Math.max(0, miktar - lot.adet);
  }

  /* Kayan nokta artığını temizle: aksi hâlde adet alanında
     "1199,9999999999998 adet" görünürdü. */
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

/** Pozisyonlar — piyasa değerine göre büyükten küçüğe; fiyatsızlar sonda. */
export const pozisyonlar: readonly Pozisyon[] = ENSTRUMANLAR.map(pozisyonHesapla).sort((a, b) => {
  if (a.deger === null) return b.deger === null ? 0 : 1;
  if (b.deger === null) return -1;
  return Number(b.deger - a.deger);
});

export function pozisyonBul(sembol: string): Pozisyon | undefined {
  return pozisyonlar.find((p) => p.sembol === sembol.toLocaleUpperCase("tr"));
}

/** Fiyatı olan pozisyonlar — değer ve K/Z toplamları yalnızca bunlardan çıkar. */
export const fiyatliPozisyonlar: readonly Pozisyon[] = pozisyonlar.filter((p) => p.deger !== null);

/**
 * 🔴 Fiyatı çekilemeyen pozisyon TOPLAMA KATILMAZ — 1:1 ya da sıfır varsayılmaz
 * (AGENTS §3). Kaç tanesinin eksik olduğu ekranda ayrıca yazıyor; sessizce
 * dışarıda bırakmak toplamı sahte bir kesinlikle gösterirdi.
 */
export const fiyatsizPozisyonlar: readonly Pozisyon[] = pozisyonlar.filter((p) => p.deger === null);

export const portfoyPiyasaDegeri: Kurus = fiyatliPozisyonlar.reduce(
  (t, p) => t + (p.deger ?? 0n),
  0n,
);

export const portfoyMaliyeti: Kurus = fiyatliPozisyonlar.reduce((t, p) => t + p.maliyet, 0n);

export const portfoyKz: Kurus = portfoyPiyasaDegeri - portfoyMaliyeti;

/** Oran veriden türetilir: sabit bir yüzde, tutarla çelişen bir delta üretirdi. */
export const portfoyKzOran: number =
  portfoyMaliyeti === 0n ? 0 : Number(portfoyKz) / Number(portfoyMaliyeti);

export const toplamTemettu: Kurus = pozisyonlar.reduce((t, p) => t + p.temettu, 0n);

/*
 * ── Hesap tarafı ──────────────────────────────────────────────────────────
 * Portföy iki katmanda okunuyor ve ikisi farklı sorulara cevap veriyor:
 *
 *   Hesap bakiyeleri → "toplam ne kadar yatırımım var?"  (vadeli mevduat dâhil,
 *                       bakiye snapshot'ından gelir, fiyat gerektirmez)
 *   Lot defteri      → "kaça aldım, ne kazandım?"         (yalnız fiyatlanan
 *                       enstrümanlar; vadeli mevduatın piyasa fiyatı yoktur)
 *
 * İkisini tek sayıya indirmek yanlış olurdu: vadeli mevduatın K/Z'si, USD'nin de
 * bugünkü değeri yok. Ekran ikisini ayrı ayrı, adlarıyla gösteriyor.
 */
export const yatirimHesaplari = hesaplar.filter((h) => h.grup === "yatirim");

export const toplamYatirimDegeri: Kurus = yatirimHesaplari.reduce((t, h) => t + h.bakiye, 0n);

export const toplamYatirimFarki: Kurus = yatirimHesaplari.reduce((t, h) => t + h.fark, 0n);

export const toplamYatirimFarkOrani: number =
  toplamYatirimDegeri === toplamYatirimFarki
    ? 0
    : Number(toplamYatirimFarki) / Number(toplamYatirimDegeri - toplamYatirimFarki);

/**
 * Dilim adları — `HESAP_TIPI_ADI`den AYRI ve bilerek kısa.
 *
 * Donut lejantı dar bir sütun: 6 kolonluk kartta "Değerli maden" ve "Vadeli
 * mevduat" `truncate` ile "Değerli ma…" olarak kırpılıyordu (ölçüldü). Kırpılan
 * etiket hiçbir şey anlatmıyor. Kısa adlar Özet'teki dağılım donut'uyla
 * (`ornek-veri.ts › varlikDagilimi`) da birebir aynı — aynı ürünün aynı
 * dilimleri iki ekranda farklı adlansaydı kullanıcı iki ayrı şey sanırdı.
 */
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

/**
 * Donut dilimleri — **hesap bakiyesinden**, pozisyon değerinden değil.
 *
 * Böylece vadeli mevduat ve fiyatı bugün çekilemeyen döviz de dağılımda yerini
 * alıyor. Pozisyon değerinden üretilseydi portföyün üçte biri grafikte hiç
 * görünmezdi ve dağılım kullanıcıyı yanıltırdı.
 */
export const yatirimDagilimi: readonly Dilim[] = yatirimHesaplari
  .map((h) => ({ ad: DAGILIM_ADI[h.tip], deger: Number(h.bakiye) }))
  .sort((a, b) => b.deger - a.deger);

/**
 * K/Z katkısı — işaretli yığın çubuk için iki seri.
 *
 * Tek seri yeterdi ama kazanç ve kayıp aynı renkte çıkardı; sıfır çizgisinin
 * altı/üstü tek başına renk körlüğünde ayırt edilebilir bir sinyal değil
 * (WCAG 1.4.1). İki seri hem rengi hem lejant metnini ayırıyor.
 */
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

/**
 * Yıllara göre alım · satım · temettü — lot defterinin doğrudan özeti.
 *
 * Aylık kırılım denendi ve bırakıldı: lotlar üç yıla yayılıyor, aylık eksende
 * sütunların üçte ikisi boş kalıyordu. Yıl kırılımı hem doluyor hem "bu yıl ne
 * kadar yatırdım?" sorusunun tam karşılığı.
 *
 * Satış NEGATİF: sıfır çizgisi anlamın kendisi — üstü portföye giren para,
 * altı çıkan.
 */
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
  /** Yalnızca fiyatlanan pozisyonların toplamı; hiçbiri fiyatlanmadıysa `null` */
  deger: Kurus | null;
  kz: Kurus | null;
}

/** Pozisyon listesinin bölümleri — boş sınıf hiç dönmez. */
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

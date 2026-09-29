import type { DegerNoktasi, FiyatNoktasi } from "@/lib/deger-serisi";
import { type BirimFiyat, type Kurus, olcekliFiyatToplami, oranla } from "@/lib/para";
import { gunEkle } from "@/lib/takvim";

/**
 * Yatırım defteri — `yatirim_islemleri` satırlarından adet, maliyet ve değer
 * türeten SAF fonksiyonlar.
 *
 * 🔴 NEDEN AYRI DOSYA. Aynı sıra kuralı üç yerde lazım: pozisyon türetimi
 * (`sorgular.ts`), portföy değer serisi ve satış doğrulaması (`actions.ts`).
 * `actions.ts` `"use server"` taşıdığı için eşzamanlı yardımcı dışa
 * aktaramıyor; kural burada tek kopya, veritabanına da dokunmuyor.
 *
 * Adetler 1e8 ölçekli `bigint` (`para.ts › adetOlcekle`), tutarlar kuruş.
 */

/** Sıralanabilen en küçük hareket — doğrulama yalnızca bunu okuyor. */
export interface SiraliHareket {
  id: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** `created_at` — aynı gün, aynı yön içinde giriş sırası */
  olusturma?: string;
  /** `miktar_delta`, 1e8 ölçekli; satışta eksi */
  olcekli: bigint;
}

/**
 * Defter sırası: tarih → aynı gün içinde GİRİŞLER ÖNCE → giriş sırası → id.
 *
 * 🔴 Sorgular yalnızca `tarih`e göre sıralıyordu; aynı günün alış ve satışı
 * rastgele sırayla geliyordu. Satış önce işlenince elde 0 adet görünüyor ve
 * `Math.min(satılan, 0)` satışı sessizce yutuyordu. Gün içi saat tutulmadığı
 * için "önce aldı sonra sattı" okuması tek güvenli okuma — tersi açığa satış
 * olurdu, bu üründe yok.
 */
export function hareketSirasi(a: SiraliHareket, b: SiraliHareket): number {
  if (a.tarih !== b.tarih) return a.tarih < b.tarih ? -1 : 1;
  const yonA = a.olcekli < 0n ? 1 : 0;
  const yonB = b.olcekli < 0n ? 1 : 0;
  if (yonA !== yonB) return yonA - yonB;
  const oa = a.olusturma ?? "";
  const ob = b.olusturma ?? "";
  if (oa !== ob) return oa < ob ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export interface DefterSatiri extends SiraliHareket {
  tip: string;
  /** `nakit_delta`, kuruş — alışta eksi, satış ve temettüde artı */
  nakit: Kurus;
  /** Birim fiyat, mikro-lira; temettüde 0 */
  birimFiyat: BirimFiyat;
}

export interface DefterSonucu {
  olcekliAdet: bigint;
  /** Eldeki adedin toplam maliyeti, kuruş */
  maliyet: Kurus;
  /** Birim başına ağırlıklı ortalama maliyet, mikro-lira; elde adet yoksa 0 */
  ortMaliyet: BirimFiyat;
  temettu: Kurus;
  /** Satışlarda ele geçen − düşülen maliyet, kuruş */
  realize: Kurus;
}

/**
 * Maliyetin iç hassasiyeti: kuruşun milyonda biri.
 *
 * 🔴 NEDEN (29 Eyl 2026, grafik testi). Maliyet her satışta kuruşa
 * yuvarlanıyordu. 10.000 payı 1,25'ten alınan fonun 2.500,5 payı satılınca
 * kalan maliyet 9.374,375 ₺ → 9.374,37 oluyor, ortalama maliyet de 1,25 yerine
 * "1,249999 ₺" görünüyordu — ağırlıklı ortalamada satış birim maliyeti
 * DEĞİŞTİRMEZ, ekran değiştirmiş gibi gösteriyordu. İçeride hassas tutulup
 * yalnızca çıktıda bir kez yuvarlanıyor; birden çok satışta hata da birikmiyor.
 */
const MALIYET_OLCEK = 1_000_000n;

/** Ölçekli kuruş → kuruş, yarı yukarı (`para.ts › oranla` ile aynı kural). */
const kurusaIndir = (olcekli: bigint): Kurus => oranla(olcekli, 1n, MALIYET_OLCEK);

/**
 * Ağırlıklı ortalama maliyet defteri (FIFO değil — `sorgular.ts` başlığı).
 *
 * Alış adedi ve maliyeti artırır; satış ikisini de ORANLA düşürür, birim
 * maliyet değişmez. Oran ölçekli tamsayıda: 0,4 payın 0,2'si tam yarı.
 */
export function defteriIsle(satirlar: readonly DefterSatiri[]): DefterSonucu {
  let adet = 0n;
  let maliyet = 0n; // kuruş × MALIYET_OLCEK
  let temettu = 0n;
  let realize = 0n; // kuruş × MALIYET_OLCEK

  for (const s of [...satirlar].sort(hareketSirasi)) {
    if (s.tip === "temettu") {
      temettu += s.nakit;
      continue;
    }
    if (s.olcekli > 0n) {
      adet += s.olcekli;
      maliyet += olcekliFiyatToplami(s.birimFiyat, s.olcekli) * MALIYET_OLCEK;
      continue;
    }
    /* Elde olmayan satılamaz — yazma yolu bunu artık reddediyor
       (`actions.ts › adetYetiyorMu`); eski kayıtta kalan fazlalık yutulur. */
    if (s.olcekli === 0n || adet <= 0n) continue;

    const istenen = -s.olcekli;
    const satilan = istenen < adet ? istenen : adet;
    const dusen = oranla(maliyet, satilan, adet);
    realize += oranla(s.nakit, satilan, istenen) * MALIYET_OLCEK - dusen;
    maliyet -= dusen;
    adet -= satilan;
  }

  return {
    olcekliAdet: adet,
    maliyet: kurusaIndir(maliyet),
    /* kuruş·1e6 / (adet·1e8) × 1e4 mikro-lira/kuruş = maliyet·1e6 / adet(ölçekli). */
    ortMaliyet: adet > 0n ? oranla(maliyet, 1_000_000n, adet) : 0n,
    temettu,
    realize: kurusaIndir(realize),
  };
}

/**
 * Kronolojik yürüyüşte eldeki adedin İLK kez eksiye düştüğü satır.
 * `eksik` pozitif: o noktada kaç ölçekli adet açık kaldı.
 *
 * Yalnızca satış gününe bakmak yetmiyor: geçmişe tarihli bir satış o günü
 * geçip SONRAKİ bir satışı karşılıksız bırakabilir.
 */
export function ilkEksiBakiye(
  hareketler: readonly SiraliHareket[],
): { tarih: string; eksik: bigint } | null {
  let bakiye = 0n;
  for (const h of [...hareketler].sort(hareketSirasi)) {
    bakiye += h.olcekli;
    if (bakiye < 0n) return { tarih: h.tarih, eksik: -bakiye };
  }
  return null;
}

/** Değer serisinin okuduğu kadarı — temettü dâhil her işlem. */
export interface SeriHareketi {
  sembol: string;
  /** ISO `YYYY-MM-DD` */
  tarih: string;
  /** Temettüde 0 */
  olcekli: bigint;
  /** `nakit_delta`, kuruş */
  nakit: Kurus;
}

/** Bir sembolün yürüyüş durumu — imleçler ve birikenler, yalnız bu dosyada yaşar. */
interface SembolDurumu {
  hareketler: readonly SeriHareketi[];
  fiyatlar: readonly FiyatNoktasi[];
  h: number;
  f: number;
  adet: bigint;
  katki: Kurus;
  fiyat: BirimFiyat | undefined;
}

/**
 * Günlük portföy değeri: `Σ adet(gün) × as-of fiyat(gün)` ve aynı günün NET
 * KATKISI (`Σ −nakit_delta`: alışa ödenen eksi satış/temettüden ele geçen).
 *
 * 🔴 KATKI NEDEN VAR. Başlıktaki dönem farkı `son − ilk` idi; 10.000 ₺'lik
 * portföye 5.000 ₺'lik alış "▲ +5.000 (+%50)" diye kazanç görünüyordu.
 * `degerPeriyotlari` farkı katkıdan arındırıyor.
 *
 * Sembol kuralları:
 *   · açık ve fiyatlı → değer ve katkı toplama girer
 *   · açık ama fiyatsız → İKİSİ DE girmez (AGENTS §3); yalnız değeri dışarıda
 *     bırakmak alışını zarar gibi gösterirdi
 *   · tamamen satılmış → değeri 0, katkısı (gerçekleşen kazanç) kalır; yoksa
 *     satış günü kazanç sıfırlanmış görünürdü
 *
 * Gün, en az bir açık pozisyon fiyatlıysa ya da hepsi kapanmışsa yazılır.
 * Fiyatı olmayan günü sıfır yazmak portföyü o gün boşalmış gösterirdi.
 *
 * `fiyatlar` sembol başına KRONOLOJİK olmalı (as-of tohumu dâhil).
 */
export function degerSerisiTuret(
  hareketler: readonly SeriHareketi[],
  fiyatlar: ReadonlyMap<string, readonly FiyatNoktasi[]>,
  baslangic: string,
  bitis: string,
): DegerNoktasi[] {
  const gruplar = new Map<string, SeriHareketi[]>();
  for (const h of hareketler) gruplar.set(h.sembol, [...(gruplar.get(h.sembol) ?? []), h]);

  const durumlar: SembolDurumu[] = [...gruplar].map(([sembol, liste]) => ({
    hareketler: [...liste].sort((a, b) => (a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0)),
    fiyatlar: fiyatlar.get(sembol) ?? [],
    h: 0,
    f: 0,
    adet: 0n,
    katki: 0n,
    fiyat: undefined,
  }));

  /* Pencere, fiyatın başladığı günden önce açılmaz: o günler değerlenemez. */
  let ilk: string | undefined;
  for (const d of durumlar) {
    const t = d.fiyatlar[0]?.tarih;
    if (t !== undefined && (ilk === undefined || t < ilk)) ilk = t;
  }
  if (ilk === undefined) return [];
  if (ilk < baslangic) ilk = baslangic;

  const noktalar: DegerNoktasi[] = [];
  for (let gun = ilk; gun <= bitis; gun = gunEkle(gun, 1)) {
    let toplam = 0n;
    let toplamKatki = 0n;
    let fiyatliAcik = false;
    let fiyatsizAcik = false;
    let gecmisVar = false;

    for (const d of durumlar) {
      /* İmleç: her gün yalnızca YENİ hareket ve fiyat okunuyor. Eski kod her
         gün tüm listeyi süzüyordu — 365 gün × sembol × fiyat satırı. */
      for (let h = d.hareketler[d.h]; h !== undefined && h.tarih <= gun; h = d.hareketler[d.h]) {
        d.adet += h.olcekli;
        d.katki -= h.nakit;
        d.h += 1;
      }
      for (let f = d.fiyatlar[d.f]; f !== undefined && f.tarih <= gun; f = d.fiyatlar[d.f]) {
        d.fiyat = f.fiyat;
        d.f += 1;
      }

      if (d.h === 0) continue;
      gecmisVar = true;

      if (d.adet <= 0n) {
        toplamKatki += d.katki;
        continue;
      }
      if (d.fiyat === undefined) {
        fiyatsizAcik = true;
        continue;
      }
      fiyatliAcik = true;
      toplam += olcekliFiyatToplami(d.fiyat, d.adet);
      toplamKatki += d.katki;
    }

    if (fiyatliAcik || (gecmisVar && !fiyatsizAcik)) {
      noktalar.push({ tarih: gun, kurus: toplam, katki: toplamKatki });
    }
  }
  return noktalar;
}

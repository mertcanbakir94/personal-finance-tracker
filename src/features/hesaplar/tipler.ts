import { bankaAdi } from "@/config/bankalar";
import type { HesapGrubu, HesapTipi } from "@/config/taksonomi";
import type { IslemKaydi } from "@/features/islemler/tipler";
import type { Hesap } from "@/lib/ornek-veri";

/**
 * Hesap modülünün paylaşılan tipleri, kuralları ve saf dönüştürücüsü.
 *
 * Ayrı dosya, çünkü `actions.ts` `"use server"` ile başlıyor: oradaki her export
 * bir uzak çağrı yüzeyi hâline geliyor. Tipler ve sabitler o yüzeyin parçası
 * değil (`features/kullanicilar/tipler.ts`'teki aynı gerekçe).
 *
 * 🔴 TUTARLAR BURADA **STRING KURUŞ**, `bigint` DEĞİL.
 *
 * `Kurus = bigint` (`lib/para.ts`) ve bigint hem RSC sınırından (server →
 * client prop) hem Server Action sınırından (client → server argüman) geçemez;
 * serileştirici onu tanımıyor. Kuruşu `number`a çevirmek de yanlış olurdu —
 * para aritmetiğinin tamamı bigint üzerinde yapılıyor, sınırda float'a düşen
 * bir değer geri dönerken yuvarlanabilirdi. Ondalıksız bir tam sayının metin
 * hâli kayıpsız: `"8742000"` ↔ `8742000n`.
 *
 * Sınırdan geçtikten sonra `kayittanHesap()` her şeyi tekrar `bigint`e çeviriyor
 * ve arayüz bugünkü `Hesap` tipini görmeye devam ediyor.
 */

/**
 * Bir hesabın ekranlara giden hâli — Supabase satırı + bakiye geçmişinin özeti.
 *
 * `hesaplar` satırında bakiye YOK: bakiye `bakiye_snapshotlari`nda tarihli seri
 * olarak yaşıyor (`20260806090000_v0_sema.sql` — "Bakiyeyi EZME").
 * Buradaki `bakiyeKurus` o serinin son noktası.
 */
export interface HesapKaydi {
  id: string;
  ad: string;
  tip: HesapTipi;
  /** Şemada generated kolon; burada yalnızca okunuyor */
  grup: HesapGrubu;
  /** `config/bankalar.ts` anahtarı — görünen ad `kayittanHesap`ta çözülüyor */
  kurumAnahtari: string | null;
  paraBirimi: string;
  /** Son snapshot'ın TL karşılığı, kuruş — string (yukarıdaki nota bakınız) */
  bakiyeKurus: string;
  /**
   * Son 30 günün değişimi, kuruş (`lib/bakiye-defteri.ts › donemFarki`).
   * Eskiden son iki snapshot'ın farkıydı ve geriye tarihli bir harcamada yön
   * değiştiriyordu.
   */
  farkKurus: string;
  /** Kayıtlı ilk hareketten önceki bakiye, kuruş — serinin başlangıcı */
  acilisKurus: string;
  /** Son snapshot'ın günü, ISO `YYYY-MM-DD` */
  sonSnapshot: string;
  netDegereDahil: boolean;
  /** Sparkline — kronolojik **TL** değerleri (kuruş değil; grafik ölçeği) */
  seri: readonly number[];
}

/**
 * `/hesap/[id]` verisi — `sorgular.ts › hesapDetayiGetir`.
 *
 * `noktalar` hesabın TÜM bakiye noktaları, gerçek tarihleriyle ve kronolojik;
 * `kayit.seri` gibi sparkline için kesilmiş değil. İşlemler en yeniden eskiye,
 * en fazla birkaç düzine; `islemSayisi` toplamı söylüyor.
 */
export interface HesapDetayi {
  kayit: HesapKaydi;
  noktalar: readonly { tarih: string; kurus: string }[];
  islemler: readonly IslemKaydi[];
  islemSayisi: number;
}

/**
 * DTO → arayüzün bugünkü `Hesap` tipi.
 *
 * Saf ve istemci-güvenli: hem Server Component'ten hem `"use client"`
 * bileşenlerden çağrılabiliyor. Sayesinde `/ayarlar/hesaplar`, Özet'in Hesaplar
 * kartı ve `/hesap/[id]` neredeyse hiç değişmeden gerçek veriyle çalışıyor.
 *
 * ⚠️ `Hesap` tipi `lib/ornek-veri.ts`te yaşıyor ve o dosya Faz 2'de silinecek.
 * Tip o zaman kalıcı bir yere taşınacak; şimdi taşımak on küsur importer'ı
 * bu turda gereksiz yere değiştirirdi.
 */
export function kayittanHesap(kayit: HesapKaydi): Hesap {
  return {
    id: kayit.id,
    ad: kayit.ad,
    tip: kayit.tip,
    grup: kayit.grup,
    /* Kurum anahtarı yoksa boş bırakmak yerine tire: liste satırı
       "Vadesiz · " diye yarım kalmasın. */
    kurum: kayit.kurumAnahtari === null ? "—" : bankaAdi(kayit.kurumAnahtari),
    paraBirimi: kayit.paraBirimi,
    bakiye: BigInt(kayit.bakiyeKurus),
    fark: BigInt(kayit.farkKurus),
    seri: kayit.seri,
    sonSnapshot: kayit.sonSnapshot,
    netDegereDahil: kayit.netDegereDahil,
  };
}

/**
 * Hesap ekleme akışının topladığı alanlar (`hesap-ekle-sheet.tsx`).
 *
 * 🔴 Eski adı `CuzdanGirdisi`ydi; 11 Ağu 2026'da kullanıcı kararıyla iki alanı
 * kalktı, biri anlam değiştirdi:
 *
 * - `tur` (`vadesiz | nakit`) — akış artık nakit türü sormuyor, doğrudan banka
 *   seçimiyle başlıyor; hesap her zaman `vadesiz`. `nakit` hesap tipi ŞEMADA
 *   duruyor (eski kayıtlar okunmaya devam etsin diye), yalnızca ekleme yolu
 *   kapandı.
 * - `acilisTarihi` — *"O hesabı ne zaman açtığını birçok kişi bilmez."*
 *   Sorulmayan tarih uydurulmuyor: sunucu bugünü yazıyor
 *   (`actions.ts › hesapOlustur`).
 * - `acilisBakiyesiKurus` → `nakitKurus`: artık "hesabı açtığında ne kadardı"
 *   değil, **"şu anda o hesapta ne kadar nakit var"**. Tarih sorulmadığı için
 *   kaydın tek tutarlı okunuşu bu.
 */
export interface HesapGirdisi {
  /** `BANKALAR` anahtarı */
  kurumAnahtari: string;
  ad: string;
  /** Hesaptaki güncel nakit — kuruş, string. Boş bırakıldıysa `"0"`. */
  nakitKurus: string;
  not: string;
}

/** Kredi kartı ekleme akışının topladığı alanlar (`kredi-karti-ekle-sheet.tsx`). */
export interface KartGirdisi {
  /** `BANKALAR` anahtarı */
  kurumAnahtari: string;
  ad: string;
  /** Kuruş, string */
  limitKurus: string;
  /** 1–31 */
  kesimGunu: number;
  /** 1–31 */
  sonOdemeGunu: number;
  /**
   * Kartın üstündeki AA/YY — `type="month"` girdisinin ham değeri, `YYYY-MM`.
   * Boş bırakılabilir (`""`): kartın tarihi zorunlu bir alan değil.
   *
   * Ayın son gününe çevirme SUNUCUDA (`actions.ts › ayinSonGunu`): istemcide
   * yapılsaydı kural iki yerde yaşar, biri değişip diğeri unutulurdu.
   */
  sonKullanma: string;
  not: string;
}

/**
 * Mutabakatta tek bir hesabın yeni bakiyesi (`bakiye-guncelle-sheet.tsx`).
 *
 * ⚠️ Kullanıcının DOKUNMADIĞI hesap bu listeye hiç girmiyor. Boş alan "sıfır
 * lira" değil "girilmedi" demek; sıfır yazmak bakiyeyi ezmek olurdu ve şemanın
 * çekirdek kuralı tam da bunu yasaklıyor ("Bakiyeyi EZME — tarihli seri tut").
 */
export interface BakiyeGirdisi {
  hesapId: string;
  /**
   * Yeni bakiye, kuruş — string, İŞARETSİZ. Borç hesabında (kart, KMH,
   * kredi) bu GÜNCEL BORÇ; eksiye sunucu çeviriyor (`actions.ts ›
   * bakiyeGuncelle`). Form eksi işareti kabul etmiyor.
   */
  kurusMetni: string;
}

export interface EylemSonucu {
  hata?: string;
}

/** `hesaplar.ad` için üst sınır — şemada kısıt yok, arayüz taşmasın diye burada. */
export const EN_UZUN_AD = 60;

/** `hesaplar.not_metni` üst sınırı — serbest metin, sınırsız değil. */
export const EN_UZUN_NOT = 280;

/** BDDK eşiği: 50.000 ₺, kuruş cinsinden. */
const ASGARI_ORAN_ESIGI = 5_000_000n;

/**
 * Kartın asgari ödeme oranı — limitten TÜRETİLİR, kullanıcıya sorulmaz
 * (BDDK: <50.000 ₺ → %20, ≥50.000 ₺ → %40).
 *
 * Sorulsaydı ikinci bir doğruluk kaynağı oluşurdu: mevzuat değiştiğinde
 * kullanıcının bir kez girdiği sayı sessizce yanlışa düşerdi.
 */
export const asgariOran = (limitKurus: bigint): number =>
  limitKurus < ASGARI_ORAN_ESIGI ? 0.2 : 0.4;

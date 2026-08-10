/**
 * Takvim kuralları — saf fonksiyonlar, React'ten bağımsız.
 *
 * `para-girisi.ts` ile aynı ayrım: kural burada, sunum bileşende. Takvimde bu
 * ayrım fazladan önemli çünkü ızgara matematiğinin hatası **sessiz** — yanlış
 * ofsetle üretilmiş bir ay ekranda gayet normal görünür, sadece günler bir
 * sütun kaymıştır. Kuralı ayrı tutmak bunu tek yerde doğrulanabilir yapıyor.
 *
 * 🔴 TEK TARİH BİÇİMİ: ISO `YYYY-MM-DD`. Bütün genel API bunu alır ve verir.
 * `Date` nesnesi sınırda kalıyor, dışarı çıkmıyor — `Date` taşıyan bir API'de
 * "hangi saat dilimi?" sorusu her çağrı yerinde yeniden sorulur.
 *
 * 🔴 `toISOString()` ASLA. O UTC'ye çeviriyor; Türkiye saatiyle gece yarısından
 * hemen sonra üretilen bir tarih **bir önceki güne** kayıyor. Bütün biçimleme
 * yerel bileşenlerden (`getFullYear`/`getMonth`/`getDate`) kuruluyor —
 * `bicimle.ts › bugunIso()` ile aynı gerekçe.
 *
 * ⚠️ Ay numaraları **1–12** (insan gibi), `Date`'in 0–11'i değil. Dönüşüm
 * yalnızca bu dosyanın içinde yapılıyor; dışarı sızarsa off-by-one kaçınılmaz.
 */

/** Izgaranın alabileceği en fazla hafta — yükseklik sabitlemesi buna dayanıyor. */
export const IZGARA_HAFTA = 6;

/** Bir haftadaki gün — ızgara genişliği. */
export const HAFTA_GUNU_SAYISI = 7;

export interface TarihParcasi {
  yil: number;
  /** 1–12 */
  ay: number;
  gun: number;
}

export interface AyYil {
  yil: number;
  /** 1–12 */
  ay: number;
}

const ISO_DESEN = /^(\d{4})-(\d{2})-(\d{2})$/;

const ikiHane = (n: number): string => `${n}`.padStart(2, "0");

/**
 * `"2026-04-01"` → `{ yil: 2026, ay: 4, gun: 1 }`, çözülemezse `null`.
 *
 * ⚠️ GEÇERLİLİK de doğruluyor, yalnızca deseni değil: `"2026-02-30"` desene
 * uyuyor ama böyle bir gün yok. `Date` onu sessizce 2 Mart'a çeviriyor, yani
 * kontrol edilmezse kullanıcı Şubat'ı açar Mart'ta seçili gün bulur.
 */
export function isoAyristir(iso: string): TarihParcasi | null {
  const eslesme = ISO_DESEN.exec(iso);
  if (!eslesme) return null;

  const [, yilStr = "", ayStr = "", gunStr = ""] = eslesme;
  const yil = Number(yilStr);
  const ay = Number(ayStr);
  const gun = Number(gunStr);

  if (ay < 1 || ay > 12) return null;
  if (gun < 1 || gun > ayGunSayisi(yil, ay)) return null;
  return { yil, ay, gun };
}

/** `(2026, 4, 1)` → `"2026-04-01"` */
export function isoYap(yil: number, ay: number, gun: number): string {
  return `${yil}-${ikiHane(ay)}-${ikiHane(gun)}`;
}

/**
 * Ayın gün sayısı — artık yıl dahil.
 *
 * `new Date(yil, ay, 0)` ayın **0. günü** demek, yani bir önceki ayın son günü;
 * `ay` 1-tabanlı olduğu için bu tam olarak istediğimiz ayın son günü oluyor.
 * Artık yıl kuralı böylece elle yazılmıyor, platformdan geliyor.
 */
export function ayGunSayisi(yil: number, ay: number): number {
  return new Date(yil, ay, 0).getDate();
}

/**
 * Ayın ilk gününün hafta içi konumu, **Pazartesi = 0**.
 *
 * 🔴 HAFTA PAZARTESİ BAŞLIYOR. Apple'ın kiti Pazar'la başlıyor (ABD kuralı);
 * Türkiye'de hafta Pazartesi başlar ve hafta sonu sağ uçta bloklaşır. Pazar'la
 * başlayan bir ızgara Türkçe bir finans uygulamasında "ayın son iş günü" gibi
 * soruları gözle cevaplanamaz hale getirir.
 *
 * (Kitin hafta günü satırı ayrıca harfi harfine `SUN MON WED THU FRI SAT SUN`
 * yazıyor — TUE eksik, SUN iki kez. Kitin kendi hatası; etiketler bu yüzden
 * kopyalanmıyor, `HAFTA_GUNLERI`de yerelden üretiliyor.)
 */
function ilkGunOfseti(yil: number, ay: number): number {
  return (new Date(yil, ay - 1, 1).getDay() + 6) % 7;
}

/**
 * Ayın ızgarası — hafta satırları, her satırda 7 hücre.
 * Ay dışı hücreler `null`, dolu hücreler ayın gün numarası.
 *
 * ⚠️ Yalnızca GEREKEN satır dönüyor (4–6), sabit 6 değil: tamamı boş bir kuyruk
 * satırı ekranda hata gibi duruyor. Yükseklik oynamasını `Takvim` sabit
 * `min-height` ile kapatıyor — boş satır çizmeden yüksekliği sabitlemenin yolu.
 *
 * ⚠️ Komşu ayların günleri GÖSTERİLMİYOR (Apple'ın `_Day › Null` durumu).
 * Soluk da olsa gösterilen bir "31 Mart" hücresi tıklanabilir sanılıyor;
 * tıklanamaz yapılınca da neden tıklanamadığı sorusu doğuyor. Boş bırakmak
 * ikisini de sormuyor.
 */
export function ayIzgarasi(yil: number, ay: number): readonly (readonly (number | null)[])[] {
  const ofset = ilkGunOfseti(yil, ay);
  const gunSayisi = ayGunSayisi(yil, ay);
  const haftaSayisi = Math.ceil((ofset + gunSayisi) / HAFTA_GUNU_SAYISI);

  return Array.from({ length: haftaSayisi }, (_, hafta) =>
    Array.from({ length: HAFTA_GUNU_SAYISI }, (__, sutun) => {
      const gun = hafta * HAFTA_GUNU_SAYISI + sutun - ofset + 1;
      return gun >= 1 && gun <= gunSayisi ? gun : null;
    }),
  );
}

/**
 * Ay ekle/çıkar — yıl sınırını kendi geçer.
 *
 * `new Date(yil, ay - 1 + fark, 1)` taşmayı platformun normalize etmesine
 * bırakıyor: Aralık +1 → Ocak/sonraki yıl, Ocak −1 → Aralık/önceki yıl.
 */
export function ayEkle({ yil, ay }: AyYil, fark: number): AyYil {
  const d = new Date(yil, ay - 1 + fark, 1);
  return { yil: d.getFullYear(), ay: d.getMonth() + 1 };
}

/**
 * Gün ekle/çıkar, ISO içeride kalır — klavye gezinmesinin tek aracı.
 *
 * Geçersiz girdi olduğu gibi dönüyor: çözülemeyen bir tarihi tahmin etmeye
 * çalışmak, kullanıcının yazdığından farklı bir güne sessizce atlamak olur.
 */
export function gunEkle(iso: string, fark: number): string {
  const p = isoAyristir(iso);
  if (!p) return iso;
  const d = new Date(p.yil, p.ay - 1, p.gun + fark);
  return isoYap(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

const ayYilFmt = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" });
const gunKisaFmt = new Intl.DateTimeFormat("tr-TR", { weekday: "short" });
const gunTamFmt = new Intl.DateTimeFormat("tr-TR", { weekday: "long" });
const gunEtiketFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "full" });

/** `(2026, 4)` → `"Nisan 2026"` — ızgaranın başlığı. */
export function ayYilEtiketi(yil: number, ay: number): string {
  return ayYilFmt.format(new Date(yil, ay - 1, 1));
}

/**
 * Hafta günü etiketleri, **Pazartesi'den** başlayarak.
 *
 * Yerelden üretiliyor, elle yazılmıyor: elle yazılan liste hem kitin hatasını
 * kopyalama riski taşıyor hem de yerel değişirse sessizce yanlış kalıyor.
 * 1 Ocak 2024 bir Pazartesi; referans olarak o hafta kullanılıyor.
 *
 * `kisa` başlıkta görünen (`PZT`), `tam` ekran okuyucunun duyduğu (`Pazartesi`).
 * Büyütme Türkçe yerelle — `toUpperCase()` `i`yi `I` yapar, `İ` değil.
 */
export const HAFTA_GUNLERI: readonly { kisa: string; tam: string }[] = Array.from(
  { length: HAFTA_GUNU_SAYISI },
  (_, i) => {
    const d = new Date(2024, 0, 1 + i);
    return {
      kisa: gunKisaFmt.format(d).toLocaleUpperCase("tr-TR"),
      tam: gunTamFmt.format(d),
    };
  },
);

/**
 * `"2026-04-01"` → `"1 Nisan 2026 Çarşamba"` — gün düğmesinin erişilebilir adı.
 *
 * Ekran okuyucu yalnızca "1" duyarsa hangi ayda olduğunu bilemez; ızgarada
 * gezinirken ay sınırı sessizce geçiliyor. Tam tarih bunu kapatıyor.
 */
export function gunTamEtiketi(iso: string): string {
  const p = isoAyristir(iso);
  if (!p) return iso;
  return gunEtiketFmt.format(new Date(p.yil, p.ay - 1, p.gun));
}

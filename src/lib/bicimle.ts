/**
 * Biçimlendirme — tr-TR.
 *
 * ⚠️ Intl'in `tr-TR` locale'i para sembolünü BAŞA koyar: "₺1.234,56".
 * Türkiye'de yaygın kullanım sonda: "1.234,56 ₺".
 * Bu yüzden formatToParts() ile parçaları alıp kendimiz diziyoruz.
 *
 * ⚠️ Intl nesneleri pahalıdır — modül seviyesinde bir kez oluşturulur,
 * render içinde ASLA yaratılmaz.
 */

import { type BirimFiyat, FIYAT_OLCEK, type Kurus, kurustanSayiya } from "./para";

const paraFmt = new Intl.NumberFormat("tr-TR", {
  style: "currency",
  currency: "TRY",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const sayiFmt = new Intl.NumberFormat("tr-TR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const kompaktFmt = new Intl.NumberFormat("tr-TR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const yuzdeFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

/* Pay için ayrı: işaretsiz ve ondalık zorunlu değil — "%34" lejantta
   "%34,0"dan daha sakin, ama "%7,5" gerektiğinde ondalık korunur. */
const payFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  maximumFractionDigits: 1,
});

const tarihFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" });
const tarihUzunFmt = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium" });
const goreliFmt = new Intl.RelativeTimeFormat("tr-TR", { numeric: "auto" });

/** 123456n → "1.234,56 ₺" (sembol SONDA) */
export function tl(k: Kurus): string {
  const parcalar = paraFmt.formatToParts(kurustanSayiya(k));
  const sembol = parcalar.find((p) => p.type === "currency")?.value ?? "₺";
  const sayi = parcalar
    .filter((p) => p.type !== "currency" && !(p.type === "literal" && p.value.trim() === ""))
    .map((p) => p.value)
    .join("");
  return `${sayi} ${sembol}`;
}

/*
 * BİRİM FİYAT biçimi — `tl()`den ayrı, çünkü girdi kuruş değil mikro-lira
 * (`para.ts › BirimFiyat`).
 *
 * 🔴 ONDALIK SAYISI DEĞİŞKEN: en az 2, en çok 6.
 *
 * Sabit 6 yazsaydım BIST hisseleri "301,000000 ₺" olurdu — beş basamak
 * gürültü. Sabit 2 yazsaydım fonun 3,871234 ₺'si 3,87'ye inerdi ve bu birimin
 * varlık sebebi ortadan kalkardı. Anlamlı basamak neyse o görünüyor.
 */
const fiyatHavuz = new Map<number, Intl.NumberFormat>();

const fiyatBicimi = (ondalik: number): Intl.NumberFormat => {
  let fmt = fiyatHavuz.get(ondalik);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", {
      style: "currency",
      currency: "TRY",
      minimumFractionDigits: 2,
      maximumFractionDigits: ondalik,
    });
    fiyatHavuz.set(ondalik, fmt);
  }
  return fmt;
};

/** Mikro-lira → "3,871234 ₺" · "301,00 ₺" */
export function tlFiyat(f: BirimFiyat, enCokOndalik = 6): string {
  const parcalar = fiyatBicimi(Math.min(6, Math.max(2, enCokOndalik))).formatToParts(
    Number(f) / 1e6,
  );
  const sembol = parcalar.find((p) => p.type === "currency")?.value ?? "₺";
  const sayi = parcalar
    .filter((p) => p.type !== "currency" && !(p.type === "literal" && p.value.trim() === ""))
    .map((p) => p.value)
    .join("");
  return `${sayi} ${sembol}`;
}

/**
 * Dar satırlar için KISA birim fiyat — "301,00 ₺" · "1,29 ₺" · "0,004512 ₺".
 *
 * 🔴 Altı ondalık her yere sığmıyor. 320px'te Özet'in pozisyon satırı
 * `3.000 pay · 1,287285 ₺` yazamıyor, `3.000 pay · 1,…` diye kırpıyordu
 * (ölçüldü) — kırpılmış sayı hiç sayı olmamasından kötü.
 *
 * 🔴 Kural körlemesine "iki ondalık" DEĞİL. 0,004512 ₺'lik bir fon payı iki
 * ondalıkta "0,00 ₺" olurdu; kısaltma orada bilgiyi kırpmayı bırakıp yok
 * ediyor. 1 ₺'nin altında tam hassasiyet korunuyor.
 *
 * Hassasiyetin gerçekten okunması gereken yerler (pozisyon detayı, lot defteri)
 * `tlFiyat`ı doğrudan çağırmaya devam ediyor.
 */
export const tlFiyatKisa = (f: BirimFiyat): string =>
  tlFiyat(f, f >= FIYAT_OLCEK || f <= -FIYAT_OLCEK ? 2 : 6);

/** İşaretli: "+1.234,56 ₺" / "−1.234,56 ₺" */
export function tlIsaretli(k: Kurus): string {
  if (k === 0n) return tl(0n);
  const mutlak = k < 0n ? -k : k;
  return `${k > 0n ? "+" : "−"}${tl(mutlak)}`;
}

/*
 * Basamak sayısına göre kompakt biçimleyici havuzu.
 *
 * 🔴 Intl NESNESİ RENDER İÇİNDE YARATILMIYOR. Eskiden bir ve iki ondalık için
 * iki sabit vardı; eksen artık aralığa göre 0–6 arası basamak isteyebiliyor
 * (Günlük pencerede portföy 11.386,86 → 11.387,81 ₺ oynuyor, iki ondalıkta beş
 * tick'in beşi de "11,39 B" basıyordu — ölçüldü). Sabit listesi yerine
 * tembel havuz: en fazla yedi nesne, hepsi modül ömrü boyunca yaşıyor.
 */
const kompaktHavuz = new Map<number, Intl.NumberFormat>([[1, kompaktFmt]]);

const EN_COK_KOMPAKT_BASAMAK = 6;

/**
 * 2847300 → "2,8 Mn" · `basamak: 2` ile → "2,85 Mn"
 * ⚠️ tr-TR "M" değil "Mn"/"Mr" kullanır.
 *
 * Varsayılan tek ondalık: geniş aralıklı eksende ikinci hane gürültü. Çağıran
 * aralığın darlığını bilir, basamağı o seçer.
 */
export function kompakt(n: number, basamak = 1): string {
  const b = Math.min(EN_COK_KOMPAKT_BASAMAK, Math.max(0, Math.round(basamak)));
  let fmt = kompaktHavuz.get(b);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: b });
    kompaktHavuz.set(b, fmt);
  }
  return fmt.format(n);
}

const eksenHavuz = new Map<number, Intl.NumberFormat>();

/**
 * Grafik ekseni için DÜZ sayı — kompakt değil, para birimi işareti yok.
 *
 * 🔴 Kompakt biçimin bir tabanı var: "B" bin demek, dolayısıyla bir ondalık
 * 100 ₺'ye denk geliyor. Aralık 1 ₺ olduğunda ayrışmak için dört ondalık
 * gerekiyor ve eksen `11,3879 B` yazıyor — okunacak bir sayı değil, hata gibi
 * duruyor (kullanıcı bildirdi, 12 Ağu 2026). O noktada kompaktı bırakıp
 * `11.386,86` yazmak hem kısa hem doğru.
 */
export function eksenSayisi(n: number, basamak: number): string {
  /* Tavan 6: fon fiyatı mikro-lira hassasiyetinde, dar aralıkta tick'leri
     ayıran hane kuruşun altında kalabiliyor (`alan-grafik.tsx › eksenOlcegi`). */
  const b = Math.min(6, Math.max(0, Math.round(basamak)));
  let fmt = eksenHavuz.get(b);
  if (!fmt) {
    fmt = new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: b,
      maximumFractionDigits: b,
    });
    eksenHavuz.set(b, fmt);
  }
  return fmt.format(n);
}

/* İki basamaklı ikinci bir yüzde biçimlendiricisi — piyasa günlük değişimi
   için. Finansta günlük değişim iki haneyle kote edilir (+%2,41); tek hane
   %2,41 ile %2,44'ü aynı gösterir ve dar aralıklı kurlarda bilgi kaybettirir.
   İkisi de modül seviyesinde — render içinde Intl yaratılmaz. */
const yuzdeIkiFmt = new Intl.NumberFormat("tr-TR", {
  style: "percent",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

/**
 * 0.123 → "+%12,3" · `basamak: 2` ile → "+%12,30"
 * ⚠️ tr-TR % işaretini BAŞA koyar.
 *
 * Varsayılan tek hane: net servetin 30 günlük farkı ya da pozisyon K/Z'si gibi
 * geniş aralıklı değerlerde ikinci hane sahte hassasiyet olur. Günlük piyasa
 * değişimi ise iki hane ister — çağıran hangi bağlamda olduğunu bilir.
 */
export const yuzde = (oran: number, basamak: 1 | 2 = 1): string =>
  (basamak === 2 ? yuzdeIkiFmt : yuzdeFmt).format(oran);

/**
 * 0.342 → "%34,2" — dağılım payı.
 *
 * `yuzde()`den ayrı: o `signDisplay: "exceptZero"` taşır ve delta içindir.
 * Bir payın başına "+" koymak yanlış olur ("+%34,2" artış gibi okunur).
 */
export const pay = (oran: number): string => payFmt.format(oran);

/** Gram altın, adet vb. — para birimi değil */
export const miktar = (n: number, birim: string): string => `${sayiFmt.format(n)} ${birim}`;

/**
 * Piyasa kotasyonu — `50,88 ₺` · `2.660,20 $` · `11.482,37`
 *
 * `tl()`den ayrı olmasının sebebi: `tl()` `Kurus` (bigint) alır, kur ise bir
 * PARA TUTARI değil bir ORANDIR ve `number` taşır. Endeks de hiçbir para
 * birimi taşımaz — BIST 100'ün yanına ₺ koymak endeksi fiyat sanmaya davet
 * olurdu; sembol bu yüzden isteğe bağlı.
 *
 * ⚠️ Kur piyasada dört haneyle kote edilir (43,2140) ama burada **iki hane**
 * gösteriliyor (kullanıcı kararı, 2026-08-09): bu ekran alım satım terminali
 * değil, günlük bakış. Dört hane hem sayıyı uzatıyor hem de sağdaki değer
 * sütununu diğer kartlarla aynı hizada tutmayı zorlaştırıyordu.
 */
export function kotasyon(deger: number, sembol?: "₺" | "$"): string {
  const sayi = sayiFmt.format(deger);
  return sembol ? `${sayi} ${sembol}` : sayi;
}

export const tarih = (d: Date | string): string =>
  tarihFmt.format(typeof d === "string" ? new Date(d) : d);

export const tarihUzun = (d: Date | string): string =>
  tarihUzunFmt.format(typeof d === "string" ? new Date(d) : d);

/**
 * Bugünün ISO tarihi, `YYYY-MM-DD`.
 *
 * Projedeki tek tarih biçimi bu: `TarihGirdi`/`lib/takvim.ts` bunu alıp veriyor,
 * `yatirim-ekle-sheet › gecmisTarih` iki tarihi doğrudan metin olarak
 * karşılaştırıyor (`islemTarihi < bugunIso()`) — sabit genişlikli olduğu için
 * leksikografik sıra kronolojik sırayla aynı.
 *
 * `toISOString()` bilerek kullanılmıyor: o UTC'ye çeviriyor ve Türkiye saatiyle
 * gece yarısından hemen sonra girilen bir kayda **bir önceki günün** tarihini
 * yazıyor.
 *
 * 🔴 SAAT DİLİMİ SABİT: `Europe/Istanbul` (29 Eyl 2026). Önceki hâl cihazın
 * yerel saatinden kuruyordu; tarayıcıda doğruydu ama aynı fonksiyon SUNUCUDA
 * (Vercel, UTC) 00:00–03:00 arası dünü veriyordu. Sunucu eylemleri bu yüzden
 * `toISOString()`e dönmüştü ve istemciyle sunucu farklı "bugün"ler görüyordu:
 * gece 01:00'de yapılan bakiye güncellemesi, aynı gece girilen giderin
 * GERİSİNE yazılıyordu. Uygulama Türkiye'ye özgü; gün her yerde Türkiye günü.
 */
const istanbulGunFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Istanbul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function bugunIso(): string {
  const parcalar = istanbulGunFmt.formatToParts(new Date());
  const parca = (tip: Intl.DateTimeFormatPartTypes) =>
    parcalar.find((p) => p.type === tip)?.value ?? "";
  return `${parca("year")}-${parca("month")}-${parca("day")}`;
}

const YALNIZ_GUN = /^\d{4}-\d{2}-\d{2}$/;
const GUN_MS = 86_400_000;

/**
 * "3 gün önce" — veri tazeliği göstergesi için.
 *
 * 🔴 SAATSİZ TARİH TAKVİM GÜNÜYLE (29 Eyl 2026, grafik testi). `price_date`
 * gibi `YYYY-MM-DD` değerler `new Date()` ile UTC gece yarısı, yani İstanbul
 * 03:00 okunuyordu; bugünün fiyatı öğleden sonra "10 saat önce" yazıyordu —
 * fiyatın saati yok, o saat uydurmaydı. Artık bugün/dün/N gün önce.
 * İki taraf da UTC gece yarısı olduğu için fark tam gün katı.
 */
export function gorelizaman(d: Date | string): string {
  if (typeof d === "string" && YALNIZ_GUN.test(d)) {
    return goreliFmt.format(Math.round((Date.parse(d) - Date.parse(bugunIso())) / GUN_MS), "day");
  }
  const t = typeof d === "string" ? new Date(d) : d;
  const farkMs = t.getTime() - Date.now();
  const dk = Math.round(farkMs / 60_000);
  if (Math.abs(dk) < 60) return goreliFmt.format(dk, "minute");
  const saat = Math.round(dk / 60);
  if (Math.abs(saat) < 24) return goreliFmt.format(saat, "hour");
  return goreliFmt.format(Math.round(saat / 24), "day");
}

/**
 * "1 dk" · "3 sa" · "2 gn" — dar bağlamlar için kısa göreli zaman.
 *
 * `gorelizaman()`in yerini ALMAZ, dar kaplarda onun yerine geçer. Uzun biçim
 * ("1 dakika önce") 327px'lik bir kartta alt satırı taşırıyor ve `truncate`
 * devreye girip metni "…" ile kesiyordu; kesilmiş bir zaman damgası hiçbir şey
 * söylemiyor. Kısaltmak, kırpmaktan iyidir.
 *
 * `Intl.RelativeTimeFormat`'ın `style: "narrow"` seçeneği tr-TR'de yine "1 dk.
 * önce" veriyor — "önce" kalıyor ve asıl yeri o yiyor. Bu yüzden birimler elle
 * yazılıyor.
 */
export function gorelizamanKisa(d: Date | string): string {
  const t = typeof d === "string" ? new Date(d) : d;
  const dk = Math.max(0, Math.round((Date.now() - t.getTime()) / 60_000));

  if (dk < 1) return "şimdi";
  if (dk < 60) return `${dk} dk`;

  const saat = Math.round(dk / 60);
  if (saat < 24) return `${saat} sa`;

  return `${Math.round(saat / 24)} gn`;
}

/**
 * Delta yönü — HIG: "Avoid relying solely on color to differentiate."
 * Renge ek olarak ok ve ekran okuyucu metni ŞART.
 */
export function delta(k: Kurus): { ok: "▲" | "▼" | "—"; yon: "up" | "down" | "flat"; sr: string } {
  if (k > 0n) return { ok: "▲", yon: "up", sr: "artış" };
  if (k < 0n) return { ok: "▼", yon: "down", sr: "azalış" };
  return { ok: "—", yon: "flat", sr: "değişim yok" };
}

/** Türkçe sıralama — I/İ/ı/i ve ç/Ç düz .sort() ile yanlış sıralanır */
export const trSirala = (a: string, b: string): number => a.localeCompare(b, "tr");

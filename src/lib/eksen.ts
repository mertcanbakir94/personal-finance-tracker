/**
 * Grafik ekseni için **yuvarlak** tick değerleri.
 *
 * 🔴 SORUN NEYDİ. Y ekseni ham veri aralığından türetiliyordu: veri
 * 40.900–230.600 ₺ ise eksen de `40,9 B · 90,9 B · 140,9 B · 190,9 B · 230,6 B`
 * yazıyordu. İki ayrı kusur birden:
 *
 *   1. Hiçbir etiket yuvarlak değil. `90,9 B` bir ölçü birimi gibi değil, bir
 *      artık gibi okunuyor — kullanıcı ona bakıp "bu ne demek" diye duruyor.
 *   2. Ritim bozuk. İlk dört aralık 50, sonuncusu 39,7 — çünkü Recharts son
 *      tick'i alan sınırına kırpıyor. Göz eşit aralıklı bir merdiven bekliyor,
 *      son basamak alçak geliyor.
 *
 * Apple'ın grafiklerinde (Stocks, Health, Screen Time) her etiket yuvarlaktır
 * ve her aralık eşittir. *Principles of Great Design*'ın "craft" maddesi:
 * hiçbir sayı rastgele olmaz, her biri savunabileceğin bir seçimdir. Veriden
 * düşen bir ondalık savunulabilir bir seçim değil, hesabın artığıdır.
 *
 * 🔴 ALAN DEĞİL TICK'LER YUVARLANIYOR — ve bu ayrım kritik.
 *
 * İlk deneme klasik "nice numbers"tı: adımı yuvarla, sonra alanı o adımın
 * katlarına DIŞARI genişlet. Etiketler düzeldi ama eksen bu veride
 * `0 … 250 B`ye açıldı, çünkü taban aşağı yuvarlanınca sıfıra düşüyor. Bu
 * doğrudan AGENTS'ın kuralını çiğniyor — *line chart 0'dan başlamaz* — ve
 * sebebi de tam olarak bu: 47 bin ile 217 bin arasında gezinen bir seri
 * 0–250 bin alanında yüksekliğin üçte ikisine sıkışıyor, dalgalanma
 * yassılaşıyor.
 *
 * Doğrusu tersi: **alan veriye sıkı kalır, tick'ler alanın İÇİNDEKİ yuvarlak
 * değerlere düşer.** Böylece üç şey birden sağlanıyor — her etiket yuvarlak,
 * her aralık eşit, çizgi hâlâ kartı dolduruyor. Apple'ın Stocks grafiği de
 * böyle: ızgara çizgileri alanın uçlarına değil, aralığın içindeki yuvarlak
 * değerlere oturuyor.
 */

/** Eksende gösterilecek varsayılan tick sayısı. */
export const TICK_SAYISI = 5;

/**
 * Ham adımı insan gözünün yuvarlak saydığı en yakın değere çıkarır.
 *
 * Aile 1 · 2 · 2,5 · 5 · 10 — para ekseninde okunması en kolay merdivenler.
 * 2,5 dâhil çünkü onsuz 2 ile 5 arasında büyük bir sıçrama kalıyor ve eksen
 * ya kalabalıklaşıyor ya seyrekleşiyor.
 *
 * ⚠️ Aşağı değil YUKARI yuvarlıyor: adım küçülürse tick sayısı istenenden
 * fazla olur ve etiketler üst üste biner. Fazladan bir basamak boşluk,
 * çakışan iki sayıdan iyidir.
 */
export function guzelAdim(ham: number): number {
  if (!Number.isFinite(ham) || ham <= 0) return 1;
  const us = Math.floor(Math.log10(ham));
  const taban = 10 ** us;
  const oran = ham / taban;
  const carpan = oran <= 1 ? 1 : oran <= 2 ? 2 : oran <= 2.5 ? 2.5 : oran <= 5 ? 5 : 10;
  return carpan * taban;
}

export interface EksenAlani {
  /** Alanın alt sınırı — veriye sıkı, yuvarlanmamış. */
  alt: number;
  /** Alanın üst sınırı — veriye sıkı, yuvarlanmamış. */
  ust: number;
  /** İki tick arası mesafe. Biçimlendirme kararı da bundan türer. */
  adim: number;
  /** Alanın İÇİNDEKİ yuvarlak değerler; eşit aralıklı. */
  tickler: number[];
}

/** Nice-number ailesi — bir adayın kaç tick ürettiğini saymak için. */
const AILE = [1, 2, 2.5, 5, 10] as const;

/** Alanın içine düşen yuvarlak değerleri üretir. */
function ticklariUret(alt: number, ust: number, adim: number): number[] {
  /* Sınırın tam üstündeki/altındaki yuvarlak değerler. `Number.EPSILON` payı,
     kayan nokta yüzünden alanın kenarına tam oturan bir tick'in dışarıda
     sayılmasını engelliyor. */
  const ilk = Math.ceil(alt / adim - Number.EPSILON);
  const son = Math.floor(ust / adim + Number.EPSILON);
  const tickler: number[] = [];
  /* Sayaçla ilerleniyor, `t += adim` ile DEĞİL: ondalık adımlarda (0,25 gibi)
     tekrarlı toplama hata biriktirip son tick'i kaydırıyor. */
  for (let i = ilk; i <= son; i++) tickler.push(i * adim);
  return tickler;
}

/**
 * Veri aralığını, içine yuvarlak tick'ler düşen bir eksene oturtur.
 *
 * @param enAz veri minimumu
 * @param enCok veri maksimumu
 * @param payOrani çizginin kenara yapışmaması için bırakılan pay (0,08 = %8)
 * @param istenenTick hedef tick sayısı — sonuç bir eksik/fazla olabilir
 */
export function eksenAlani(
  enAz: number,
  enCok: number,
  payOrani: number,
  istenenTick: number = TICK_SAYISI,
): EksenAlani {
  /* Düz çizgi savunması: bütün noktalar eşitse aralık sıfır olur ve adım
     hesabı çöker. Değerin kendi büyüklüğünden bir aralık uyduruluyor; hepsi
     sıfırsa 1'e düşülüyor, yoksa eksen tek bir çizgiye iner. */
  const hamAralik = enCok - enAz;
  const aralik = hamAralik > 0 ? hamAralik : Math.abs(enCok) || 1;
  const pay = aralik * payOrani;

  /* 🔴 ALAN VERİYE SIKI KALIYOR — yuvarlanmıyor. Gerekçe dosya başlığında:
     tabanı aşağı yuvarlamak ekseni 0'a açıp çizgiyi yassılaştırıyordu. */
  const alt = enAz - pay;
  const ust = enCok + pay;

  /* Adım tek bir formülle seçilmiyor, ADAYLAR ARASINDAN seçiliyor.
     `guzelAdim` yukarı yuvarladığı için tek başına kullanıldığında adım
     iki katına kadar büyüyebiliyor ve alanın içine yalnızca iki tick
     düşüyor — eksen boşalıyor. Aileden bir üst ve bir alt komşuyu da
     deneyip hedefe en yakın tick sayısını veren aday alınıyor. */
  const bolen = Math.max(1, istenenTick - 1);
  const kaba = guzelAdim((ust - alt) / bolen);
  /* Kaba adımın onluk basamağı — aday taraması bunun çevresinde dönüyor. */
  const taban = 10 ** Math.floor(Math.log10(kaba));

  let adim = kaba;
  let enIyiFark = Number.POSITIVE_INFINITY;
  /* Bir alt ve bir üst kuvvetle birlikte tarıyoruz: aile 1–10 arası, yani
     komşu kuvvetler olmadan seçenek uzayı tek büyüklükle sınırlı kalırdı. */
  for (const kuvvet of [taban / 10, taban, taban * 10]) {
    for (const carpan of AILE) {
      const aday = carpan * kuvvet;
      if (!Number.isFinite(aday) || aday <= 0) continue;
      const sayi = ticklariUret(alt, ust, aday).length;
      if (sayi < 2) continue;
      const fark = Math.abs(sayi - istenenTick);
      /* Eşitlikte BÜYÜK adım kazanıyor: aynı yakınlıkta daha seyrek eksen
         daha sakin okunuyor ve etiket çakışma riski düşük. */
      if (fark < enIyiFark || (fark === enIyiFark && aday > adim)) {
        enIyiFark = fark;
        adim = aday;
      }
    }
  }

  return { alt, ust, adim, tickler: ticklariUret(alt, ust, adim) };
}

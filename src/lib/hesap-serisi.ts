/**
 * Hesap bakiye serisi — snapshot geçmişinden türetilir.
 *
 * 🔴 Burada sentetik üreteç YOK (`net-servet-serisi.ts` / `portfoy-serisi.ts`'in
 * aksine). Hesap tarafında elde gerçek bir şey var: `Hesap.seri`, aylık bakiye
 * snapshot'ları. Uydurmak yerine olanı kullanmak doğru — hem sayılar tutuyor
 * hem Faz 2'de `bakiye_snapshotlari` tablosu birebir bunun yerine geçiyor.
 *
 * 🔴 SON İKİ NOKTA GERÇEK SAYILARA ÇİVİLİ:
 *   · son     = `hesap.bakiye`   (hero'daki rakamın aynısı)
 *   · son − 1 = `bakiye − fark`  (hero'daki 30 günlük deltanın aynısı)
 *
 * Ham `seri` bu iki kısıtı sağlamıyordu: örnek veride son adım 7.620 ₺ iken
 * `fark` 12.400 ₺ diyor. Grafiğin son basamağı hero'daki delta ile çelişince
 * kullanıcı hangisine güveneceğini bilemez. Önceki noktalar serinin ŞEKLİNİ
 * koruyacak biçimde ölçekleniyor — eğri aynı, uçları gerçeğe oturuyor.
 */

import type { AlanNoktasi } from "@/components/grafik/alan-grafik";
import type { Hesap } from "./ornek-veri";
import type { Kurus } from "./para";
import { ayFmt } from "./zaman-serisi";

export interface Snapshot {
  /** ISO `YYYY-MM-DD` — snapshot'ın alındığı gün */
  tarih: string;
  deger: Kurus;
  /** Bir önceki snapshot'a göre değişim; ilk satırda `null` (kıyas yok) */
  fark: Kurus | null;
}

/**
 * ISO tarihten `ay` ay geri. Gün numarası korunuyor.
 *
 * `Date.UTC` bilerek: yerel saat kullanılsaydı DST geçişinde bir gün kayabilir
 * ve "1 Ağu" snapshot'ı "31 Tem" olarak görünebilirdi. Snapshot'ın günü
 * kullanıcının seçtiği gün, kaydırılmamalı.
 */
function ayGeri(iso: string, ay: number): string {
  const [y = 0, a = 1, g = 1] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, a - 1 - ay, g));
  const ayMetni = `${t.getUTCMonth() + 1}`.padStart(2, "0");
  const gunMetni = `${t.getUTCDate()}`.padStart(2, "0");
  return `${t.getUTCFullYear()}-${ayMetni}-${gunMetni}`;
}

/** Kuruş değerler, kronolojik. Son iki nokta gerçeğe çivili, öncekiler ölçekli. */
function degerler(hesap: Hesap): number[] {
  const n = hesap.seri.length;
  const son = Number(hesap.bakiye);
  if (n < 2) return [son];

  const oncekiAy = Number(hesap.bakiye - hesap.fark);
  const hamOnceki = (hesap.seri[n - 2] ?? 0) * 100;
  /* Ölçek çivilenmiş noktadan çıkıyor. Ham değer sıfırsa (yeni açılmış hesap)
     ölçek anlamsız — seri olduğu gibi bırakılıyor, sıfıra bölünmüyor. */
  const olcek = hamOnceki === 0 ? 1 : oncekiAy / hamOnceki;

  return hesap.seri.map((tlDegeri, i) => {
    if (i === n - 1) return son;
    if (i === n - 2) return oncekiAy;
    return Math.round(tlDegeri * 100 * olcek);
  });
}

/** Snapshot geçmişi — eskiden yeniye, aylık. */
export function hesapSnapshotlari(hesap: Hesap): Snapshot[] {
  const kurus = degerler(hesap);
  const n = kurus.length;

  return kurus.map((deger, i) => {
    const onceki = i === 0 ? null : (kurus[i - 1] ?? 0);
    return {
      tarih: ayGeri(hesap.sonSnapshot, n - 1 - i),
      deger: BigInt(Math.round(deger)),
      fark: onceki === null ? null : BigInt(Math.round(deger - onceki)),
    };
  });
}

/**
 * Eksenli grafiğin serisi — kuruş.
 *
 * Etiket yalnızca ay adı: yedi nokta bir yıla bile yayılmıyor, gün numarası
 * eksende bilgi taşımadan yer kaplardı. Tam tarih snapshot listesinde zaten var.
 */
export function hesapSerisi(hesap: Hesap): AlanNoktasi[] {
  return hesapSnapshotlari(hesap).map((s) => ({
    etiket: ayFmt.format(new Date(s.tarih)),
    deger: Number(s.deger),
  }));
}

import { IKON_YOLLARI, type IkonAdi } from "./yollar";

export type { IkonAdi };

interface IkonProps {
  ad: IkonAdi;
  /** px — tab bar 28 · sidebar/liste 20 · buton içi 18 · chevron 14 */
  boy?: number;
  className?: string;
  /**
   * Yalnızca ikon anlam taşıyorsa ver (yanında metin yoksa). Metinle birlikte
   * kullanılıyorsa boş bırak — o zaman `aria-hidden` olur ve ekran okuyucu
   * aynı bilgiyi iki kez okumaz.
   */
  etiket?: string;
}

/**
 * Uicons by Flaticon (Solid) ikon bileşeni.
 *
 * Path verisi `yollar.ts`'ten gelir; o dosya Figma'dan çekilen SVG'lerden
 * `scripts/ikon-uret.mjs` ile üretilir — elle düzenlenmez.
 *
 * `fill="currentColor"`: renk her zaman metin renginden miras alınır, böylece
 * ikon bulunduğu bağlamın token'ını (label, blue-metin, red-metin…) otomatik
 * izler ve ayrı bir renk propuna gerek kalmaz.
 *
 * ⚠️ Set tek ağırlıklıdır (Solid). Seçili/seçilmemiş ayrımı ağırlıkla değil
 * renk ve konumla yapılır — tab bar'daki kayan seçim kapsülü gibi.
 *
 * Dolu glifler ince çizgililerden daha çok mürekkep taşır: aynı `boy`
 * değerinde gözle daha iri dururlar. Tab bar bu yüzden 28 yerine 22 kullanır.
 */
export function Ikon({ ad, boy = 20, className, etiket }: IkonProps) {
  const ikon = IKON_YOLLARI[ad];

  return (
    <svg
      width={boy}
      height={boy}
      // Kanvas sabit varsayılmaz; her ikon kendi viewBox'ını taşır
      viewBox={`0 0 ${ikon.kutu} ${ikon.kutu}`}
      fill="currentColor"
      className={className}
      role={etiket ? "img" : undefined}
      aria-label={etiket}
      aria-hidden={etiket ? undefined : true}
    >
      {ikon.yollar.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

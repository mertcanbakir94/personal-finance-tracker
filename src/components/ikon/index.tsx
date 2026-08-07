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
 */
export function Ikon({ ad, boy = 20, className, etiket }: IkonProps) {
  const ikon = IKON_YOLLARI[ad];
  // Kanvas ikondan ikona değişir: Uicons 24, tab bar ikonları 28
  const donusum = "donusum" in ikon ? ikon.donusum : undefined;
  const yollar = ikon.yollar.map((d) => <path key={d} d={d} />);

  return (
    <svg
      width={boy}
      height={boy}
      viewBox={`0 0 ${ikon.kutu} ${ikon.kutu}`}
      fill="currentColor"
      className={className}
      role={etiket ? "img" : undefined}
      aria-label={etiket}
      aria-hidden={etiket ? undefined : true}
    >
      {donusum ? <g transform={donusum}>{yollar}</g> : yollar}
    </svg>
  );
}

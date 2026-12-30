import { IKON_YOLLARI, type IkonAdi } from "./yollar";

export type { IkonAdi };

interface IkonProps {
  ad: IkonAdi;
  /** px: tab bar 28, sidebar and list 20, button 18, chevron 14 */
  boy?: number;
  className?: string;
  etiket?: string;
}

export function Ikon({ ad, boy = 20, className, etiket }: IkonProps) {
  const ikon = IKON_YOLLARI[ad];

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
      {ikon.yollar.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

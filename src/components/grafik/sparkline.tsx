import { sinif } from "@/lib/sinif";

/* Sparkline for account rows. Shows direction only, without axes or a tooltip. */

const GENISLIK = 64;
const YUKSEKLIK = 20;
const PAY = 1.5;

interface SparklineProps {
  noktalar: readonly number[];
  renk?: string;
  etiket?: string;
  className?: string;
}

export function Sparkline({ noktalar, renk, etiket, className }: SparklineProps) {
  if (noktalar.length < 2) return null;

  const enAz = Math.min(...noktalar);
  const enCok = Math.max(...noktalar);
  const aralik = enCok - enAz;

  const x = (i: number) => (i / (noktalar.length - 1)) * GENISLIK;
  const y = (v: number) =>
    aralik === 0 ? YUKSEKLIK / 2 : PAY + (1 - (v - enAz) / aralik) * (YUKSEKLIK - PAY * 2);

  const d = noktalar
    .map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join(" ");

  // biome-ignore lint/style/noNonNullAssertion: the length is at least 2, checked above
  const yukseliyor = noktalar[noktalar.length - 1]! >= noktalar[0]!;
  const cizgi = renk ?? (yukseliyor ? "var(--seri-green)" : "var(--seri-orange)");

  return (
    // biome-ignore lint/a11y/noSvgWithoutTitle: decorative, the value is given in text next to it
    <svg
      {...(etiket ? { role: "img", "aria-label": etiket } : { "aria-hidden": true })}
      width={GENISLIK}
      height={YUKSEKLIK}
      viewBox={`0 0 ${GENISLIK} ${YUKSEKLIK}`}
      className={sinif("shrink-0 overflow-visible", className)}
    >
      <path
        d={d}
        fill="none"
        stroke={cizgi}
        strokeWidth={PAY * 2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

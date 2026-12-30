import { delta, tl, tlIsaretli, yuzde } from "@/lib/bicimle";
import type { Kurus } from "@/lib/para";

interface MetrikProps {
  etiket: string;
  deger: Kurus;
  fark?: Kurus;
  /** 0.123 → "+%12,3" */
  farkOran?: number;
  className?: string;
}

const DELTA_RENK = {
  up: "var(--green-metin)",
  down: "var(--red-metin)",
  flat: "var(--label-2)",
} as const;

export function Metrik({ etiket, deger, fark, farkOran, className }: MetrikProps) {
  const [tam, kalan] = tl(deger).split(",");
  const d = fark === undefined ? undefined : delta(fark);

  return (
    <div className={className}>
      <p className="text-subhead text-[var(--label-2)]">{etiket}</p>
      <p className="num text-large-title">
        {tam}
        <span className="whitespace-nowrap text-[0.6em] text-[var(--label-2)]">,{kalan}</span>
      </p>
      {d && fark !== undefined && (
        <p className="num text-callout font-[590]" style={{ color: DELTA_RENK[d.yon] }}>
          <span aria-hidden>{d.ok}</span> {tlIsaretli(fark)}
          {farkOran !== undefined && <> ({yuzde(farkOran)})</>}
          <span className="sr-only"> {d.sr}</span>
        </p>
      )}
    </div>
  );
}

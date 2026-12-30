import { sinif } from "@/lib/sinif";

/** Ratios above this value use the warning style. */
const UYARI_ESIGI = 0.8;

interface IlerlemeCubuguProps {
  oran: number;
  hedefOran?: number;
  etiket: string;
  className?: string;
}

export function IlerlemeCubugu({ oran, hedefOran, etiket, className }: IlerlemeCubuguProps) {
  const asim = oran > 1;
  const uyari = !asim && oran >= UYARI_ESIGI;
  const yuzdeGercek = Math.round(oran * 100);

  return (
    <div
      role="progressbar"
      aria-label={etiket}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(100, yuzdeGercek)}
      aria-valuetext={`%${yuzdeGercek}`}
      className={sinif("relative h-1 overflow-hidden rounded-full bg-[var(--fill-3)]", className)}
    >
      <div
        className="h-full w-full origin-left rounded-full transition-transform duration-[var(--sure-normal)] ease-ios"
        style={{
          transform: `scaleX(${Math.min(oran, 1)})`,
          background: asim ? "var(--red)" : uyari ? "var(--orange)" : "var(--blue)",
        }}
      />
      {hedefOran !== undefined && hedefOran > 0 && hedefOran < 1 && (
        <span
          aria-hidden
          className="absolute inset-y-0 w-px bg-[var(--label-3)]"
          style={{ left: `${hedefOran * 100}%` }}
        />
      )}
    </div>
  );
}

import type { ButtonHTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

type ButonGorunum = "dolgulu" | "renkli" | "duz" | "yikici";
type ButonBoy = "sm" | "md" | "lg";

interface ButonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  gorunum?: ButonGorunum;
  boy?: ButonBoy;
}

const GORUNUM: Record<ButonGorunum, string> = {
  dolgulu: "bg-[var(--blue)] text-white",
  renkli: "bg-[color-mix(in_srgb,var(--blue)_15%,transparent)] text-[var(--blue)]",
  duz: "bg-transparent text-[var(--blue)]",
  yikici: "bg-[var(--red)] text-white",
};

/*
 * Mobil: iOS boyları (HIG dokunma hedefi min 44 — sm yalnız ikincil,
 * yoğun bağlamlar için). Masaüstü: macOS yoğunluğu — Figma birinci el:
 * Global/Height 24 · Button/Padding-Horizontal 16 · Button/Radius 6.
 * sm ve md masaüstünde aynı yüksekliğe iner (macOS'ta tek regular boy var);
 * lg belirgin CTA olarak 32'ye iner.
 */
const BOY: Record<ButonBoy, string> = {
  sm: "h-8 rounded-[8px] px-3 text-subhead md:h-[24px] md:rounded-[6px] md:px-4 md:text-[13px]/[16px]",
  md: "h-11 rounded-[12px] px-4 text-body md:h-[24px] md:rounded-[6px] md:px-4 md:text-[13px]/[16px]",
  lg: "h-[50px] rounded-[12px] px-5 text-body md:h-8 md:rounded-[6px] md:text-[13px]/[16px]",
};

/** Apple buton — filled / tinted / plain / destructive. */
export function Buton({
  gorunum = "dolgulu",
  boy = "md",
  className,
  type = "button",
  ...rest
}: ButonProps) {
  return (
    <button
      type={type}
      className={sinif(
        "inline-flex shrink-0 select-none items-center justify-center gap-2 font-[590] transition-opacity",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        "active:opacity-60 disabled:pointer-events-none disabled:opacity-40",
        GORUNUM[gorunum],
        BOY[boy],
        className,
      )}
      {...rest}
    />
  );
}

import type { ButtonHTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

type ButonGorunum = "dolgulu" | "renkli" | "yikici" | "yikici-renkli";
type ButonBoy = "sm" | "md" | "lg";

interface ButonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  gorunum?: ButonGorunum;
  boy?: ButonBoy;
}

const GORUNUM: Record<ButonGorunum, string> = {
  dolgulu: "bg-[var(--blue-aksiyon)] text-white hover:bg-[var(--blue-aksiyon-hover)]",
  renkli: "bg-[var(--fill-2)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
  yikici: "bg-[var(--red-aksiyon)] text-white hover:bg-[var(--red-aksiyon-hover)]",
  "yikici-renkli": "bg-[color-mix(in_srgb,var(--red)_15%,transparent)] text-[var(--red-metin)]",
};

const BOY: Record<ButonBoy, string> = {
  sm: "relative h-8 rounded-ios-sm px-3 text-subhead after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
  md: "h-11 rounded-ios-md px-4 text-body",
  lg: "h-[50px] rounded-ios-md px-5 text-body",
};

const IKON = "[&>svg]:size-[18px]";

/** Button: filled, tinted and destructive variants. */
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
        "inline-flex shrink-0 select-none items-center justify-center gap-2 font-[590]",
        // Only transform and background are animated, so the layout is not affected
        "transition-[background-color,transform] duration-[var(--sure-hizli)] ease-ios",
        "hover:scale-[1.02]",
        "active:scale-[0.97] active:opacity-80",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        "disabled:pointer-events-none disabled:opacity-40",
        GORUNUM[gorunum],
        BOY[boy],
        IKON,
        className,
      )}
      {...rest}
    />
  );
}

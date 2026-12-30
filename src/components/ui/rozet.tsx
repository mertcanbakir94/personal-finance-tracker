import type { ReactNode } from "react";
import { sinif } from "@/lib/sinif";

type RozetTon = "notr" | "pozitif" | "negatif" | "uyari";

/* Tinted background with an accessible text colour. */
const TON: Record<RozetTon, string> = {
  notr: "bg-[var(--fill-3)] text-[var(--label-2)]",
  pozitif: "bg-[color-mix(in_srgb,var(--green)_15%,transparent)] text-[var(--green-metin)]",
  negatif: "bg-[color-mix(in_srgb,var(--red)_15%,transparent)] text-[var(--red-metin)]",
  uyari: "bg-[color-mix(in_srgb,var(--orange)_15%,transparent)] text-[var(--orange-metin)]",
};

interface RozetProps {
  ton?: RozetTon;
  children: ReactNode;
  className?: string;
}

export function Rozet({ ton = "notr", children, className }: RozetProps) {
  return (
    <span
      className={sinif(
        "inline-flex items-center gap-1 rounded-ios-sm px-2 py-0.5 text-caption-1 font-[590]",
        TON[ton],
        className,
      )}
    >
      {children}
    </span>
  );
}

import type { HTMLAttributes } from "react";
import { sinif } from "@/lib/sinif";

/** Content card (inset grouped surface). */
export function Kart({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={sinif("rounded-ios-lg bg-[var(--bg-card)] p-5", className)} {...rest} />;
}

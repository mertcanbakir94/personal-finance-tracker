"use client";

import type { CSSProperties } from "react";
import { sinif } from "@/lib/sinif";

interface AnahtarProps {
  acik: boolean;
  degistir: (acik: boolean) => void;
  /** Accessible name; the visible label is in ListeSatir. */
  etiket: string;
  devreDisi?: boolean;
}

const YOL_PX = 22;

const KNOB_TRANSFORM = "translateX(var(--knob-x)) scale(var(--knob-sx, 1), var(--knob-sy, 1))";

export function Anahtar({ acik, degistir, etiket, devreDisi }: AnahtarProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acik}
      aria-label={etiket}
      disabled={devreDisi}
      onClick={() => degistir(!acik)}
      className={sinif(
        "group relative h-7 w-16 shrink-0 rounded-full disabled:opacity-50",
        "after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']",
        "transition-colors duration-[var(--sure-hizli)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        acik ? "bg-[var(--green)]" : "bg-[var(--anahtar-kapali)]",
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "absolute left-0.5 top-0.5 h-6 w-[38px] origin-center rounded-full bg-white",
          "shadow-[0_1px_4px_rgb(0_0_0/0.2)]",
          "transition-transform duration-[var(--sure-hizli)] ease-ios",
          "group-active:not-disabled:[--knob-sx:1.526]",
          "group-active:not-disabled:[--knob-sy:1.583]",
        )}
        style={
          {
            "--knob-x": `${acik ? YOL_PX : 0}px`,
            transform: KNOB_TRANSFORM,
          } as CSSProperties
        }
      />
    </button>
  );
}

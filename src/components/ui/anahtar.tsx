"use client";

import { sinif } from "@/lib/sinif";

interface AnahtarProps {
  acik: boolean;
  degistir: (acik: boolean) => void;
  /** Erişilebilir ad — görünür etiket ListeSatir'da taşınır */
  etiket: string;
  devreDisi?: boolean;
}

/**
 * Toggle / switch.
 * Mobil: iOS — 51×31, knob 27, açık durum YEŞİL.
 * Masaüstü: macOS 27 — Figma birinci el: track 36×16, knob 21×13 geniş kapsül;
 * açık durum sistem accent'i (mavi) — yeşil iOS'a özgü.
 */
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
        "relative inline-flex shrink-0 items-center rounded-full disabled:opacity-40",
        "transition-[background-color,box-shadow] duration-[var(--sure-hizli)]",
        "hover:shadow-[0_0_0_4px_var(--hover-yuzey)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        "h-[31px] w-[51px] p-0.5 md:h-4 md:w-9 md:p-[1.5px]",
        acik ? "bg-[var(--green)] md:bg-[var(--blue)]" : "bg-[var(--fill-2)]",
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "block rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.25)] transition-transform",
          "size-[27px] md:h-[13px] md:w-[21px]",
          acik && "translate-x-5 md:translate-x-3",
        )}
      />
    </button>
  );
}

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
 * Toggle / switch — iOS geometrisi: track 51×31, knob 27, açık durum yeşil.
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
        "h-[31px] w-[51px] p-0.5",
        acik ? "bg-[var(--green)]" : "bg-[var(--fill-2)]",
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "block rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.25)] transition-transform",
          "size-[27px]",
          acik && "translate-x-5",
        )}
      />
    </button>
  );
}

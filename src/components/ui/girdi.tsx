import { type InputHTMLAttributes, useId } from "react";
import { sinif } from "@/lib/sinif";

interface GirdiProps extends InputHTMLAttributes<HTMLInputElement> {
  etiket: string;
  hata?: string;
}

/**
 * Girdi gövdesinin ortak sınıfları — `SifreGirdi` gibi varyantlar bunu paylaşır
 * ki iki platform geometrisi tek yerde dursun.
 */
export const GIRDI_SINIF = [
  "block w-full text-[var(--label)] placeholder:text-[var(--label-3)]",
  "h-11 rounded-ios-md bg-[var(--fill-3)] px-4 text-[17px]",
  "md:h-mac-control md:rounded-mac md:border md:border-[var(--separator)] md:bg-transparent md:px-2 md:text-mac-body",
  // Mobilde dolgu koyulaşır, masaüstünde macOS gibi kontur belirginleşir
  "transition-[background-color,border-color] duration-[var(--sure-hizli)]",
  "hover:bg-[var(--hover-guclu)] md:hover:bg-transparent md:hover:border-[var(--label-3)]",
  "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
].join(" ");

/**
 * Form girdisi.
 * Mobil: iOS — 44px, min 16px font (altında iOS Safari otomatik zoom yapar).
 * Masaüstü: macOS field — Figma birinci el: yükseklik 24, inset 8, radius 6,
 * font 13; dolgu yerine separator konturu.
 */
export function Girdi({ etiket, hata, id, className, ...rest }: GirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const hataId = `${girdiId}-hata`;

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590] md:text-mac-body">
        {etiket}
      </label>
      <input
        id={girdiId}
        aria-invalid={hata ? true : undefined}
        aria-describedby={hata ? hataId : undefined}
        className={sinif(GIRDI_SINIF, hata !== undefined && "outline-2 outline-[var(--red)]")}
        {...rest}
      />
      {hata && (
        <p id={hataId} className="mt-1.5 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </div>
  );
}

import { type InputHTMLAttributes, useId } from "react";
import { sinif } from "@/lib/sinif";

interface GirdiProps extends InputHTMLAttributes<HTMLInputElement> {
  etiket: string;
  hata?: string;
}

/**
 * Girdi gövdesinin ortak sınıfları — `SifreGirdi` gibi varyantlar bunu paylaşır
 * ki geometri tek yerde dursun.
 */
export const GIRDI_SINIF = [
  "block w-full text-[var(--label)] placeholder:text-[var(--label-3)]",
  "h-11 rounded-ios-md bg-[var(--fill-3)] px-4 text-[17px]",
  "transition-[background-color] duration-[var(--sure-hizli)]",
  "hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
].join(" ");

/**
 * Form girdisi.
 * 44px yükseklik, min 16px font — altında iOS Safari alana odaklanınca sayfayı
 * otomatik yakınlaştırır. Ölçü her genişlikte aynı.
 */
export function Girdi({ etiket, hata, id, className, ...rest }: GirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const hataId = `${girdiId}-hata`;

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590]">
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

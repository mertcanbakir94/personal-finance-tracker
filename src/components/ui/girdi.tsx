import { type InputHTMLAttributes, useId } from "react";
import { sinif } from "@/lib/sinif";

interface GirdiProps extends InputHTMLAttributes<HTMLInputElement> {
  etiket: string;
  hata?: string;
}

/** Base classes shared by the input variants. */
export const GIRDI_SINIF = [
  "block w-full text-[var(--label)] placeholder:text-[var(--label-3)]",
  "h-11 rounded-ios-md bg-[var(--fill-3)] px-4 text-[17px]",
  "transition-[background-color] duration-[var(--sure-hizli)]",
  "hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
].join(" ");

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

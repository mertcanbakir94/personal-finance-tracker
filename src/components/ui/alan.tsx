import { type TextareaHTMLAttributes, useId } from "react";
import { sinif } from "@/lib/sinif";

interface AlanProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiket: string;
  /** Helper text below the field. */
  ipucu?: string;
  hata?: string;
}

export function Alan({ etiket, ipucu, hata, id, className, rows = 3, ...rest }: AlanProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const hataId = `${alanId}-hata`;
  const ipucuId = `${alanId}-ipucu`;

  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");

  return (
    <div className={className}>
      <label htmlFor={alanId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>
      <textarea
        id={alanId}
        rows={rows}
        aria-invalid={hata ? true : undefined}
        aria-describedby={aciklayan === "" ? undefined : aciklayan}
        className={sinif(
          "block w-full resize-y text-[var(--label)] placeholder:text-[var(--label-3)]",
          "min-h-[92px] rounded-ios-md bg-[var(--fill-3)] px-4 py-2.5 text-[17px] leading-[1.35]",
          "transition-[background-color] duration-[var(--sure-hizli)]",
          "hover:bg-[var(--hover-guclu)]",
          "focus-visible:outline-2 focus-visible:outline-[var(--blue)]",
          hata !== undefined && "outline-2 outline-[var(--red)]",
        )}
        {...rest}
      />
      {ipucu && (
        <p id={ipucuId} className="mt-1.5 text-footnote text-[var(--label-2)]">
          {ipucu}
        </p>
      )}
      {hata && (
        <p id={hataId} className="mt-1.5 text-footnote text-[var(--red-metin)]">
          {hata}
        </p>
      )}
    </div>
  );
}

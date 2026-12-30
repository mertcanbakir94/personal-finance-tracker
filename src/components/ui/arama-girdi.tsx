import { type InputHTMLAttributes, useId } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** Search field. */

interface AramaGirdiProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  etiket: string;
  yukleniyor?: boolean;
  temizle: () => void;
}

export function AramaGirdi({
  etiket,
  yukleniyor = false,
  temizle,
  id,
  className,
  value,
  ...rest
}: AramaGirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const dolu = typeof value === "string" && value !== "";

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>

      <div
        className={sinif(
          "flex h-11 items-center gap-2 rounded-ios-md bg-[var(--fill-3)] pl-3.5",
          "transition-[background-color] duration-[var(--sure-hizli)]",
          "hover:bg-[var(--hover-guclu)]",
          "focus-within:outline-2 focus-within:outline-[var(--blue)]",
        )}
      >
        <Ikon
          ad="search"
          boy={17}
          className={sinif("shrink-0 text-[var(--label-3)]", yukleniyor && "animate-pulse")}
        />

        <input
          {...rest}
          id={girdiId}
          type="search"
          value={value}
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          className={sinif(
            "min-w-0 flex-1 bg-transparent text-[17px] text-[var(--label)] outline-none",
            "placeholder:text-[var(--label-3)]",
            "[&::-webkit-search-cancel-button]:appearance-none",
          )}
        />

        {dolu && (
          <button
            type="button"
            onClick={temizle}
            onMouseDown={(o) => o.preventDefault()}
            aria-label="Aramayı temizle"
            className={sinif(
              "grid size-11 shrink-0 place-items-center rounded-full text-[var(--label-3)]",
              "transition-colors duration-[var(--sure-hizli)]",
              "hover:text-[var(--label-2)]",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
            )}
          >
            <Ikon ad="circle-xmark" boy={17} />
          </button>
        )}
      </div>
    </div>
  );
}

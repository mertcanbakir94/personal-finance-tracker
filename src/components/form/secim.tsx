"use client";

import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** The two selection styles of the wizard steps: list and chips. */

export interface SecimSecenegi<T extends string> {
  deger: T;
  etiket: string;
  aciklama?: string;
  ikon?: IkonAdi;
  sagMetin?: string;
}

interface SecimProps<T extends string> {
  secenekler: readonly SecimSecenegi<T>[];
  deger: T | null;
  degistir: (deger: T) => void;
  etiket: string;
}

export function SecimListesi<T extends string>({
  secenekler,
  deger,
  degistir,
  etiket,
}: SecimProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{etiket}</legend>
      <div className="overflow-hidden rounded-ios-md bg-[var(--fill-3)]">
        {secenekler.map((s) => {
          const secili = deger === s.deger;
          return (
            <button
              key={s.deger}
              type="button"
              onClick={() => degistir(s.deger)}
              aria-pressed={secili}
              className={sinif(
                "flex min-h-11 w-full items-center gap-3 border-b-[0.5px] border-[var(--separator-v)] px-3.5 py-2.5 text-left last:border-b-0",
                "transition-colors duration-[var(--sure-hizli)]",
                "hover:bg-[var(--hover-guclu)]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                secili && "bg-[color-mix(in_srgb,var(--blue)_12%,transparent)]",
              )}
            >
              {s.ikon && (
                <Ikon
                  ad={s.ikon}
                  boy={18}
                  className={sinif(
                    "shrink-0",
                    secili ? "text-[var(--blue-metin)]" : "text-[var(--label-2)]",
                  )}
                />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-subhead font-[590]">{s.etiket}</span>
                {s.aciklama && (
                  <span className="block text-footnote text-[var(--label-2)]">{s.aciklama}</span>
                )}
              </span>
              {s.sagMetin && (
                <span className="num shrink-0 text-footnote text-[var(--label-2)]">
                  {s.sagMetin}
                </span>
              )}
              {secili && <Ikon ad="check" boy={14} className="shrink-0 text-[var(--blue-metin)]" />}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function CipGrup<T extends string>({ secenekler, deger, degistir, etiket }: SecimProps<T>) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{etiket}</legend>
      <div className="flex flex-wrap gap-2">
        {secenekler.map((s) => {
          const secili = deger === s.deger;
          return (
            <button
              key={s.deger}
              type="button"
              onClick={() => degistir(s.deger)}
              aria-pressed={secili}
              className={sinif(
                "flex min-h-11 items-center gap-2 rounded-ios-md px-3 text-subhead font-[590]",
                "transition-colors duration-[var(--sure-hizli)]",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
                secili
                  ? "bg-[var(--blue-aksiyon)] text-white"
                  : "bg-[var(--fill-3)] text-[var(--label)] hover:bg-[var(--hover-guclu)]",
              )}
            >
              {s.ikon && <Ikon ad={s.ikon} boy={16} />}
              {s.etiket}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

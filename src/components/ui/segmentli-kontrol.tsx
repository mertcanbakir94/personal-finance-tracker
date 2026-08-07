"use client";

import { useId } from "react";
import { sinif } from "@/lib/sinif";

interface Secenek<T extends string> {
  deger: T;
  etiket: string;
}

interface SegmentliKontrolProps<T extends string> {
  secenekler: readonly Secenek<T>[];
  deger: T;
  degistir: (deger: T) => void;
  /** Grubun erişilebilir adı */
  etiket: string;
  className?: string;
}

/**
 * Segmented control — kapsül biçim (iOS 26+). 2–4 segment.
 * Masaüstünde macOS kontrol yüksekliğine (24) iner.
 * Native radio input — klavye ok tuşları ve grup semantiği tarayıcıdan gelir.
 */
export function SegmentliKontrol<T extends string>({
  secenekler,
  deger,
  degistir,
  etiket,
  className,
}: SegmentliKontrolProps<T>) {
  const grupAdi = useId();

  return (
    // fieldset'e doğrudan grid verilmez — Safari'de fieldset flex/grid kabı sorunlu
    <fieldset className={className}>
      <legend className="sr-only">{etiket}</legend>
      <div className="grid h-8 auto-cols-fr grid-flow-col rounded-full bg-[var(--fill-3)] p-0.5 md:h-mac-control">
        {secenekler.map((s) => {
          const secili = s.deger === deger;
          return (
            <label
              key={s.deger}
              className={sinif(
                "flex cursor-pointer select-none items-center justify-center rounded-full px-3 text-subhead transition-colors md:text-mac-callout",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--blue)]",
                secili
                  ? "bg-[var(--segment-secili)] font-[590] shadow-[0_1px_4px_rgb(0_0_0/0.12)]"
                  : "text-[var(--label-2)]",
              )}
            >
              <input
                type="radio"
                name={grupAdi}
                value={s.deger}
                checked={secili}
                onChange={() => degistir(s.deger)}
                className="sr-only"
              />
              {s.etiket}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

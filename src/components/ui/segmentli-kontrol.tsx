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

/** Kabın iç boşluğu (p-0.5) × 2 — gösterge genişliği bunu düşer. */
const KAP_BOSLUK = 4;

/**
 * Segmented control — kapsül biçim (iOS 26+). 2–4 segment.
 * Masaüstünde macOS kontrol yüksekliğine (24) iner.
 * Native radio kullanır — ok tuşu gezinmesi ve grup semantiği tarayıcıdan gelir.
 *
 * Seçili yüzey her segmentte ayrı ayrı boyanmaz: TEK bir gösterge `translateX`
 * ile kayar. Böylece geçiş compositor'da çalışır (layout'a dokunmaz) ve iOS'un
 * segment değiştirme hissi birebir çıkar.
 */
export function SegmentliKontrol<T extends string>({
  secenekler,
  deger,
  degistir,
  etiket,
  className,
}: SegmentliKontrolProps<T>) {
  const grupAdi = useId();
  const seciliIndeks = secenekler.findIndex((s) => s.deger === deger);

  return (
    // fieldset'e doğrudan grid verilmez — Safari'de fieldset flex/grid kabı sorunlu
    <fieldset className={className}>
      <legend className="sr-only">{etiket}</legend>
      <div className="relative grid h-8 auto-cols-fr grid-flow-col rounded-full bg-[var(--fill-3)] p-0.5 md:h-mac-control">
        {seciliIndeks >= 0 && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0.5 left-0.5 rounded-full bg-[var(--segment-secili)] shadow-[0_1px_4px_rgb(0_0_0/0.12)] transition-transform duration-[var(--sure-normal)] ease-ios"
            style={{
              width: `calc((100% - ${KAP_BOSLUK}px) / ${secenekler.length})`,
              transform: `translateX(${seciliIndeks * 100}%)`,
            }}
          />
        )}

        {secenekler.map((s) => {
          const secili = s.deger === deger;
          return (
            <label
              key={s.deger}
              className={sinif(
                "relative z-10 flex cursor-pointer select-none items-center justify-center rounded-full px-3 text-subhead md:text-mac-callout",
                "transition-colors duration-[var(--sure-hizli)]",
                "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--blue)]",
                secili ? "font-[590]" : "text-[var(--label-2)] hover:text-[var(--label)]",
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

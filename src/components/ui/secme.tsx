"use client";

import { type KeyboardEvent, useCallback, useId, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { AcilirKatman } from "@/components/ui/acilir-katman";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { sinif } from "@/lib/sinif";

export interface SecmeSecenegi {
  deger: string;
  etiket: string;
}

interface SecmeProps {
  etiket: string;
  secenekler: readonly SecmeSecenegi[];
  /** `deger` of the selected option. */
  deger: string;
  degistir: (deger: string) => void;
  ipucu?: string;
  className?: string;
  id?: string;
}

const ODAK_SECICILER = ["[data-secme-satir][aria-checked='true']", "[data-secme-satir]"] as const;

const SATIR_SINIF = [
  "flex min-h-11 w-full items-center gap-3 px-4 text-left text-[17px]",
  "border-b-[0.5px] border-[var(--separator-v)] last:border-b-0",
  "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)]",
  "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--blue)]",
].join(" ");

export function Secme({ etiket, secenekler, deger, degistir, ipucu, className, id }: SecmeProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const etiketId = `${alanId}-etiket`;
  const panelId = `${alanId}-panel`;
  const ipucuId = `${alanId}-ipucu`;

  const [acik, setAcik] = useState(false);
  const tetikRef = useRef<HTMLButtonElement>(null);

  const secili = secenekler.find((s) => s.deger === deger);
  const kapat = useCallback(() => setAcik(false), []);

  const sec = (yeni: string) => {
    degistir(yeni);
    setAcik(false);
    tetikRef.current?.focus();
  };

  const tusaBas = (o: KeyboardEvent<HTMLDivElement>) => {
    const adim = o.key === "ArrowDown" ? 1 : o.key === "ArrowUp" ? -1 : 0;
    const satirlar = [...o.currentTarget.querySelectorAll<HTMLButtonElement>("[data-secme-satir]")];
    if (satirlar.length === 0) return;

    if (adim !== 0) {
      o.preventDefault();
      const aktif = document.activeElement;
      const simdi = aktif instanceof HTMLButtonElement ? satirlar.indexOf(aktif) : -1;
      const hedef = Math.min(satirlar.length - 1, Math.max(0, simdi + adim));
      satirlar[hedef]?.focus();
      return;
    }

    if (o.key === "Home" || o.key === "End") {
      o.preventDefault();
      (o.key === "Home" ? satirlar[0] : satirlar.at(-1))?.focus();
    }
  };

  return (
    <div className={className}>
      <span id={etiketId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </span>

      <button
        ref={tetikRef}
        type="button"
        id={alanId}
        onClick={() => setAcik((a) => !a)}
        aria-labelledby={etiketId}
        aria-haspopup="menu"
        aria-expanded={acik}
        aria-controls={panelId}
        aria-describedby={ipucu ? ipucuId : undefined}
        className={sinif(GIRDI_SINIF, "flex items-center justify-between gap-2 text-left")}
      >
        <span className={secili ? "truncate" : "truncate text-[var(--label-3)]"}>
          {secili?.etiket ?? "Seç"}
        </span>
        <Ikon
          ad="angle-right"
          boy={12}
          className={sinif(
            "shrink-0 transition-transform duration-[var(--sure-hizli)]",
            acik ? "-rotate-90 text-[var(--blue-metin)]" : "rotate-90 text-[var(--label-3)]",
          )}
        />
      </button>

      <AcilirKatman
        acik={acik}
        kapat={kapat}
        tetikRef={tetikRef}
        id={panelId}
        tetikGenisliginde
        odakSecici={ODAK_SECICILER}
        className="max-w-[min(320px,calc(100vw-48px))] overflow-y-auto overflow-x-hidden rounded-ios-md bg-[var(--bg-card)] shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)]"
      >
        <div role="menu" aria-labelledby={etiketId} onKeyDown={tusaBas}>
          {secenekler.map((s) => {
            const isaretli = s.deger === deger;
            return (
              <button
                key={s.deger}
                type="button"
                role="menuitemradio"
                aria-checked={isaretli}
                data-secme-satir
                onClick={() => sec(s.deger)}
                className={sinif(SATIR_SINIF, isaretli && "font-[590]")}
              >
                <span aria-hidden className="grid w-[18px] shrink-0 place-items-center">
                  {isaretli && <Ikon ad="check" boy={14} className="text-[var(--blue-metin)]" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{s.etiket}</span>
              </button>
            );
          })}
        </div>
      </AcilirKatman>

      {ipucu && (
        <p id={ipucuId} className="mt-1.5 text-footnote text-[var(--label-2)]">
          {ipucu}
        </p>
      )}
    </div>
  );
}

"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Ikon } from "@/components/ikon";
import { AcilirKatman } from "@/components/ui/acilir-katman";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import { Takvim } from "@/components/ui/takvim";
import { bugunIso, tarihUzun } from "@/lib/bicimle";
import { sinif } from "@/lib/sinif";
import { isoAyristir } from "@/lib/takvim";

interface TarihGirdiProps {
  etiket: string;
  /** ISO `YYYY-MM-DD`, or an empty string without a selection. */
  deger: string;
  degistir: (iso: string) => void;
  ipucu?: string;
  hata?: string;
  className?: string;
  id?: string;
  enGec?: string;
}

export function TarihGirdi({
  etiket,
  deger,
  degistir,
  ipucu,
  hata,
  className,
  id,
  enGec,
}: TarihGirdiProps) {
  const otoId = useId();
  const alanId = id ?? otoId;
  const etiketId = `${alanId}-etiket`;
  const panelId = `${alanId}-panel`;
  const hataId = `${alanId}-hata`;
  const ipucuId = `${alanId}-ipucu`;

  const [acik, setAcik] = useState(false);
  const tetikRef = useRef<HTMLButtonElement>(null);

  const gecerli = isoAyristir(deger) !== null;
  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");

  const kapat = useCallback(() => setAcik(false), []);

  const sec = (iso: string) => {
    degistir(iso);
    setAcik(false);
    tetikRef.current?.focus();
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
        aria-expanded={acik}
        aria-controls={panelId}
        aria-invalid={hata ? true : undefined}
        aria-describedby={aciklayan === "" ? undefined : aciklayan}
        className={sinif(
          GIRDI_SINIF,
          "flex items-center justify-between gap-2 text-left",
          hata !== undefined && "outline-2 outline-[var(--red)]",
        )}
      >
        <span className={gecerli ? "num" : "text-[var(--label-3)]"}>
          {gecerli ? tarihUzun(deger) : "Tarih seç"}
        </span>
        <Ikon
          ad="calendar"
          boy={17}
          className={acik ? "text-[var(--blue-metin)]" : "text-[var(--label-3)]"}
        />
      </button>

      <AcilirKatman
        acik={acik}
        kapat={kapat}
        tetikRef={tetikRef}
        id={panelId}
        tetikGenisliginde
        odakSecici='[data-takvim-gun][tabindex="0"]'
        className="overflow-y-auto rounded-ios-lg bg-[var(--bg-card)] p-2 shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)] sm:p-3"
      >
        <div className="mx-auto w-full max-w-[344px]">
          <Takvim deger={gecerli ? deger : null} degistir={sec} etiketId={etiketId} enGec={enGec} />

          <div className="mt-1 flex justify-end border-t-[0.5px] border-[var(--separator-v)] pt-2">
            <button
              type="button"
              onClick={() => sec(bugunIso())}
              className="min-h-11 rounded-ios-md px-3 text-subhead font-[590] text-[var(--blue-metin)] transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-guclu)] focus-visible:outline-2 focus-visible:outline-[var(--blue)]"
            >
              Bugün
            </button>
          </div>
        </div>
      </AcilirKatman>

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

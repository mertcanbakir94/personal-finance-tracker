"use client";

import { type ClipboardEvent, type KeyboardEvent, useId, useRef } from "react";
import { GIRDI_SINIF } from "@/components/ui/girdi";
import {
  kesirBicimle,
  paraGirisiniIsle,
  paraTamamla,
  VARSAYILAN_ONDALIK,
  yapistirmayiIsle,
} from "@/lib/para-girisi";
import { sinif } from "@/lib/sinif";

interface ParaGirdiProps {
  etiket: string;
  /** Formatted text such as "25.000,07". The caller converts it with `paraKurusa`. */
  deger: string;
  degistir: (deger: string) => void;
  ondalik?: number;
  simge?: string;
  ipucu?: string;
  hata?: string;
  className?: string;
  id?: string;
  autoFocus?: boolean;
}

export function ParaGirdi({
  etiket,
  deger,
  degistir,
  ondalik = VARSAYILAN_ONDALIK,
  simge = "₺",
  ipucu,
  hata,
  className,
  id,
  autoFocus,
}: ParaGirdiProps) {
  const otoId = useId();
  const girdiId = id ?? otoId;
  const hataId = `${girdiId}-hata`;
  const ipucuId = `${girdiId}-ipucu`;
  const tamRef = useRef<HTMLInputElement>(null);
  const kesirRef = useRef<HTMLInputElement>(null);
  const programatikOdak = useRef(false);

  const aciklayan = [hata ? hataId : null, ipucu ? ipucuId : null].filter(Boolean).join(" ");
  const ikiAlan = ondalik === VARSAYILAN_ONDALIK;

  const [tamKisim = "", kesirKisim = ""] = deger.split(",");

  const birlestir = (tam: string, kesir: string) => (kesir === "" ? tam : `${tam},${kesir}`);

  const hataSinifi = hata !== undefined && "outline-2 outline-[var(--red)]";

  const tekAlanUygula = (ham: string, imlec: number) => {
    const sonuc = paraGirisiniIsle(ham, imlec, ondalik);
    degistir(sonuc.metin);
    requestAnimationFrame(() => tamRef.current?.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  const kesireGec = () => {
    requestAnimationFrame(() => {
      programatikOdak.current = true;
      kesirRef.current?.focus();
      programatikOdak.current = false;
    });
  };

  const tamDegistir = (ham: string, imlec: number) => {
    if (ham.includes(",")) {
      const [solHam = "", sagHam = ""] = ham.split(",");
      const sonuc = paraGirisiniIsle(solHam, solHam.length, ondalik);
      degistir(birlestir(sonuc.metin, kesirBicimle(sagHam, ondalik)));
      kesireGec();
      return;
    }
    const sonuc = paraGirisiniIsle(ham, imlec, ondalik);
    degistir(birlestir(sonuc.metin, kesirKisim));
    requestAnimationFrame(() => tamRef.current?.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  const yapistir = (o: ClipboardEvent<HTMLInputElement>) => {
    const el = o.currentTarget;
    const bas = el.selectionStart ?? el.value.length;
    const son = el.selectionEnd ?? bas;
    const sonuc = yapistirmayiIsle(o.clipboardData.getData("text"), el.value, bas, son, ondalik);
    if (sonuc === null) return;
    o.preventDefault();

    if (ikiAlan && sonuc.ondalikli) {
      degistir(sonuc.metin);
      kesireGec();
      return;
    }
    degistir(ikiAlan ? birlestir(sonuc.metin, kesirKisim) : sonuc.metin);
    requestAnimationFrame(() => tamRef.current?.setSelectionRange(sonuc.imlec, sonuc.imlec));
  };

  const tamTusaBas = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key !== "," && o.key !== "." && o.key !== "Decimal") return;
    o.preventDefault();
    kesirRef.current?.focus();
  };

  const kesirTusaBas = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key !== "Backspace" || kesirKisim !== "") return;
    o.preventDefault();
    const el = tamRef.current;
    el?.focus();
    const son = el?.value.length ?? 0;
    el?.setSelectionRange(son, son);
  };

  return (
    <div className={className}>
      <label htmlFor={girdiId} className="mb-1.5 block text-subhead font-[590]">
        {etiket}
      </label>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            ref={tamRef}
            id={girdiId}
            inputMode="decimal"
            autoComplete="off"
            placeholder={ikiAlan ? "0" : "0,00"}
            value={ikiAlan ? tamKisim : deger}
            onChange={(o) =>
              ikiAlan
                ? tamDegistir(o.target.value, o.target.selectionStart ?? o.target.value.length)
                : tekAlanUygula(o.target.value, o.target.selectionStart ?? o.target.value.length)
            }
            onKeyDown={ikiAlan ? tamTusaBas : undefined}
            onPaste={yapistir}
            onBlur={ikiAlan ? undefined : () => degistir(paraTamamla(deger, ondalik))}
            aria-invalid={hata ? true : undefined}
            aria-describedby={aciklayan === "" ? undefined : aciklayan}
            // biome-ignore lint/a11y/noAutofocus: the step is opened by the user, so focus is expected
            autoFocus={autoFocus}
            className={sinif(GIRDI_SINIF, "num pl-10!", hataSinifi)}
          />
          <span
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[17px] text-[var(--label-3)]"
          >
            {simge}
          </span>
        </div>

        {ikiAlan && (
          <>
            <span aria-hidden className="shrink-0 text-[17px] text-[var(--label-2)]">
              ,
            </span>
            <input
              ref={kesirRef}
              inputMode="numeric"
              autoComplete="off"
              placeholder="00"
              maxLength={ondalik}
              value={kesirKisim}
              aria-label={`${etiket} — kuruş`}
              onChange={(o) => degistir(birlestir(tamKisim, kesirBicimle(o.target.value, ondalik)))}
              onFocus={() => {
                if (programatikOdak.current) {
                  programatikOdak.current = false;
                  return;
                }
                degistir(birlestir(tamKisim, ""));
              }}
              onKeyDown={kesirTusaBas}
              className={sinif(GIRDI_SINIF, "num w-11! shrink-0 px-0! text-center", hataSinifi)}
            />
          </>
        )}
      </div>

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

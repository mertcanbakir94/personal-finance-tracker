"use client";

import { useEffect, useState } from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";
import { kayitliTema, temayiUygula } from "@/lib/tema";

/** Icon-only theme toggle. */
interface TemaAnahtariProps {
  cam?: boolean;
  ipucusuz?: boolean;
  className?: string;
}

export function TemaAnahtari({ cam, ipucusuz, className }: TemaAnahtariProps) {
  const [koyu, setKoyu] = useState(false);

  useEffect(() => {
    const kayitli = kayitliTema();
    setKoyu(
      kayitli !== null
        ? kayitli === "koyu"
        : window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
  }, []);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={koyu}
      aria-label="Koyu tema"
      title={ipucusuz ? undefined : "Koyu tema"}
      onClick={() => {
        temayiUygula(koyu ? "acik" : "koyu");
        setKoyu(!koyu);
      }}
      className={sinif(
        "relative h-[26px] w-11 shrink-0 rounded-full",
        cam ? "glass" : "bg-[var(--anahtar-kapali)]",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
        className,
      )}
    >
      <span
        aria-hidden
        className={sinif(
          "tema-knob absolute top-0.5 left-0.5 grid h-[22px] w-[26px] place-items-center",
          "rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.2)]",
          "transition-transform duration-[var(--sure-hizli)] ease-ios motion-reduce:transition-none",
          "text-[#1c1c1e]",
        )}
      >
        <span className="tema-acik-goster">
          <Ikon ad="sun" boy={13} />
        </span>
        <span className="tema-koyu-goster">
          <Ikon ad="moon" boy={13} />
        </span>
      </span>
    </button>
  );
}

"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Ikon, type IkonAdi } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** Tooltip delay in ms, as on macOS. */
const GECIKME_MS = 400;
const BOSLUK = 6;

export type IpucuTonu = "bilgi" | "uyari" | "hata";

const TON: Record<IpucuTonu, { ikon: IkonAdi; renk: string; etiketOnEki: string }> = {
  bilgi: { ikon: "info", renk: "var(--label-3)", etiketOnEki: "Bilgi" },
  uyari: { ikon: "triangle-warning", renk: "var(--orange-metin)", etiketOnEki: "Uyarı" },
  hata: { ikon: "triangle-warning", renk: "var(--red-metin)", etiketOnEki: "Eksik veri" },
};

interface AracIpucuProps {
  metin: string;
  ton?: IpucuTonu;
  className?: string;
}

export function AracIpucu({ metin, ton = "bilgi", className }: AracIpucuProps) {
  const id = useId();
  const tetikRef = useRef<HTMLButtonElement>(null);
  const balonRef = useRef<HTMLDivElement>(null);
  const zamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [acik, setAcik] = useState(false);

  const { ikon, renk, etiketOnEki } = TON[ton];

  const kapat = useCallback(() => {
    if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    zamanlayiciRef.current = null;
    setAcik(false);
  }, []);

  const ac = useCallback((gecikmeli: boolean) => {
    if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    if (!gecikmeli) {
      setAcik(true);
      return;
    }
    zamanlayiciRef.current = setTimeout(() => setAcik(true), GECIKME_MS);
  }, []);

  useEffect(
    () => () => {
      if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    },
    [],
  );

  useEffect(() => {
    const balon = balonRef.current;
    const tetik = tetikRef.current;
    if (!balon || !tetik) return;

    if (!acik) {
      if (balon.matches(":popover-open")) balon.hidePopover();
      return;
    }

    balon.showPopover();

    const t = tetik.getBoundingClientRect();
    const b = balon.getBoundingClientRect();
    const sol = Math.min(
      Math.max(BOSLUK, t.left + t.width / 2 - b.width / 2),
      window.innerWidth - b.width - BOSLUK,
    );
    const ustBosVar = t.top - b.height - BOSLUK >= 0;
    const ust = ustBosVar ? t.top - b.height - BOSLUK : t.bottom + BOSLUK;

    balon.style.left = `${Math.round(sol)}px`;
    balon.style.top = `${Math.round(ust)}px`;
  }, [acik]);

  return (
    <>
      <button
        ref={tetikRef}
        type="button"
        aria-describedby={acik ? id : undefined}
        aria-label={`${etiketOnEki}: ${metin}`}
        onMouseEnter={() => ac(true)}
        onMouseLeave={kapat}
        onFocus={() => ac(false)}
        onBlur={kapat}
        onClick={() => (acik ? kapat() : ac(false))}
        onKeyDown={(o) => o.key === "Escape" && kapat()}
        className={sinif(
          "relative grid size-6 shrink-0 place-items-center rounded-full",
          "transition-colors duration-[var(--sure-hizli)] hover:bg-[var(--hover-yuzey)]",
          "after:absolute after:-inset-2.5 after:content-['']",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--blue)]",
          className,
        )}
        style={{ color: renk }}
      >
        <Ikon ad={ikon} boy={14} />
      </button>

      <div
        ref={balonRef}
        id={id}
        role="tooltip"
        popover="manual"
        className={sinif(
          "glass-medium pointer-events-none fixed m-0 max-w-[min(280px,calc(100vw-24px))]",
          "inset-auto rounded-[6px] border-0 px-1.5 pt-[3px] pb-[2px]",
          "text-[11px] leading-[13px] font-[510] text-[var(--label)]",
          "shadow-[0_2px_8px_rgb(0_0_0/0.24),0_0_2px_rgb(0_0_0/0.12)]",
        )}
      >
        {metin}
      </div>
    </>
  );
}

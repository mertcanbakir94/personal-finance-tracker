"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { sinif } from "@/lib/sinif";
import { IPUCU_BOSLUGU, useIpucuDurumu } from "./ipucu-durumu";

/** Side length of the square that forms the arrow. */
const OK = 10;

const BINDIRME = 2;

interface KenarIpucuProps {
  metin: string;
  etkin?: boolean;
  children: ReactNode;
}

export function KenarIpucu({ metin, etkin = true, children }: KenarIpucuProps) {
  const id = useId();
  const sarmalRef = useRef<HTMLSpanElement>(null);
  const balonRef = useRef<HTMLDivElement>(null);
  const { acik, ac, kapat } = useIpucuDurumu();

  useEffect(() => {
    const balon = balonRef.current;
    const sarmal = sarmalRef.current;
    if (!balon || !sarmal) return;

    if (!acik) {
      balon.hidePopover();
      return;
    }

    balon.showPopover();
    const t = sarmal.getBoundingClientRect();
    const b = balon.getBoundingClientRect();

    const sol = t.right - BINDIRME + OK * Math.SQRT1_2;
    const ust = Math.min(
      Math.max(IPUCU_BOSLUGU, t.top + t.height / 2 - b.height / 2),
      window.innerHeight - b.height - IPUCU_BOSLUGU,
    );

    balon.style.left = `${Math.round(sol)}px`;
    balon.style.top = `${Math.round(ust)}px`;
  }, [acik]);

  if (!etkin) return <>{children}</>;

  return (
    <>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hover area only; focus and clicks belong to the control inside */}
      <span
        ref={sarmalRef}
        className="flex w-full justify-center"
        onMouseEnter={() => ac(true)}
        onMouseLeave={kapat}
        onFocusCapture={() => ac(false)}
        onBlurCapture={kapat}
        onKeyDown={(o) => o.key === "Escape" && kapat()}
        aria-describedby={acik ? id : undefined}
      >
        {children}
      </span>

      <div
        ref={balonRef}
        id={id}
        role="tooltip"
        popover="manual"
        className={sinif(
          "pointer-events-none fixed inset-auto m-0 overflow-visible",
          "rounded-[8px] border-[0.5px] border-[var(--separator-v)] bg-[var(--bg-card)]",
          "h-7 whitespace-nowrap px-2.5 text-[13px] font-[510] leading-[27px] text-[var(--label)]",
          "shadow-[0_2px_8px_rgb(0_0_0/0.24),0_0_2px_rgb(0_0_0/0.12)]",
        )}
      >
        <span
          aria-hidden
          className="absolute top-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-b-[0.5px] border-l-[0.5px] border-[var(--separator-v)] bg-[var(--bg-card)]"
          style={{ left: -OK / 2, width: OK, height: OK }}
        />
        {metin}
      </div>
    </>
  );
}

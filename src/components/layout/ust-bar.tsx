"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { sinif } from "@/lib/sinif";

/** Vertical padding of the bar in px. */
const BAR_DOLGU = 24;

const BANT_KUYRUK = 28;

const ESIK_PAYI = 12;

interface UstBarProps {
  baslik: string;
  geri?: ReactNode;
  sagAksiyon?: ReactNode;
  buyukBaslik?: boolean;
  buyukBaslikAksiyon?: ReactNode;
  className?: string;
}

export function UstBar({
  baslik,
  geri,
  sagAksiyon,
  buyukBaslik = true,
  buyukBaslikAksiyon,
  className,
}: UstBarProps) {
  const ikiSatir = Boolean(geri);

  const [cokmus, setCokmus] = useState(false);
  const [barYuksekligi, setBarYuksekligi] = useState(0);
  const nirengiRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    const olc = () => {
      setBarYuksekligi(bar.offsetHeight);
      document.documentElement.style.setProperty("--ust-bar-yuksekligi", `${bar.offsetHeight}px`);
    };
    olc();
    const gozlemci = new ResizeObserver(olc);
    gozlemci.observe(bar);
    return () => gozlemci.disconnect();
  }, []);

  useEffect(() => {
    const nirengi = nirengiRef.current;
    if (!nirengi || barYuksekligi === 0) return;

    const gozlemci = new IntersectionObserver(
      (girisler) => {
        const gorunur = girisler[0]?.isIntersecting ?? true;
        setCokmus(!gorunur);
      },
      { rootMargin: `-${barYuksekligi - ESIK_PAYI}px 0px 0px 0px` },
    );
    gozlemci.observe(nirengi);
    return () => gozlemci.disconnect();
  }, [barYuksekligi]);

  return (
    <>
      <div
        aria-hidden
        style={
          {
            height: Math.max(0, barYuksekligi - BAR_DOLGU) + BANT_KUYRUK,
            "--bant-kuyruk": `${BANT_KUYRUK}px`,
          } as CSSProperties
        }
        className={sinif(
          "scroll-edge-ust pointer-events-none fixed inset-x-0 top-0 z-20",
          "transition-opacity duration-[400ms] ease-ios",
          cokmus ? "opacity-100" : "opacity-0",
        )}
      />

      <header
        ref={barRef}
        style={{ paddingTop: BAR_DOLGU, paddingBottom: BAR_DOLGU }}
        className={sinif(
          "sticky top-0 z-30 flex items-center gap-x-4",
          ikiSatir && "flex-wrap gap-y-1 md:flex-nowrap",
          className,
        )}
      >
        {geri && <div className="order-1 shrink-0">{geri}</div>}

        <div
          className={sinif(
            "relative min-w-0",
            ikiSatir ? "order-3 w-full md:order-2 md:w-auto md:flex-1" : "flex-1",
          )}
        >
          <h1
            className={sinif(
              "truncate transition-opacity duration-[400ms] ease-ios",
              buyukBaslik
                ? "text-title-1 font-bold md:text-large-title"
                : "text-headline text-[var(--label-vib)]",
              buyukBaslik && cokmus && "opacity-0",
            )}
          >
            {baslik}
          </h1>
          {buyukBaslik && (
            <span
              aria-hidden
              className={sinif(
                "absolute inset-0 flex items-center truncate text-headline text-[var(--label-vib)]",
                "transition-opacity duration-[400ms] ease-ios",
                cokmus ? "opacity-100" : "opacity-0",
              )}
            >
              {baslik}
            </span>
          )}
        </div>

        {(buyukBaslikAksiyon || sagAksiyon) && (
          <div
            className={sinif(
              "flex shrink-0 items-center gap-2",
              ikiSatir && "order-2 ml-auto md:order-3 md:ml-0",
            )}
          >
            {buyukBaslikAksiyon}
            {sagAksiyon}
          </div>
        )}
      </header>

      <div ref={nirengiRef} aria-hidden className="h-px" />
    </>
  );
}

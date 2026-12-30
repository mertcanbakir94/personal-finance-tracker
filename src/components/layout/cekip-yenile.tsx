"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";

/** Pull to refresh, only in the installed (standalone) app. Browsers already have their own. */

const GOSTERGE =
  '<l-line-spinner size="26" stroke="2.5" speed="1" color="var(--label-2)"></l-line-spinner>';

const ISKELET = `
<div class="__PREFIX__box">
  <div class="__PREFIX__content">
    <div class="__PREFIX__icon"></div>
  </div>
</div>`;

const ESIK = 64;
const EN_UZAK = 110;
const YUMUSAKLIK = 120;
const EN_AZ_GOSTERIM = 450;
const ZAMAN_ASIMI = 10_000;

function inis(mesafe: number): number {
  return EN_UZAK * (1 - Math.exp(-mesafe / YUMUSAKLIK));
}

const STIL = `
.__PREFIX__ptr {
  --ilerleme: 0;
  position: fixed;
  inset: 0 0 auto;
  z-index: 35;
  padding-top: env(safe-area-inset-top, 0px);
  pointer-events: none;
  height: 0;
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  transition: min-height 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}
.__PREFIX__pull { transition: none; }
.__PREFIX__box { padding: 12px 0; }
.__PREFIX__icon {
  display: flex;
  opacity: clamp(0, calc(var(--ilerleme) * 1.4 - 0.1), 1);
  transform: scale(calc(0.55 + var(--ilerleme) * 0.45));
  transition: opacity 0.35s ease-out, transform 0.45s cubic-bezier(0.32, 0.72, 0, 1);
}
.__PREFIX__pull .__PREFIX__icon { transition: none; }
.__PREFIX__refresh .__PREFIX__icon { opacity: 1; transform: scale(1); }
`;

function standaloneMi(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

function cekilebilir(): boolean {
  if (window.scrollY > 0) return false;
  if (document.querySelector("dialog[open]")) return false;
  return document.documentElement.style.overflow !== "hidden";
}

const bekle = (ms: number) => new Promise<void>((coz) => window.setTimeout(coz, ms));

function useYerindeYenile(): () => Promise<void> {
  const router = useRouter();
  const [suruyor, gecis] = useTransition();
  const coz = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (suruyor || !coz.current) return;
    coz.current();
    coz.current = null;
  }, [suruyor]);

  return () => {
    const bitti = new Promise<void>((c) => {
      coz.current = c;
      gecis(() => router.refresh());
    });
    return Promise.all([Promise.race([bitti, bekle(ZAMAN_ASIMI)]), bekle(EN_AZ_GOSTERIM)]).then(
      () => undefined,
    );
  };
}

export function CekipYenile() {
  const yenile = useYerindeYenile();
  const yenileRef = useRef(yenile);
  yenileRef.current = yenile;

  useEffect(() => {
    if (!standaloneMi()) return;

    let iptal = false;
    let kaldir: (() => void) | undefined;

    Promise.all([import("pulltorefreshjs"), import("ldrs")])
      .then(([{ default: PullToRefresh }, { lineSpinner }]) => {
        if (iptal) return;
        lineSpinner.register();
        PullToRefresh.setPassiveMode(true);
        PullToRefresh.init({
          mainElement: "body",
          distThreshold: ESIK,
          distMax: EN_UZAK,
          distReload: 56,
          refreshTimeout: 150,
          resistanceFunction: (t: number) => {
            const mesafe = t * ESIK;
            const asagi = inis(mesafe);
            document
              .querySelector<HTMLElement>(".ptr--ptr")
              ?.style.setProperty("--ilerleme", Math.min(1, asagi / ESIK).toFixed(3));
            return asagi / Math.min(EN_UZAK, mesafe);
          },
          iconArrow: GOSTERGE,
          iconRefreshing: GOSTERGE,
          getMarkup: () => ISKELET,
          getStyles: () => STIL,
          shouldPullToRefresh: cekilebilir,
          onRefresh: () => yenileRef.current(),
        });
        kaldir = () => PullToRefresh.destroyAll();
      })
      .catch(() => {});

    return () => {
      iptal = true;
      kaldir?.();
    };
  }, []);

  return null;
}

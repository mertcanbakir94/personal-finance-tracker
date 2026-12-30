"use client";

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { kaydirmaKabi, kaydirmayiKilitle } from "@/lib/kaydirma-kilidi";
import { sinif } from "@/lib/sinif";

/** Vertical gap between the trigger and the layer. */
const BOSLUK = 8;

export const KENAR_PAYI = 24;

interface AcilirKatmanProps {
  acik: boolean;
  kapat: () => void;
  tetikRef: RefObject<HTMLElement | null>;
  id: string;
  odakSecici?: string | readonly string[];
  tetikGenisliginde?: boolean;
  className?: string;
  children: ReactNode;
}

export function AcilirKatman({
  acik,
  kapat,
  tetikRef,
  id,
  odakSecici,
  tetikGenisliginde,
  className,
  children,
}: AcilirKatmanProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  const yerlestir = useCallback(() => {
    const panel = panelRef.current;
    const tetik = tetikRef.current;
    if (!panel || !tetik) return;

    const t = tetik.getBoundingClientRect();

    if (tetikGenisliginde) {
      panel.style.width = "";
      const genislik = Math.min(t.width, window.innerWidth - 2 * KENAR_PAYI);
      if (genislik >= 2 * KENAR_PAYI) panel.style.width = `${genislik}px`;
    }

    const genislik = panel.offsetWidth;
    const sol = Math.max(KENAR_PAYI, Math.min(t.left, window.innerWidth - genislik - KENAR_PAYI));

    panel.style.top = `${t.bottom + BOSLUK}px`;
    panel.style.left = `${sol}px`;

    panel.style.setProperty("--cipa-x", `${t.left + t.width / 2 - sol}px`);

    panel.style.maxHeight = `${window.innerHeight - t.bottom - BOSLUK - KENAR_PAYI}px`;
  }, [tetikRef, tetikGenisliginde]);

  const yerAc = useCallback(() => {
    const panel = panelRef.current;
    const tetik = tetikRef.current;
    if (!panel || !tetik) return;

    panel.style.maxHeight = "";

    const gereken = tetik.getBoundingClientRect().bottom + BOSLUK + panel.offsetHeight + KENAR_PAYI;
    if (gereken > window.innerHeight) tetik.scrollIntoView({ block: "start" });
  }, [tetikRef]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    const degisti = () => {
      if (panel.matches(":popover-open")) return;
      kapat();
      if (document.activeElement === document.body) tetikRef.current?.focus();
    };

    panel.addEventListener("toggle", degisti);
    return () => panel.removeEventListener("toggle", degisti);
  }, [kapat, tetikRef]);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!acik || !panel) return;

    panel.showPopover();
    yerAc();
    yerlestir();

    for (const secici of typeof odakSecici === "string" ? [odakSecici] : (odakSecici ?? [])) {
      const hedef = panel.querySelector<HTMLElement>(secici);
      if (hedef) {
        hedef.focus();
        break;
      }
    }

    const kilidiBirak = kaydirmayiKilitle(tetikRef.current ? kaydirmaKabi(tetikRef.current) : null);

    window.addEventListener("scroll", yerlestir, true);
    window.addEventListener("resize", yerlestir);
    return () => {
      window.removeEventListener("scroll", yerlestir, true);
      window.removeEventListener("resize", yerlestir);
      kilidiBirak();
      if (panel.matches(":popover-open")) panel.hidePopover();
    };
  }, [acik, yerlestir, yerAc, odakSecici, tetikRef]);

  return (
    <div
      ref={panelRef}
      id={id}
      popover="auto"
      style={{ position: "fixed", margin: 0, inset: "auto" }}
      className={sinif("acilir-giris", className)}
    >
      {acik && children}
    </div>
  );
}

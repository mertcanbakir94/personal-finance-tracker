"use client";

import { useEffect } from "react";

/**
 * Writes the keyboard height to the `--klavye` CSS variable, so the card stays visible above the
 * keyboard.
 */
export function KlavyeIzleyici() {
  useEffect(() => {
    const gorsel = window.visualViewport;
    if (!gorsel) return;

    const guncelle = () => {
      const yukseklik = window.innerHeight - gorsel.height - gorsel.offsetTop;
      const klavye = yukseklik > 1 ? Math.round(yukseklik) : 0;
      document.documentElement.style.setProperty("--klavye", `${klavye}px`);
    };

    guncelle();
    gorsel.addEventListener("resize", guncelle);
    gorsel.addEventListener("scroll", guncelle);
    return () => {
      gorsel.removeEventListener("resize", guncelle);
      gorsel.removeEventListener("scroll", guncelle);
      document.documentElement.style.removeProperty("--klavye");
    };
  }, []);

  return null;
}

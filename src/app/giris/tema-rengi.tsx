"use client";

import { useEffect } from "react";

interface TemaRengiProps {
  acik: string;
  koyu: string;
}

/** Keeps `theme-color` in sync with the active theme, including a manual override. */
export function TemaRengi({ acik, koyu }: TemaRengiProps) {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.prepend(meta);

    const sistemKoyu = window.matchMedia("(prefers-color-scheme: dark)");

    const guncelle = () => {
      const secim = document.documentElement.dataset.tema;
      const koyuMu = secim ? secim === "koyu" : sistemKoyu.matches;
      meta.content = koyuMu ? koyu : acik;
    };

    guncelle();

    const gozlemci = new MutationObserver(guncelle);
    gozlemci.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-tema"],
    });
    sistemKoyu.addEventListener("change", guncelle);

    return () => {
      gozlemci.disconnect();
      sistemKoyu.removeEventListener("change", guncelle);
      meta.remove();
    };
  }, [acik, koyu]);

  return null;
}

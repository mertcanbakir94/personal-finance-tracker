"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Tooltip delay in ms, as on macOS. */
export const IPUCU_GECIKMESI_MS = 400;

export const IPUCU_BOSLUGU = 6;

export function useIpucuDurumu() {
  const zamanlayiciRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [acik, setAcik] = useState(false);

  const kapat = useCallback(() => {
    if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    zamanlayiciRef.current = null;
    setAcik(false);
  }, []);

  const ac = useCallback((gecikmeli: boolean) => {
    if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    if (gecikmeli) {
      zamanlayiciRef.current = setTimeout(() => setAcik(true), IPUCU_GECIKMESI_MS);
    } else {
      setAcik(true);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    };
  }, []);

  return { acik, ac, kapat };
}

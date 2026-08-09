"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** macOS'un kendi gecikmesi — anlık açılan ipucu fareyle gezerken rahatsız eder. */
export const IPUCU_GECIKMESI_MS = 400;

/** Tetikleyici ile balon arasındaki nefes payı. */
export const IPUCU_BOSLUGU = 6;

/**
 * İpucu açma/kapama durumu — iki ipucu varyantının ortak davranışı.
 *
 * Konumlandırma paylaşılmıyor (biri üstte ortalanır, diğeri sağda ortalanır)
 * ama ZAMANLAMA kuralı ikisinde de aynı olmak zorunda: fareyle 400 ms sonra,
 * klavyeyle gecikmesiz. Aynı kuralı iki dosyada ayrı tutmak, birini değiştirip
 * diğerini unutmaya davetti.
 *
 * Klavyede gecikme yok çünkü kullanıcı niyetini zaten belirtmiş: Tab ile o
 * öğeye gelmek "buraya bakıyorum" demek. Fare ise ekranda gezinirken istemeden
 * üstünden geçiyor.
 */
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

  /* Bileşen sökülürken bekleyen zamanlayıcı kalmasın — aksi hâlde ayrılmış bir
     düğüm üzerinde setState çağrılır. */
  useEffect(() => {
    return () => {
      if (zamanlayiciRef.current) clearTimeout(zamanlayiciRef.current);
    };
  }, []);

  return { acik, ac, kapat };
}

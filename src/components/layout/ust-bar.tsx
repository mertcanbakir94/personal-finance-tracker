"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { sinif } from "@/lib/sinif";

/** Bar yüksekliği — IntersectionObserver eşiğiyle aynı değer olmak zorunda. */
const BAR_YUKSEKLIK = 52;

interface UstBarProps {
  baslik: string;
  /** Sağ aksiyon — buton, ikon butonu vb. */
  sagAksiyon?: ReactNode;
  /**
   * iOS large title deseni: başlık önce barın altında büyük görünür,
   * kaydırınca bara çöker. Kapalıyken başlık doğrudan barda durur.
   */
  buyukBaslik?: boolean;
  className?: string;
}

/**
 * Navigation bar — large title / inline + scroll edge effect.
 *
 * Çökme tespiti IntersectionObserver ile: scroll handler her karede tetiklenir
 * ve jank üretir; observer yalnızca eşik geçildiğinde uyanır.
 *
 * Glass ve scroll edge effect SADECE çökmüş durumda — HIG'in kuralı bu:
 * efekt, içerik barın altına kaydığında belirir.
 */
export function UstBar({ baslik, sagAksiyon, buyukBaslik, className }: UstBarProps) {
  const [cokmus, setCokmus] = useState(false);
  const nirengiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nirengi = nirengiRef.current;
    if (!nirengi) return;

    const gozlemci = new IntersectionObserver(
      (girisler) => {
        // Giriş yoksa nirengi hâlâ görünür kabul edilir — bar açılmasın
        const gorunur = girisler[0]?.isIntersecting ?? true;
        setCokmus(!gorunur);
      },
      { rootMargin: `-${BAR_YUKSEKLIK}px 0px 0px 0px` },
    );
    gozlemci.observe(nirengi);
    return () => gozlemci.disconnect();
  }, []);

  // Büyük başlık varken bardaki kopya yalnızca görsel — başlığı iki kez okutma.
  const BarBaslik = buyukBaslik ? "span" : "h1";

  return (
    <>
      <header
        style={{ height: BAR_YUKSEKLIK }}
        className={sinif(
          "sticky top-0 z-30 flex items-center gap-2 px-4 transition-colors duration-[var(--sure-normal)]",
          cokmus && "glass rounded-none border-x-0 border-t-0",
          className,
        )}
      >
        <BarBaslik
          aria-hidden={buyukBaslik || undefined}
          className={sinif(
            "min-w-0 flex-1 truncate text-headline text-[var(--label-vib)] transition-opacity duration-[var(--sure-normal)] md:text-mac-headline",
            buyukBaslik && !cokmus && "opacity-0",
          )}
        >
          {baslik}
        </BarBaslik>
        {sagAksiyon && <div className="flex shrink-0 items-center gap-2">{sagAksiyon}</div>}
      </header>

      {buyukBaslik && (
        <div className="px-4 pb-2">
          <h1 className="text-large-title md:text-mac-large-title">{baslik}</h1>
          <div ref={nirengiRef} aria-hidden className="h-px" />
        </div>
      )}
    </>
  );
}

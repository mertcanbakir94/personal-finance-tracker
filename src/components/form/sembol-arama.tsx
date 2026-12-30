"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { AramaGirdi } from "@/components/ui/arama-girdi";
import {
  type KatalogSinifi,
  type KatalogSonucu,
  katalogAra,
} from "@/features/enstrumanlar/katalog-ara";
import { sinif } from "@/lib/sinif";

/** Symbol search by code and name, with Turkish normalisation (`lib/arama.ts`). */

const GECIKME_MS = 220;

const TUR_ETIKETI: Record<string, string> = {
  YAT: "Yatırım fonu",
  EMK: "Emeklilik",
  BYF: "ETF",
  GYF: "Gayrimenkul/Girişim",
};

interface SembolAramaProps {
  sinifi: KatalogSinifi;
  etiket: string;
  placeholder: string;
  sec: (sembol: string, ad: string) => void;
}

export function SembolArama({ sinifi, etiket, placeholder, sec }: SembolAramaProps) {
  const [metin, setMetin] = useState("");
  const [sonuclar, setSonuclar] = useState<KatalogSonucu[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [imlec, setImlec] = useState(-1);

  const girdiId = useId();
  const listeId = `${girdiId}-liste`;
  const secildi = useRef(false);

  useEffect(() => {
    if (secildi.current) {
      secildi.current = false;
      return;
    }
    if (metin.trim() === "") {
      setSonuclar([]);
      setHata(null);
      setYukleniyor(false);
      return;
    }

    const kontrol = new AbortController();
    const zaman = setTimeout(async () => {
      setYukleniyor(true);
      try {
        setSonuclar(await katalogAra(metin, sinifi, kontrol.signal));
        setHata(null);
        setImlec(-1);
      } catch (e) {
        if (kontrol.signal.aborted) return;
        setSonuclar([]);
        setHata(e instanceof Error ? e.message : "Arama yapılamadı");
      } finally {
        if (!kontrol.signal.aborted) setYukleniyor(false);
      }
    }, GECIKME_MS);

    return () => {
      clearTimeout(zaman);
      kontrol.abort();
    };
  }, [metin, sinifi]);

  const seciliyiUygula = (s: KatalogSonucu) => {
    secildi.current = true;
    setMetin(s.sembol);
    setSonuclar([]);
    setImlec(-1);
    sec(s.sembol, `${s.sembol} · ${s.ad}`);
  };

  const temizle = () => {
    setMetin("");
    setSonuclar([]);
    setImlec(-1);
    setHata(null);
  };

  const tusa = (o: KeyboardEvent<HTMLInputElement>) => {
    if (o.key === "Escape") {
      o.preventDefault();
      if (sonuclar.length > 0) {
        setSonuclar([]);
        setImlec(-1);
      } else {
        temizle();
      }
      return;
    }
    if (sonuclar.length === 0) return;

    if (o.key === "ArrowDown" || o.key === "ArrowUp") {
      o.preventDefault();
      const yon = o.key === "ArrowDown" ? 1 : -1;
      setImlec((i) => (i + yon + sonuclar.length) % sonuclar.length);
      return;
    }
    if (o.key === "Enter" && imlec >= 0) {
      o.preventDefault();
      const secilen = sonuclar[imlec];
      if (secilen) seciliyiUygula(secilen);
    }
  };

  const bilinmeyen = metin.trim() !== "" && !yukleniyor && hata === null && sonuclar.length === 0;

  return (
    <div>
      <AramaGirdi
        id={girdiId}
        etiket={etiket}
        placeholder={placeholder}
        value={metin}
        onChange={(o) => setMetin(o.target.value)}
        onKeyDown={tusa}
        yukleniyor={yukleniyor}
        temizle={temizle}
        role="combobox"
        aria-expanded={sonuclar.length > 0}
        aria-controls={listeId}
        aria-autocomplete="list"
        aria-activedescendant={imlec >= 0 ? `${listeId}-${imlec}` : undefined}
      />

      <p aria-live="polite" className="sr-only">
        {yukleniyor ? "Aranıyor" : `${sonuclar.length} sonuç`}
      </p>

      {hata !== null && (
        <p className="mt-2 text-footnote text-[var(--red-metin)]">
          Arama yapılamadı. Bağlantını kontrol edip tekrar dene.
        </p>
      )}

      {sonuclar.length > 0 && (
        <div
          id={listeId}
          role="listbox"
          aria-label={etiket}
          className="mt-2 overflow-hidden rounded-ios-md bg-[var(--bg-card)] shadow-[0_8px_48px_rgba(0,0,0,0.28)] ring-[0.5px] ring-[var(--separator-v)]"
        >
          {sonuclar.map((s, i) => (
            <button
              key={`${s.sembol}-${s.tur}`}
              type="button"
              id={`${listeId}-${i}`}
              role="option"
              aria-selected={i === imlec}
              onClick={() => seciliyiUygula(s)}
              onMouseEnter={() => setImlec(i)}
              className={sinif(
                "relative flex min-h-11 w-full items-center gap-3 px-3.5 text-left",
                "transition-colors duration-[var(--sure-hizli)]",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]",
                "after:absolute after:right-0 after:bottom-0 after:left-3.5 after:h-px",
                "after:bg-[var(--separator-v)] last:after:hidden",
                i === imlec && "bg-[var(--hover-guclu)]",
              )}
            >
              <span className="num shrink-0 text-subhead font-[590]">{s.sembol}</span>
              <span className="min-w-0 flex-1 truncate text-footnote text-[var(--label-2)]">
                {s.ad}
              </span>
              {TUR_ETIKETI[s.tur] !== undefined && (
                <span className="shrink-0 text-caption-1 text-[var(--label-3)]">
                  {TUR_ETIKETI[s.tur]}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {bilinmeyen && (
        <p className="mt-2 text-footnote text-[var(--label-2)]">
          Bu kod katalogda yok. Yazımı farklı olabilir — şirket adıyla da arayabilirsin. Yeni işlem
          görmeye başlamış bir hisseyse katalog haftalık güncelleniyor.
        </p>
      )}
    </div>
  );
}

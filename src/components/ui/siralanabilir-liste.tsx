"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from "react";
import { Ikon } from "@/components/ikon";
import { sinif } from "@/lib/sinif";

/** List that can be reordered by dragging. */

const SATIR_YUKSEKLIK = 60;

/** About three points, as in the HIG. */
const SURUKLEME_ESIGI = 4;

export interface SiralanabilirOge {
  id: string;
  etiket: string;
}

interface SiralanabilirListeProps<T extends SiralanabilirOge> {
  ogeler: readonly T[];
  degistir: (yeniSira: string[]) => void;
  satir: (oge: T) => ReactNode;
  etiket: string;
  className?: string;
}

interface SurukleDurumu {
  id: string;
  baslangic: number;
  kayma: number;
  hedef: number;
}

const KONTROL =
  "grid size-11 shrink-0 place-items-center rounded-ios-sm text-[var(--label-2)] transition-colors duration-[var(--sure-hizli)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--blue)]";

export function SiralanabilirListe<T extends SiralanabilirOge>({
  ogeler,
  degistir,
  satir,
  etiket,
  className,
}: SiralanabilirListeProps<T>) {
  const yardimId = useId();
  const [surukle, setSurukle] = useState<SurukleDurumu | null>(null);
  const [duyuru, setDuyuru] = useState("");

  const basim = useRef<{
    id: string;
    indeks: number;
    y: number;
    basladi: boolean;
    hedef: number;
  } | null>(null);

  const tasi = (indeks: number, yeniIndeks: number) => {
    const kaynak = ogeler[indeks];
    if (!kaynak) return;

    if (yeniIndeks < 0 || yeniIndeks >= ogeler.length) {
      setDuyuru(`${kaynak.etiket} zaten ${yeniIndeks < 0 ? "en üstte" : "en altta"}.`);
      return;
    }
    if (yeniIndeks === indeks) return;

    const yeni = ogeler.map((o) => o.id);
    const [alinan] = yeni.splice(indeks, 1);
    if (alinan === undefined) return;
    yeni.splice(yeniIndeks, 0, alinan);

    degistir(yeni);
    setDuyuru(`${kaynak.etiket}, ${yeniIndeks + 1}. sıraya taşındı. Toplam ${ogeler.length} kart.`);
  };

  const inis = (o: PointerEvent<HTMLButtonElement>, id: string, indeks: number) => {
    if (o.pointerType === "mouse" && o.button !== 0) return;
    basim.current = { id, indeks, y: o.clientY, basladi: false, hedef: indeks };
    try {
      o.currentTarget.setPointerCapture(o.pointerId);
    } catch {}
  };

  const hareket = (o: PointerEvent<HTMLButtonElement>) => {
    const b = basim.current;
    if (!b) return;

    const kayma = o.clientY - b.y;
    if (!b.basladi) {
      if (Math.abs(kayma) < SURUKLEME_ESIGI) return;
      b.basladi = true;
    }

    const adim = Math.round(kayma / SATIR_YUKSEKLIK);
    const hedef = Math.min(ogeler.length - 1, Math.max(0, b.indeks + adim));
    b.hedef = hedef;
    setSurukle({ id: b.id, baslangic: b.indeks, kayma, hedef });
  };

  const bitir = (o: PointerEvent<HTMLButtonElement>) => {
    const b = basim.current;
    basim.current = null;
    if (o.currentTarget.hasPointerCapture(o.pointerId)) {
      o.currentTarget.releasePointerCapture(o.pointerId);
    }

    setSurukle(null);
    if (b?.basladi) tasi(b.indeks, b.hedef);
  };

  const iptal = () => {
    basim.current = null;
    setSurukle(null);
  };

  const tus = (o: KeyboardEvent<HTMLButtonElement>, indeks: number) => {
    const hedefler: Record<string, number> = {
      ArrowUp: indeks - 1,
      ArrowDown: indeks + 1,
      Home: 0,
      End: ogeler.length - 1,
    };
    const hedef = hedefler[o.key];
    if (hedef === undefined) return;
    o.preventDefault();
    tasi(indeks, hedef);
  };

  const oteleme = (indeks: number): number => {
    if (!surukle) return 0;
    const { baslangic, hedef, kayma } = surukle;
    if (indeks === baslangic) return kayma;
    if (baslangic < hedef && indeks > baslangic && indeks <= hedef) return -SATIR_YUKSEKLIK;
    if (baslangic > hedef && indeks >= hedef && indeks < baslangic) return SATIR_YUKSEKLIK;
    return 0;
  };

  return (
    <div className={className}>
      <p id={yardimId} className="sr-only">
        Sürükleyerek taşıyabilir ya da yukarı ve aşağı ok tuşlarını kullanabilirsin. Home en üste,
        End en alta taşır.
      </p>

      <ul
        aria-label={etiket}
        className="select-none overflow-hidden rounded-ios-lg bg-[var(--bg-card)]"
      >
        {ogeler.map((oge, indeks) => {
          const suruklenen = surukle?.id === oge.id;

          return (
            <li
              key={oge.id}
              style={{
                height: SATIR_YUKSEKLIK,
                transform: `translateY(${oteleme(indeks)}px)`,
                zIndex: suruklenen ? 2 : 1,
              }}
              className={sinif(
                "relative flex items-center border-b-[0.5px] border-[var(--separator-v)] px-4 last:border-b-0",
                suruklenen
                  ? "bg-[var(--bg-card)] shadow-[0_8px_24px_rgb(0_0_0/0.22)]"
                  : "transition-transform duration-[var(--sure-normal)] ease-ios motion-reduce:transition-none",
              )}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3 pr-2">{satir(oge)}</div>

              <button
                type="button"
                aria-label={`${oge.etiket} kartını yukarı taşı`}
                aria-disabled={indeks === 0}
                onClick={() => tasi(indeks, indeks - 1)}
                className={sinif(
                  KONTROL,
                  indeks === 0
                    ? "text-[var(--label-3)]"
                    : "hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="angle-right" boy={14} className="-rotate-90" />
              </button>

              <button
                type="button"
                aria-label={`${oge.etiket} kartını aşağı taşı`}
                aria-disabled={indeks === ogeler.length - 1}
                onClick={() => tasi(indeks, indeks + 1)}
                className={sinif(
                  KONTROL,
                  indeks === ogeler.length - 1
                    ? "text-[var(--label-3)]"
                    : "hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="angle-right" boy={14} className="rotate-90" />
              </button>

              <button
                type="button"
                aria-label={`${oge.etiket} kartını taşı`}
                aria-describedby={yardimId}
                onPointerDown={(o) => inis(o, oge.id, indeks)}
                onPointerMove={hareket}
                onPointerUp={bitir}
                onPointerCancel={iptal}
                onKeyDown={(o) => tus(o, indeks)}
                className={sinif(
                  KONTROL,
                  "touch-none",
                  suruklenen
                    ? "cursor-grabbing bg-[var(--hover-guclu)] text-[var(--label)]"
                    : "cursor-grab hover:bg-[var(--hover-yuzey)] hover:text-[var(--label)]",
                )}
              >
                <Ikon ad="grip" boy={16} />
              </button>
            </li>
          );
        })}
      </ul>

      <p aria-live="polite" role="status" className="sr-only">
        {duyuru}
      </p>
    </div>
  );
}
